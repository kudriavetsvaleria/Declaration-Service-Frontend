import { CalculationBreakdownItem, TaxProfile } from './types';
import { CalculationConfidence, assessCalculationConfidence } from './confidence';
import { analyzeDTT, DttResult } from './treaties';
import { getResidenceFraction, isTaxResident, isIncomeInScope } from './countries/shared/period-utils';

export interface TaxCalculationResult {
    totalIncomeBGN: number;
    socialSecurityBGN: number;
    healthInsuranceBGN: number;
    totalTaxableIncomeBGN: number;
    estimatedTaxBGN: number;
    taxPaidBGN: number;
    remainingTaxBGN: number;
    overpayment: number; // Tax overpayment (if taxPaid > taxDue)
    currencyBreakdown: Record<string, number>;
    // Deductions breakdown
    deductions: {
        children: number;
        disability: number;
        mortgage: number;
        education: number;
        voluntary: number;
        donations: number;
        renovation: number;
        total: number;
    };
    // Special income tax calculations
    dividendTax: number; // 5% on dividends
    rentTax: number; // 10% on rent after 10% deduction
    interestTax: number; // Tax on interest income
    propertySaleTax: number; // Tax on property sale
    // Early filing discount
    earlyFilingDiscount: number;
    finalTaxDue: number; // After all deductions and discounts
    calculationConfidence: CalculationConfidence;
    breakdown?: CalculationBreakdownItem[];
    /** DTT analysis result (Ukraine ↔ EU host country) */
    dtt?: DttResult;
}

const EXCHANGE_RATES: Record<string, number> = {
    'BGN': 1,
    'EUR': 1.95583, // Approximate BGN/EUR peg
    'USD': 1.80, // Approximate BGN/USD rate
    'GBP': 2.31, // Approximate BGN/GBP rate
    'PLN': 0.45,
    'UAH': 0.045,
    'CZK': 0.078,
};

// Bulgarian Tax Constants (2025)
const TAX_RATE = 0.10; // 10% flat income tax
const SOCIAL_SECURITY_RATE = 0.1318; // 13.18% employee portion (DOO)
const HEALTH_INSURANCE_RATE = 0.032; // 3.2% employee portion (ZO)

// Art. 38а ЗДДФЛ: bank deposit interest taxed at 8% final rate (no exempt threshold).
const INTEREST_TAX_RATE = 0.08;

/**
 * Returns social security insurable income thresholds (monthly, BGN) for the given tax year.
 * From 01.04.2025 both thresholds increased; in 2026 Bulgaria adopted EUR (1 EUR = 1.95583 BGN).
 */
function getSocialSecurityThresholds(taxYear: number): { min: number; max: number } {
    if (taxYear >= 2026) {
        // EUR adopted 01.01.2026 at fixed rate 1 EUR = 1.95583 BGN.
        // Min: 620.20 EUR × 1.95583 ≈ 1,213 BGN/month; Max: 2,111.64 EUR × 1.95583 ≈ 4,130 BGN/month.
        return { min: 1213, max: 4130 };
    }
    if (taxYear === 2025) {
        // Q1 (Jan–Mar): min 933, max 3,750 — Q2–Q4 (Apr–Dec): min 1,077, max 4,130
        return {
            min: Math.round((3 * 933  + 9 * 1077) / 12), // ≈ 1,041 BGN/month weighted avg
            max: Math.round((3 * 3750 + 9 * 4130) / 12)  // ≈ 4,035 BGN/month weighted avg
        };
    }
    // 2024 and earlier
    return { min: 933, max: 3750 };
}

/**
 * Returns the BG dividend tax rate for the given tax year.
 * Art. 38 §1 ЗДДФЛ: 5% (–2023) → temporarily 10% (2024 profits) → 7% (2025+ profits).
 */
function getBgDividendTaxRate(taxYear: number): number {
    if (taxYear >= 2025) return 0.07;
    if (taxYear === 2024) return 0.10;
    return 0.05;
}

// Categories where user enters NET income (employer pays taxes)
const EMPLOYER_PAID_CATEGORIES = ['EMPLOYMENT', 'PENSION'];

// Net to Gross multiplier: Gross = Net / (1 - SSC - Health - Tax)
// Approx: Gross = Net / (1 - 0.1318 - 0.032 - 0.10) = Net / 0.7362 ≈ Net × 1.358
const NET_TO_GROSS_MULTIPLIER = 1.358;

function getPeriodMultiplier(period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    if (period === 'MONTH') return Math.min(12, Math.max(1, monthsActive || 12));
    return yearFraction;
}

export function calculateTax(profile: TaxProfile): TaxCalculationResult {
    const calculationConfidence = assessCalculationConfidence(profile);
    const TAX_COUNTRY = 'BG';
    const yearFraction = getResidenceFraction(profile, profile.residencePeriods[0]?.country || TAX_COUNTRY);
    const isResident = isTaxResident(profile, TAX_COUNTRY);

    let totalIncomeBGN = 0;        // All income (informational)
    let taxableBGN = 0;            // Income in scope for BG tax
    let outOfScopeBGN = 0;         // Foreign-source income excluded for non-residents
    let taxPaidBGN = 0;
    let employerPaidTaxBGN = 0;
    const currencyBreakdown: Record<string, number> = {};
    const breakdown: CalculationBreakdownItem[] = [];

    // Non-resident note in breakdown
    if (!isResident) {
        breakdown.push({
            section: 'income',
            label: 'Non-resident status',
            amount: 0,
            currency: 'BGN',
            note: 'Less than 183 days in Bulgaria — only Bulgaria-sourced income is subject to Bulgarian tax. Foreign-source income is excluded from the Bulgarian tax base.'
        });
    }

    // Aggregate all incomes with NET→GROSS conversion for employer-paid categories
    profile.incomes.forEach(income => {
        const rate = EXCHANGE_RATES[income.currency || 'BGN'] || 1.0;
        const isEmployerPaid = EMPLOYER_PAID_CATEGORIES.includes(income.category);
        const inScope = isIncomeInScope(income.sourceCountry, TAX_COUNTRY, isResident);

        // Convert monthly amounts to annual using selected active months (default 12)
        const periodMultiplier = getPeriodMultiplier(income.period, income.monthsActive, yearFraction);
        const annualAmount = (income.grossAmount || 0) * periodMultiplier;

        let grossBGN: number;
        if (isEmployerPaid) {
            // User entered NET income - convert to GROSS
            const netBGN = annualAmount * rate;
            grossBGN = netBGN * NET_TO_GROSS_MULTIPLIER;
            if (inScope) {
                employerPaidTaxBGN += grossBGN * TAX_RATE;
            }
        } else {
            // User entered GROSS income
            grossBGN = annualAmount * rate;
            if (inScope) {
                const taxPeriodMultiplier = getPeriodMultiplier(income.period, income.monthsActive, yearFraction);
                const paidBGN = (income.taxWithheld || 0) * taxPeriodMultiplier * rate;
                taxPaidBGN += paidBGN;
            }
        }

        totalIncomeBGN += grossBGN;
        if (inScope) {
            taxableBGN += grossBGN;
        } else {
            outOfScopeBGN += grossBGN;
        }

        const curr = income.currency || 'BGN';
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + annualAmount;
    });

    // Override totalIncomeBGN used for tax calculation to only in-scope income
    // (keep totalIncomeBGN for display, use taxableBGN for tax logic below)
    const effectiveIncomeBGN = isResident ? totalIncomeBGN : taxableBGN;

    breakdown.push({
        section: 'income',
        label: 'Total gross income',
        amount: totalIncomeBGN,
        currency: 'BGN',
        note: isResident
            ? 'Converted from all entered currencies using country exchange rates.'
            : `Tax resident: NO. Taxable in Bulgaria: ${taxableBGN.toLocaleString('en-US', { maximumFractionDigits: 2 })} BGN (BG-source). Excluded foreign-source income: ${outOfScopeBGN.toLocaleString('en-US', { maximumFractionDigits: 2 })} BGN.`
    });

    // Add employer-paid tax to total tax paid
    taxPaidBGN += employerPaidTaxBGN;

    if (employerPaidTaxBGN > 0) {
        breakdown.push({
            section: 'payment',
            label: 'Employer-paid tax withheld',
            amount: employerPaidTaxBGN,
            rate: TAX_RATE,
            currency: 'BGN',
            note: 'Calculated from net income categories and included as already paid.'
        });
    }

    // Social Security & Health Insurance (employee's portion on gross income)
    // Applies to self-insured individuals or income from categories that require self-insurance
    const selfInsuredCategories = ['FREELANCE', 'RENT', 'ROYALTY', 'OTHER'];
    const hasSelfInsuredIncome = profile.isSelfInsured === 'YES' ||
        profile.incomes.some(i => selfInsuredCategories.includes(i.category));

    let socialSecurityBGN = 0;
    let healthInsuranceBGN = 0;

    if (hasSelfInsuredIncome) {
        // Calculate self-insured income (income from categories requiring self-insurance)
        // For self-insured, contributions are calculated on the gross income
        const selfInsuredIncome = profile.incomes
            .filter(i => selfInsuredCategories.includes(i.category) && isIncomeInScope(i.sourceCountry, TAX_COUNTRY, isResident))
            .reduce((sum, i) => {
                const rate = EXCHANGE_RATES[i.currency || 'BGN'] || 1.0;
                const periodMultiplier = getPeriodMultiplier(i.period, i.monthsActive, yearFraction);
                return sum + (i.grossAmount || 0) * periodMultiplier * rate;
            }, 0);

        // Bulgarian social security: minimum insurable income = 933 BGN/month, maximum = 3,750 BGN/month (2025)
        // selfInsuredIncome is in BGN, so thresholds must also be in BGN.
        const MONTHS_IN_YEAR = 12;
        const { min: MIN_MONTHLY_INCOME, max: MAX_MONTHLY_INCOME } = getSocialSecurityThresholds(profile.taxYear);
        const monthlyAverage = selfInsuredIncome / MONTHS_IN_YEAR;
        
        // Apply min/max thresholds for social security calculation
        const insurableMonthlyIncome = Math.max(
            MIN_MONTHLY_INCOME,
            Math.min(MAX_MONTHLY_INCOME, monthlyAverage)
        );
        const annualInsurableIncome = insurableMonthlyIncome * MONTHS_IN_YEAR;

        // Calculate social security and health insurance on insurable income
        const calculatedSocialSecurity = annualInsurableIncome * SOCIAL_SECURITY_RATE;
        const calculatedHealthInsurance = annualInsurableIncome * HEALTH_INSURANCE_RATE;

        // Subtract already paid contributions (if any)
        const paidContributions = profile.socialInsurance?.contributionsPaidInBG || 0;
        // Assume paid contributions are split proportionally (70% social, 30% health)
        const paidSocialSecurity = paidContributions * 0.70;
        const paidHealthInsurance = paidContributions * 0.30;

        socialSecurityBGN = Math.max(0, calculatedSocialSecurity - paidSocialSecurity);
        healthInsuranceBGN = Math.max(0, calculatedHealthInsurance - paidHealthInsurance);

        breakdown.push({
            section: 'social',
            label: 'Social security contribution',
            base: annualInsurableIncome,
            rate: SOCIAL_SECURITY_RATE,
            amount: socialSecurityBGN,
            currency: 'BGN',
            note: 'Calculated from monthly-average insurable income after deducting already paid contributions.'
        });
        breakdown.push({
            section: 'social',
            label: 'Health insurance contribution',
            base: annualInsurableIncome,
            rate: HEALTH_INSURANCE_RATE,
            amount: healthInsuranceBGN,
            currency: 'BGN',
            note: 'Calculated on the same insurable base as social security.'
        });
    }

    // Calculate special income taxes (dividends, rent with 10% deduction, interest, property sale)
    // Non-residents: only BG-source income is included (isIncomeInScope guard below)
    let dividendIncomeBGN = 0;
    let rentIncomeBGN = 0;
    let interestIncomeBGN = 0;
    let propertySaleIncomeBGN = 0;
    let otherIncomeBGN = 0;

    profile.incomes.forEach(income => {
        const rate = EXCHANGE_RATES[income.currency || 'BGN'] || 1.0;
        const periodMultiplier = getPeriodMultiplier(income.period, income.monthsActive, yearFraction);
        const incomeBGN = (income.grossAmount || 0) * periodMultiplier * rate;

        // Non-residents only taxed on BG-source income
        if (!isIncomeInScope(income.sourceCountry, TAX_COUNTRY, isResident)) return;

        if (income.category === 'DIVIDEND') {
            dividendIncomeBGN += incomeBGN;
        } else if (income.category === 'RENT') {
            rentIncomeBGN += incomeBGN;
        } else if (income.category === 'INTEREST') {
            interestIncomeBGN += incomeBGN;
        } else if (income.category === 'PROPERTY_SALE') {
            // Derive exemption from new fields when available; fall back to manual isFinalTax flag.
            // Art. 13 §1 pt.26 ЗДДФЛ: primary residence held ≥3 yrs → exempt.
            // Art. 13 §1 pt.26а: up to 2 non-primary properties, each held ≥5 yrs → exempt.
            const years = income.propertyHoldingYears;
            let isExempt = !!income.isFinalTax;
            if (income.propertySaleType !== undefined && years !== undefined) {
                if (income.propertySaleType === 'RESIDENTIAL_PRIMARY' && years >= 3) isExempt = true;
                else if (income.propertySaleType === 'RESIDENTIAL_OTHER' && years >= 5) isExempt = true;
                else isExempt = false;
            }
            if (!isExempt) {
                // Tax on gain: sale price minus purchase price (if provided).
                const rate = EXCHANGE_RATES[income.currency || 'BGN'] || 1.0;
                const periodMultiplier = getPeriodMultiplier(income.period, income.monthsActive, yearFraction);
                const purchaseBGN = (income.propertyPurchasePrice || 0) * rate;
                const gainBGN = Math.max(0, incomeBGN - purchaseBGN * periodMultiplier);
                propertySaleIncomeBGN += gainBGN || incomeBGN;
            }
        } else {
            otherIncomeBGN += incomeBGN;
        }
    });

    // Dividends: year-dependent rate (5% ≤2023 | 10% 2024 | 7% 2025+)
    const dividendRate = getBgDividendTaxRate(profile.taxYear);
    const dividendTax = dividendIncomeBGN * dividendRate;

    // Rent: 10% deduction, then 10% tax
    const rentAfterDeduction = rentIncomeBGN * 0.90; // 10% standard deduction
    const rentTax = rentAfterDeduction * TAX_RATE;

    // Interest: Art. 38а ЗДДФЛ — 8% final tax, no exempt threshold.
    const interestTax = interestIncomeBGN * INTEREST_TAX_RATE;

    // Property Sale: 10% tax, but may have exemptions for primary residence held >3 years
    // For now, apply standard 10% tax (exemptions should be handled via income flags)
    const propertySaleTax = propertySaleIncomeBGN * TAX_RATE;

    // Regular income (excluding dividends, rent, interest, and property sale)
    const regularTaxableIncome = Math.max(0, otherIncomeBGN - socialSecurityBGN - healthInsuranceBGN);

    // Calculate all deductions
    const deductions = calculateDeductions(profile, regularTaxableIncome);

    // Total taxable income after deductions
    // Note: Deductions cannot exceed 50% of taxable income (Bulgarian tax law)
    const maxAllowedDeduction = regularTaxableIncome * 0.50;
    const appliedDeduction = Math.min(deductions.total, maxAllowedDeduction);
    const totalTaxableIncomeBGN = Math.max(0, regularTaxableIncome - appliedDeduction);

    breakdown.push({
        section: 'deduction',
        label: 'Children / disability / mortgage / education / voluntary / donations / renovation',
        base: regularTaxableIncome,
        amount: appliedDeduction,
        currency: 'BGN',
        note: `Applied deduction limited to 50% of regular taxable income (${maxAllowedDeduction.toFixed(2)} BGN max).`
    });

    // Recalculate regular tax on reduced taxable income
    const estimatedTaxBGN = (totalTaxableIncomeBGN * TAX_RATE) + dividendTax + rentTax + interestTax + propertySaleTax;

    breakdown.push({
        section: 'tax',
        label: 'Standard PIT',
        base: totalTaxableIncomeBGN,
        rate: TAX_RATE,
        amount: totalTaxableIncomeBGN * TAX_RATE,
        currency: 'BGN'
    });
    if (dividendTax > 0) breakdown.push({ section: 'tax', label: 'Dividend tax', base: dividendIncomeBGN, rate: dividendRate, amount: dividendTax, currency: 'BGN', note: `Rate for tax year ${profile.taxYear}: ${(dividendRate * 100).toFixed(0)}% (Art. 38 §1 ЗДДФЛ).` });
    if (rentTax > 0) breakdown.push({ section: 'tax', label: 'Rent tax', base: rentAfterDeduction, rate: TAX_RATE, amount: rentTax, currency: 'BGN', note: '10% standard rent deduction applied before tax.' });
    if (interestTax > 0) breakdown.push({ section: 'tax', label: 'Interest tax', base: interestIncomeBGN, rate: INTEREST_TAX_RATE, amount: interestTax, currency: 'BGN', note: `Art. 38а ЗДДФЛ: 8% final rate on bank deposit interest (rate effective since 2013; applies to tax year ${profile.taxYear}). No exempt threshold. Verify the current rate at vap.bg or nra.bg before filing.` });
    if (propertySaleTax > 0) breakdown.push({ section: 'tax', label: 'Property sale tax', base: propertySaleIncomeBGN, rate: TAX_RATE, amount: propertySaleTax, currency: 'BGN', note: 'Sales marked as exempt (primary residence >3 yrs or ≤2 properties >5 yrs) are excluded.' });

    // Early filing question has been removed from wizard flow.
    // Keep discount disabled to avoid stale-draft flags affecting results.
    const earlyFilingDiscount = 0;

    // Final tax after discount
    const finalTaxAfterDiscount = Math.max(0, estimatedTaxBGN - earlyFilingDiscount);

    // Remaining = Tax Due - Tax Already Paid (including employer-paid)
    let remainingTaxBGN = finalTaxAfterDiscount - taxPaidBGN;
    const overpayment = remainingTaxBGN < 0 ? Math.abs(remainingTaxBGN) : 0;
    if (remainingTaxBGN < 0) remainingTaxBGN = 0;

    breakdown.push({
        section: 'payment',
        label: 'Tax already paid / withheld',
        amount: taxPaidBGN,
        currency: 'BGN',
        note: 'Includes employer-paid tax and any withheld/paid tax entered by the user.'
    });
    breakdown.push({
        section: 'summary',
        label: 'Final tax due',
        amount: remainingTaxBGN,
        currency: 'BGN',
        note: overpayment > 0 ? `Overpayment: ${overpayment.toFixed(2)} BGN` : 'No overpayment.'
    });

    const dtt = analyzeDTT(profile, 'BG');

    return {
        totalIncomeBGN,
        socialSecurityBGN,
        healthInsuranceBGN,
        totalTaxableIncomeBGN: totalTaxableIncomeBGN + dividendIncomeBGN + rentAfterDeduction + interestIncomeBGN + propertySaleIncomeBGN,
        estimatedTaxBGN,
        taxPaidBGN,
        remainingTaxBGN,
        overpayment,
        currencyBreakdown,
        deductions: {
            ...deductions,
            total: appliedDeduction
        },
        dividendTax,
        rentTax,
        interestTax,
        propertySaleTax,
        earlyFilingDiscount,
        finalTaxDue: remainingTaxBGN,
        calculationConfidence,
        breakdown,
        dtt
    };
}

// Calculate all Bulgarian tax deductions
export function calculateDeductions(profile: TaxProfile, _taxableIncome: number): {
    children: number;
    disability: number;
    mortgage: number;
    education: number;
    voluntary: number;
    donations: number;
    renovation: number;
    total: number;
} {
    // Children deduction in EUR: 300 EUR for 1, 600 EUR for 2, 900 EUR for 3+ (converted from BGN)
    // Only for children under 18 OR adults who don't work (unless studying or disabled)
    const getChildAge = (birthDate: string, taxYear: number): number | null => {
        if (!birthDate) return null;
        const birth = new Date(birthDate);
        
        // Validate date
        if (isNaN(birth.getTime()) || birth > new Date()) {
            return null; // Invalid or future date
        }
        
        const taxYearEnd = new Date(`${taxYear}-12-31`);
        const age = taxYearEnd.getFullYear() - birth.getFullYear();
        const monthDiff = taxYearEnd.getMonth() - birth.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && taxYearEnd.getDate() < birth.getDate())) {
            return age - 1;
        }
        return age;
    };

    const eligibleChildren = profile.deductions.children.filter(child => {
        const age = getChildAge(child.birthDate, profile.taxYear);
        if (age === null) return false;
        if (age < 18) return true; // Under 18 always eligible
        if (age >= 18) {
            // 18+ eligible if studying full-time AND not working (Art. 22в ЗДДФЛ), or disabled.
            return (!!child.isStudying && !child.isWorking) || !!child.isDisabled;
        }
        return false;
    });

    const childrenCount = eligibleChildren.length;
    let childrenDeduction = 0;
    // Children: taxable income reduction of 6,000/12,000/18,000 BGN (2025, Art. 22v ЗДДФЛ).
    // Tax savings = 600/1,200/1,800 BGN at 10% flat rate.
    if (childrenCount === 1) childrenDeduction = 6000;
    else if (childrenCount === 2) childrenDeduction = 12000;
    else if (childrenCount >= 3) childrenDeduction = 18000;

    // Additional 12,000 BGN reduction per disabled child (Art. 22г ЗДДФЛ, 2025).
    const disabledChildrenCount = eligibleChildren.filter(c => c.isDisabled).length;
    childrenDeduction += disabledChildrenCount * 12000;

    // Disability deduction: 7,920 BGN annual allowance for persons with 50%+ permanent disability (2025).
    // Single flat amount regardless of exact disability percentage.
    let disabilityDeduction = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        if (profile.deductions.disabilityPercentage >= 50) {
            disabilityDeduction = 7920; // BGN — Art. 18 ЗДДФЛ
        }
    }

    // Mortgage interest deduction (for young families under 35, primary residence only).
    // Cap: 10,000 BGN (Art. 22a ЗДДФЛ).
    const mortgageDeduction = (profile.deductions.mortgageInterest.hasMortgage &&
        profile.deductions.mortgageInterest.isYoungFamily &&
        profile.deductions.mortgageInterest.propertyType === 'PRIMARY')
        ? Math.min(profile.deductions.mortgageInterest.interestPaid, 10000)
        : 0;

    // Education expenses: cap 5,000 BGN/year (Art. 22б ЗДДФЛ).
    const EDUCATION_DEDUCTION_LIMIT = 5000; // BGN per year
    const educationDeduction = Math.min(
        profile.deductions.education.expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0),
        EDUCATION_DEDUCTION_LIMIT
    );

    // Voluntary contributions deduction
    const voluntaryDeduction = profile.deductions.voluntaryContributions.pension +
        profile.deductions.voluntaryContributions.health;

    // Donations: Art. 22 ЗДДФЛ — deducted as % of annual taxable base, total cap 65%.
    // Public benefit orgs (ЗЮЛНЦ): up to 15% of taxable base; other eligible orgs: up to 5%.
    const publicBenefitTotal = profile.deductions.donations
        .filter(d => d.isPublicBenefit)
        .reduce((s, d) => s + Math.max(0, d.amount || 0), 0);
    const standardDonationsTotal = profile.deductions.donations
        .filter(d => !d.isPublicBenefit)
        .reduce((s, d) => s + Math.max(0, d.amount || 0), 0);
    const taxBase = Math.max(0, _taxableIncome);
    const donationsDeduction = Math.min(
        Math.min(publicBenefitTotal, taxBase * 0.15) + Math.min(standardDonationsTotal, taxBase * 0.05),
        taxBase * 0.65
    );

    // Home renovation deduction (with contractor): cap 5,000 BGN (Art. 22д ЗДДФЛ).
    const renovationDeduction = profile.deductions.homeRenovation.hasRenovation
        ? Math.min(profile.deductions.homeRenovation.amount, 5000)
        : 0;

    const total = childrenDeduction + disabilityDeduction + mortgageDeduction +
        educationDeduction + voluntaryDeduction + donationsDeduction + renovationDeduction;

    return {
        children: childrenDeduction,
        disability: disabilityDeduction,
        mortgage: mortgageDeduction,
        education: educationDeduction,
        voluntary: voluntaryDeduction,
        donations: donationsDeduction,
        renovation: renovationDeduction,
        total
    };
}
