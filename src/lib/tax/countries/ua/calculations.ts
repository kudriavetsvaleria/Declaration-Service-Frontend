import { assessCalculationConfidence } from '../../confidence';
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { UA_TAX_CONFIG } from './config';

const STANDARD_CATEGORIES = ['EMPLOYMENT', 'FREELANCE', 'BUSINESS', 'RENT', 'ROYALTY', 'PENSION', 'OTHER'];

function toAnnual(amount: number, period?: 'MONTH' | 'YEAR', monthsActive?: number): number {
    const multiplier = period === 'MONTH'
        ? Math.min(12, Math.max(1, monthsActive || 12))
        : 1;
    return (amount || 0) * multiplier;
}

function toUAH(amount: number, currency?: string, period?: 'MONTH' | 'YEAR', monthsActive?: number): number {
    const rate = (UA_TAX_CONFIG.exchangeRates as Record<string, number>)[currency || 'UAH'] || 1;
    return toAnnual(amount, period, monthsActive) * rate;
}

function getMilitaryLevyRate(taxYear: number): number {
    return taxYear >= 2025
        ? UA_TAX_CONFIG.rates.militaryLevyFrom2025
        : UA_TAX_CONFIG.rates.militaryLevyBefore2025;
}

function calculatePropertySalePit(totalIncomeUAH: number, ordinal: number): number {
    if (ordinal <= 1) return totalIncomeUAH * UA_TAX_CONFIG.rates.propertyFirstSale;
    if (ordinal === 2) return totalIncomeUAH * UA_TAX_CONFIG.rates.propertySecondSale;
    return totalIncomeUAH * UA_TAX_CONFIG.rates.propertyThirdAndMore;
}

function getFopRevenueUAH(profile: TaxProfile): number {
    return profile.incomes
        .filter((income) => ['BUSINESS', 'FREELANCE', 'OTHER'].includes(income.category))
        .reduce((sum, income) => sum + toUAH(income.grossAmount || 0, income.currency, income.period, income.monthsActive), 0);
}

export function calculateDeductionsUA(profile: TaxProfile, taxableIncome: number) {
    const totalDonations = profile.deductions.donations.reduce((sum, d) => sum + Math.max(0, d.amount || 0), 0);
    const donations = Math.min(
        totalDonations,
        Math.max(0, taxableIncome) * UA_TAX_CONFIG.deductions.donationsCapRatio
    );

    const educationRaw = profile.deductions.education.expenses.reduce((sum, e) => sum + Math.max(0, e.amount || 0), 0);
    const education = Math.min(
        educationRaw,
        Math.max(0, taxableIncome) * UA_TAX_CONFIG.deductions.educationCapRatio
    );

    const voluntary = Math.max(0, profile.deductions.voluntaryContributions.pension || 0) +
        Math.max(0, profile.deductions.voluntaryContributions.health || 0);

    let disability = 0;
    if (profile.deductions.hasDisability && (profile.deductions.disabilityPercentage || 0) >= 50) {
        disability = 18000;
    }

    return {
        children: 0,
        disability,
        mortgage: 0,
        education,
        voluntary,
        donations,
        renovation: 0,
        total: donations + education + voluntary + disability
    };
}

export function calculateTaxUA(profile: TaxProfile): TaxCalculationResult {
    const calculationConfidence = assessCalculationConfidence(profile);
    const militaryLevyRate = getMilitaryLevyRate(profile.taxYear);
    const isFop = profile.entrepreneurStatus === 'FOP';
    const fopGroup = profile.fopGroup || '3';

    let totalIncomeUAH = 0;
    let taxPaidUAH = 0;

    let standardBaseUAH = 0;
    let dividendBaseUAH = 0;
    let interestBaseUAH = 0;
    let propertySaleBaseUAH = 0;

    let dividendTaxUAH = 0;
    let interestTaxUAH = 0;
    let propertySaleTaxUAH = 0;

    const currencyBreakdown: Record<string, number> = {};
    const breakdown: CalculationBreakdownItem[] = [];
    let autoEmployerWithheld = 0;

    profile.incomes.forEach((income) => {
        const annualAmount = toAnnual(income.grossAmount || 0, income.period, income.monthsActive);
        const amountUAH = toUAH(income.grossAmount || 0, income.currency, income.period, income.monthsActive);

        totalIncomeUAH += amountUAH;

        const isUaEmployerIncome =
            ['EMPLOYMENT', 'PENSION'].includes(income.category) &&
            (income.sourceCountry || '').toUpperCase() === 'UA';

        if (income.taxWithheld && income.taxWithheld > 0) {
            taxPaidUAH += toUAH(income.taxWithheld, income.currency, income.period, income.monthsActive);
        } else if (isUaEmployerIncome) {
            const withheld = amountUAH * (UA_TAX_CONFIG.rates.standardPit + militaryLevyRate);
            taxPaidUAH += withheld;
            autoEmployerWithheld += withheld;
        }

        if ((income.sourceCountry || '').toUpperCase() === 'UA' && income.taxPaidInUkraine) {
            taxPaidUAH += toUAH(income.taxPaidInUkraine || 0, income.taxPaidInUkraineCurrency || 'UAH');
        }

        const curr = income.currency || 'UAH';
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + annualAmount;

        if (STANDARD_CATEGORIES.includes(income.category)) {
            standardBaseUAH += amountUAH;
        }

        if (income.category === 'DIVIDEND') {
            dividendBaseUAH += amountUAH;
            const isUaDividend = (income.sourceCountry || '').toUpperCase() === 'UA';
            const pitRate = isUaDividend ? UA_TAX_CONFIG.rates.dividendResident : UA_TAX_CONFIG.rates.dividendNonResident;
            dividendTaxUAH += amountUAH * pitRate;
        }

        if (income.category === 'INTEREST') {
            interestBaseUAH += amountUAH;
            interestTaxUAH += amountUAH * UA_TAX_CONFIG.rates.interest;
        }

        if (income.category === 'PROPERTY_SALE') {
            propertySaleBaseUAH += amountUAH;
        }
    });

    breakdown.push({ section: 'income', label: 'Total gross income', amount: totalIncomeUAH, currency: 'UAH', note: 'Converted from all declared currencies.' });

    if (isFop) {
        const fopRevenueUAH = profile.fopAnnualRevenue && profile.fopAnnualRevenue > 0
            ? profile.fopAnnualRevenue
            : getFopRevenueUAH(profile);
        let fopTaxUAH = 0;
        let fopMilitaryUAH = 0;
        let fopNote = '';

        // ЄСВ (unified social contribution): mandatory from 2025 (exemption removed).
        // Minimum: 22% of minimum monthly wage (8,000 UAH) = 1,760 UAH/month.
        // If the user has entered their actual paid ЄСВ, use that; otherwise use the statutory minimum.
        const USC_MONTHLY_UAH = 1760;
        const uscMinimum = profile.taxYear >= 2025 ? USC_MONTHLY_UAH * 12 : 0;
        const fopUscUAH = (profile.fopUscActual !== undefined && profile.fopUscActual >= 0)
            ? profile.fopUscActual
            : uscMinimum;

        if (fopGroup === '1' || fopGroup === '2') {
            const config = fopGroup === '1' ? UA_TAX_CONFIG.fop.group1 : UA_TAX_CONFIG.fop.group2;
            const annualSingleTax = config.singleTaxMonthly * 12;
            const annualMilitaryLevy = config.militaryLevyMonthly * 12;
            fopTaxUAH = annualSingleTax;
            fopMilitaryUAH = annualMilitaryLevy;
            fopNote = `Fixed monthly taxation for FOP group ${fopGroup}. Revenue limit: ${config.annualRevenueLimit.toLocaleString('en-US', { maximumFractionDigits: 0 })} UAH.`;

            breakdown.push({ section: 'fop', label: `FOP group ${fopGroup} single tax`, amount: annualSingleTax, base: fopRevenueUAH, currency: 'UAH', note: `Fixed monthly tax of ${config.singleTaxMonthly.toFixed(2)} UAH multiplied by 12 months.` });
            breakdown.push({ section: 'fop', label: `FOP group ${fopGroup} military levy`, amount: annualMilitaryLevy, base: fopRevenueUAH, currency: 'UAH', note: `Fixed monthly levy of ${config.militaryLevyMonthly.toFixed(2)} UAH multiplied by 12 months.` });
            if (fopRevenueUAH > config.annualRevenueLimit) {
                breakdown.push({ section: 'fop', label: 'Revenue limit exceeded', amount: fopRevenueUAH - config.annualRevenueLimit, currency: 'UAH', note: `Declared revenue exceeds the group ${fopGroup} annual limit.` });
            }
        } else if (fopGroup === '3') {
            const singleTaxRate = profile.fopVatRegistered ? UA_TAX_CONFIG.fop.group3.vatSingleTaxRate : UA_TAX_CONFIG.fop.group3.singleTaxRate;
            fopTaxUAH = fopRevenueUAH * singleTaxRate;
            fopMilitaryUAH = fopRevenueUAH * UA_TAX_CONFIG.fop.group3.militaryLevyRate;
            fopNote = `Group 3 at ${(singleTaxRate * 100).toFixed(0)}% single tax${profile.fopVatRegistered ? ' with VAT registration' : ' without VAT'} and 1% military levy.`;

            breakdown.push({ section: 'fop', label: 'FOP group 3 single tax', amount: fopTaxUAH, rate: singleTaxRate, base: fopRevenueUAH, currency: 'UAH' });
            breakdown.push({ section: 'fop', label: 'FOP group 3 military levy', amount: fopMilitaryUAH, rate: UA_TAX_CONFIG.fop.group3.militaryLevyRate, base: fopRevenueUAH, currency: 'UAH' });
            if (fopRevenueUAH > UA_TAX_CONFIG.fop.group3.annualRevenueLimit) {
                breakdown.push({ section: 'fop', label: 'Revenue limit exceeded', amount: fopRevenueUAH - UA_TAX_CONFIG.fop.group3.annualRevenueLimit, currency: 'UAH', note: 'Declared revenue exceeds the group 3 annual limit.' });
            }
        } else {
            const fopExpenses = Math.max(0, profile.fopAnnualExpenses || 0);
            const taxableBase = Math.max(0, fopRevenueUAH - fopExpenses);
            fopTaxUAH = taxableBase * UA_TAX_CONFIG.fop.general.pitRate;
            fopMilitaryUAH = taxableBase * UA_TAX_CONFIG.fop.general.militaryLevyRate;
            fopNote = 'General system: personal income tax on net income plus military levy.';

            breakdown.push({ section: 'fop', label: 'General system taxable base', amount: taxableBase, base: fopRevenueUAH, currency: 'UAH', note: `Revenue minus declared expenses (${fopExpenses.toFixed(2)} UAH).` });
            breakdown.push({ section: 'fop', label: 'General system PIT', amount: fopTaxUAH, base: taxableBase, rate: UA_TAX_CONFIG.fop.general.pitRate, currency: 'UAH' });
            breakdown.push({ section: 'fop', label: 'General system military levy', amount: fopMilitaryUAH, base: taxableBase, rate: UA_TAX_CONFIG.fop.general.militaryLevyRate, currency: 'UAH' });
        }

        if (fopUscUAH > 0) {
            const uscIsActual = profile.fopUscActual !== undefined && profile.fopUscActual >= 0;
            breakdown.push({
                section: 'fop',
                label: 'Unified Social Contribution (ЄСВ)',
                amount: fopUscUAH,
                currency: 'UAH',
                note: uscIsActual
                    ? `Actual ЄСВ entered by user. Statutory minimum: ${USC_MONTHLY_UAH.toLocaleString('uk-UA')} UAH/month × 12 = ${uscMinimum.toLocaleString('uk-UA')} UAH.`
                    : `Statutory minimum: 22% of min wage (8,000 UAH) = ${USC_MONTHLY_UAH.toLocaleString('uk-UA')} UAH/month × 12. Enter actual paid amount for precision.`
            });
        }

        const estimatedTaxUAH = fopTaxUAH + fopMilitaryUAH + fopUscUAH;
        const remainingTaxUAH = Math.max(0, estimatedTaxUAH - taxPaidUAH);
        const overpayment = Math.max(0, taxPaidUAH - estimatedTaxUAH);

        if (autoEmployerWithheld > 0) {
            breakdown.push({ section: 'payment', label: 'Утримано роботодавцем (ПДФО + ВЗ)', amount: autoEmployerWithheld, currency: 'UAH', note: 'Розраховано: 18% ПДФО + 5% ВЗ з доходу від роботодавця-резидента України. Уточніть суму у довідці 1-ДФ від роботодавця.' });
        }
        breakdown.push({ section: 'payment', label: 'Tax already paid / withheld', amount: taxPaidUAH, currency: 'UAH' });
        breakdown.push({ section: 'summary', label: 'Final tax due', amount: remainingTaxUAH, currency: 'UAH', note: `${fopNote}${overpayment > 0 ? ` Overpayment: ${overpayment.toFixed(2)} UAH.` : ''}` });

        return {
            totalIncomeBGN: totalIncomeUAH,
            socialSecurityBGN: Math.max(0, profile.socialInsurance?.contributionsPaidInUkraine || 0),
            healthInsuranceBGN: 0,
            totalTaxableIncomeBGN: fopRevenueUAH,
            estimatedTaxBGN: estimatedTaxUAH,
            taxPaidBGN: taxPaidUAH,
            remainingTaxBGN: remainingTaxUAH,
            overpayment,
            currencyBreakdown,
            deductions: {
                children: 0,
                disability: 0,
                mortgage: 0,
                education: 0,
                voluntary: 0,
                donations: 0,
                renovation: 0,
                total: 0
            },
            dividendTax: 0,
            rentTax: 0,
            interestTax: 0,
            propertySaleTax: 0,
            earlyFilingDiscount: 0,
            finalTaxDue: remainingTaxUAH,
            calculationConfidence,
            breakdown
        };
    }

    if (profile.ukraineAssets?.soldAssetsDetails?.length) {
        profile.ukraineAssets.soldAssetsDetails.forEach((sale, idx) => {
            const saleAmount = Math.max(0, sale.saleAmount || 0);
            propertySaleTaxUAH += calculatePropertySalePit(saleAmount, idx + 1);
            taxPaidUAH += Math.max(0, sale.taxPaidInUkraine || 0);
        });
    } else if (propertySaleBaseUAH > 0) {
        propertySaleTaxUAH += calculatePropertySalePit(propertySaleBaseUAH, 1);
    }

    const deductions = calculateDeductionsUA(profile, standardBaseUAH);
    const appliedDeduction = Math.min(standardBaseUAH, deductions.total);
    const taxableStandardUAH = Math.max(0, standardBaseUAH - appliedDeduction);

    const standardPitUAH = taxableStandardUAH * UA_TAX_CONFIG.rates.standardPit;
    const totalPitUAH = standardPitUAH + dividendTaxUAH + interestTaxUAH + propertySaleTaxUAH;

    const militaryTaxBase = taxableStandardUAH + dividendBaseUAH + interestBaseUAH + propertySaleBaseUAH;
    const militaryLevyUAH = militaryTaxBase * militaryLevyRate;

    breakdown.push({ section: 'deduction', label: 'Standard deductions', amount: appliedDeduction, base: standardBaseUAH, currency: 'UAH', note: 'Includes Ukrainian deductions and credits allowed on the standard system.' });
    breakdown.push({ section: 'tax', label: 'PIT', amount: standardPitUAH, base: taxableStandardUAH, rate: UA_TAX_CONFIG.rates.standardPit, currency: 'UAH' });
    if (dividendTaxUAH > 0) breakdown.push({ section: 'tax', label: 'Dividend tax', amount: dividendTaxUAH, base: dividendBaseUAH, currency: 'UAH' });
    if (interestTaxUAH > 0) breakdown.push({ section: 'tax', label: 'Interest tax', amount: interestTaxUAH, base: interestBaseUAH, rate: UA_TAX_CONFIG.rates.interest, currency: 'UAH' });
    if (propertySaleTaxUAH > 0) breakdown.push({ section: 'tax', label: 'Property sale tax', amount: propertySaleTaxUAH, base: propertySaleBaseUAH, currency: 'UAH' });
    breakdown.push({ section: 'tax', label: 'Military levy', amount: militaryLevyUAH, base: militaryTaxBase, rate: militaryLevyRate, currency: 'UAH' });

    let foreignTaxCreditUAH = 0;
    if (profile.foreignTaxRelief?.method === 'CREDIT' && profile.foreignTaxRelief.foreignTaxPaid > 0) {
        foreignTaxCreditUAH = toUAH(
            profile.foreignTaxRelief.foreignTaxPaid,
            profile.foreignTaxRelief.currency || 'UAH'
        );
        foreignTaxCreditUAH = Math.min(foreignTaxCreditUAH, totalPitUAH);

        breakdown.push({
            section: 'credit',
            label: 'Foreign tax credit',
            amount: foreignTaxCreditUAH,
            base: profile.foreignTaxRelief.foreignTaxPaid,
            currency: 'UAH',
            note: 'Limited to total PIT.'
        });
    }

    const estimatedTaxUAH = Math.max(0, totalPitUAH - foreignTaxCreditUAH) + militaryLevyUAH;
    const remainingTaxUAH = Math.max(0, estimatedTaxUAH - taxPaidUAH);
    const overpayment = Math.max(0, taxPaidUAH - estimatedTaxUAH);

    if (autoEmployerWithheld > 0) {
        breakdown.push({ section: 'payment', label: 'Утримано роботодавцем (ПДФО + ВЗ)', amount: autoEmployerWithheld, currency: 'UAH', note: 'Розраховано: 18% ПДФО + 5% ВЗ з доходу від роботодавця-резидента України. Уточніть суму у довідці 1-ДФ від роботодавця.' });
    }
    breakdown.push({ section: 'payment', label: 'Tax already paid / withheld', amount: taxPaidUAH, currency: 'UAH' });
    breakdown.push({ section: 'summary', label: 'Final tax due', amount: remainingTaxUAH, currency: 'UAH', note: overpayment > 0 ? `Overpayment: ${overpayment.toFixed(2)} UAH` : undefined });

    return {
        totalIncomeBGN: totalIncomeUAH,
        socialSecurityBGN: Math.max(0, profile.socialInsurance?.contributionsPaidInUkraine || 0),
        healthInsuranceBGN: 0,
        totalTaxableIncomeBGN: taxableStandardUAH + dividendBaseUAH + interestBaseUAH + propertySaleBaseUAH,
        estimatedTaxBGN: estimatedTaxUAH,
        taxPaidBGN: taxPaidUAH,
        remainingTaxBGN: remainingTaxUAH,
        overpayment,
        currencyBreakdown,
        deductions: {
            ...deductions,
            total: appliedDeduction
        },
        dividendTax: dividendTaxUAH,
        rentTax: 0,
        interestTax: interestTaxUAH,
        propertySaleTax: propertySaleTaxUAH,
        earlyFilingDiscount: 0,
        finalTaxDue: remainingTaxUAH,
        calculationConfidence,
        breakdown
    };
}
