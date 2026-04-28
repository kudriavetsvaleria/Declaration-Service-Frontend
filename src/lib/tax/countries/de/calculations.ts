import { assessCalculationConfidence } from '../../confidence';
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { DE_TAX_CONFIG } from './config';

const SELF_INSURED_CATEGORIES = ['FREELANCE', 'BUSINESS', 'RENT', 'OTHER'];
const SPECIAL_INCOME_CATEGORIES = ['DIVIDEND', 'INTEREST', 'PROPERTY_SALE'];

function toAnnual(amount: number, period?: 'MONTH' | 'YEAR', monthsActive?: number): number {
    const multiplier = period === 'MONTH'
        ? Math.min(12, Math.max(1, monthsActive || 12))
        : 1;
    return (amount || 0) * multiplier;
}

function toEUR(amount: number, currency?: string, period?: 'MONTH' | 'YEAR', monthsActive?: number): number {
    const rate = (DE_TAX_CONFIG.exchangeRates as Record<string, number>)[currency || 'EUR'] || 1;
    return toAnnual(amount, period, monthsActive) * rate;
}

function progressiveTaxDE(baseAmount: number): number {
    const b = Math.max(0, baseAmount);
    // 2025 bracket thresholds (EStG §32a, +2.6% cold-progression adjustment vs 2023).
    const b1 = DE_TAX_CONFIG.thresholds.basicAllowance; // 12,096 EUR
    const b2 = 17443;   // end of zone 1  (2023: 17,005)
    const b3 = 68480;   // end of zone 2  (2023: 66,760)
    const b4 = 277826;  // start of 45%   (unchanged)

    if (b <= b1) return 0;
    if (b <= b2) {
        // Zone 1: 14% → ~24%, polynomial (y = (b - b1) / 10,000)
        const y = (b - b1) / 10000;
        return (979.18 * y + 1400) * y;
    }
    // Tax at end of zone 1, used as constant for zone 2
    const taxAtB2 = (() => { const y = (b2 - b1) / 10000; return (979.18 * y + 1400) * y; })();
    if (b <= b3) {
        // Zone 2: ~24% → 42%, polynomial (z = (b - b2) / 10,000)
        const z = (b - b2) / 10000;
        return (192.59 * z + 2397) * z + taxAtB2;
    }
    // Tax at end of zone 2, used to derive flat-zone constants
    const taxAtB3 = (() => { const z = (b3 - b2) / 10000; return (192.59 * z + 2397) * z + taxAtB2; })();
    const c3 = 0.42 * b3 - taxAtB3;
    if (b <= b4) {
        return 0.42 * b - c3;
    }
    const taxAtB4 = 0.42 * b4 - c3;
    const c4 = 0.45 * b4 - taxAtB4;
    return 0.45 * b - c4;
}

export function calculateDeductionsDE(profile: TaxProfile, taxableIncome: number) {
    const donations = Math.min(
        profile.deductions.donations.reduce((sum, donation) => sum + Math.max(0, donation.amount || 0), 0),
        Math.max(0, taxableIncome) * 0.2
    );

    const voluntary = Math.min(
        Math.max(0, profile.deductions.voluntaryContributions.pension || 0) + Math.max(0, profile.deductions.voluntaryContributions.health || 0),
        27566
    );

    // Disability allowance (Behindertenpauschbetrag)
    // 50%+ disability: 3700 EUR
    let disabilityDeduction = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        if (profile.deductions.disabilityPercentage >= 50) {
            disabilityDeduction = 3700;
        }
    }

    return {
        children: 0,
        disability: disabilityDeduction,
        mortgage: 0,
        education: 0,
        voluntary,
        donations,
        renovation: 0,
        total: voluntary + donations + disabilityDeduction
    };
}

export function calculateTaxDE(profile: TaxProfile): TaxCalculationResult {
    const calculationConfidence = assessCalculationConfidence(profile);

    let totalIncomeEUR = 0;
    let taxPaidEUR = 0;
    let specialBaseEUR = 0;
    let regularIncomeEUR = 0;
    let employmentIncomeEUR = 0;
    const currencyBreakdown: Record<string, number> = {};
    const breakdown: CalculationBreakdownItem[] = [];

    profile.incomes.forEach((income) => {
        const annualAmount = toAnnual(income.grossAmount || 0, income.period, income.monthsActive);
        const grossEUR = toEUR(income.grossAmount || 0, income.currency, income.period, income.monthsActive);
        totalIncomeEUR += grossEUR;

        const curr = income.currency || 'EUR';
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + annualAmount;

        taxPaidEUR += toEUR(income.taxWithheld || 0, income.currency, income.period, income.monthsActive);

        if (SPECIAL_INCOME_CATEGORIES.includes(income.category)) {
            specialBaseEUR += grossEUR;
        } else {
            regularIncomeEUR += grossEUR;
            if (income.category === 'EMPLOYMENT') {
                employmentIncomeEUR += grossEUR;
            }
        }
    });

    breakdown.push({ section: 'income', label: 'Total gross income', amount: totalIncomeEUR, currency: 'EUR', note: 'Converted from all declared currencies.' });

    const hasSelfInsured =
        profile.isSelfInsured === 'YES' ||
        profile.incomes.some((i) => SELF_INSURED_CATEGORIES.includes(i.category));

    let socialSecurityEUR = 0;
    let healthInsuranceEUR = 0;
    if (hasSelfInsured) {
        const paid = Math.max(0, profile.socialInsurance?.contributionsPaidInPL || 0);
        socialSecurityEUR = paid * 0.55;
        healthInsuranceEUR = paid * 0.45;

        breakdown.push({ section: 'social', label: 'Social contribution', amount: socialSecurityEUR, base: paid, rate: 0.55, currency: 'EUR' });
        breakdown.push({ section: 'social', label: 'Health contribution', amount: healthInsuranceEUR, base: paid, rate: 0.45, currency: 'EUR' });
    }

    const employmentExpenseAllowance = employmentIncomeEUR > 0 ? 1230 : 0;
    const preDeductionTaxable = Math.max(0, regularIncomeEUR - socialSecurityEUR - healthInsuranceEUR - employmentExpenseAllowance);
    const deductions = calculateDeductionsDE(profile, preDeductionTaxable);
    const appliedDeduction = Math.min(preDeductionTaxable, deductions.total);
    const taxableRegularEUR = Math.max(0, preDeductionTaxable - appliedDeduction);

    breakdown.push({ section: 'deduction', label: 'Employment allowance / deductions', amount: appliedDeduction, base: preDeductionTaxable, currency: 'EUR' });

    const regularTaxEUR = Math.max(0, progressiveTaxDE(taxableRegularEUR));
    const solidaritySurchargeEUR = regularTaxEUR > 18130 ? (regularTaxEUR - 18130) * 0.055 : 0;
    const investmentTaxEUR = specialBaseEUR * DE_TAX_CONFIG.investmentIncomeTaxRate;

    breakdown.push({ section: 'tax', label: 'Progressive income tax', amount: regularTaxEUR, base: taxableRegularEUR, currency: 'EUR' });
    if (solidaritySurchargeEUR > 0) breakdown.push({ section: 'tax', label: 'Solidarity surcharge', amount: solidaritySurchargeEUR, base: regularTaxEUR, rate: 0.055, currency: 'EUR' });
    if (investmentTaxEUR > 0) breakdown.push({ section: 'tax', label: 'Investment income tax', amount: investmentTaxEUR, base: specialBaseEUR, rate: DE_TAX_CONFIG.investmentIncomeTaxRate, currency: 'EUR' });

    const estimatedTaxEUR = regularTaxEUR + solidaritySurchargeEUR + investmentTaxEUR;
    const remainingTaxEUR = Math.max(0, estimatedTaxEUR - taxPaidEUR);
    const overpayment = Math.max(0, taxPaidEUR - estimatedTaxEUR);

    breakdown.push({ section: 'payment', label: 'Tax already paid / withheld', amount: taxPaidEUR, currency: 'EUR' });
    breakdown.push({ section: 'summary', label: 'Final tax due', amount: remainingTaxEUR, currency: 'EUR', note: overpayment > 0 ? `Overpayment: ${overpayment.toFixed(2)} EUR` : undefined });

    return {
        totalIncomeBGN: totalIncomeEUR,
        socialSecurityBGN: socialSecurityEUR,
        healthInsuranceBGN: healthInsuranceEUR,
        totalTaxableIncomeBGN: taxableRegularEUR + specialBaseEUR,
        estimatedTaxBGN: estimatedTaxEUR,
        taxPaidBGN: taxPaidEUR,
        remainingTaxBGN: remainingTaxEUR,
        overpayment,
        currencyBreakdown,
        deductions: {
            ...deductions,
            total: appliedDeduction
        },
        dividendTax: investmentTaxEUR,
        rentTax: 0,
        interestTax: 0,
        propertySaleTax: 0,
        earlyFilingDiscount: 0,
        finalTaxDue: remainingTaxEUR,
        calculationConfidence,
        breakdown
    };
}
