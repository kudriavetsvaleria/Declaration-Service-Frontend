import { assessCalculationConfidence } from '../../confidence';
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { ES_TAX_CONFIG, ES_REGIONAL_BRACKETS, ES_COMMUNITY_NAMES } from './config';
import { getResidenceFraction, isTaxResident, isIncomeInScope } from '../shared/period-utils';

const SPECIAL_INCOME_CATEGORIES = ['DIVIDEND', 'INTEREST', 'PROPERTY_SALE'];

function toAnnual(amount: number, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    const multiplier = period === 'MONTH'
        ? Math.min(12, Math.max(1, monthsActive || 12))
        : yearFraction;
    return (amount || 0) * multiplier;
}

function toEUR(amount: number, currency?: string, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    const rate = (ES_TAX_CONFIG.exchangeRates as Record<string, number>)[currency || 'EUR'] || 1;
    return toAnnual(amount, period, monthsActive, yearFraction) * rate;
}

function progressiveTaxES(baseAmount: number): number {
    const b = Math.max(0, baseAmount);
    const brackets = ES_TAX_CONFIG.progressiveBrackets;
    let tax = 0;

    for (const bracket of brackets) {
        if (b <= bracket.from) continue;
        const upper = Number.isFinite(bracket.to) ? bracket.to : b;
        const taxableSlice = Math.min(b, upper) - bracket.from;
        if (taxableSlice > 0) {
            tax += taxableSlice * bracket.rate;
        }
    }

    return Math.max(0, tax);
}

/** Regional (autonomic) IRPF tax — tramo autonómico */
function regionalTaxES(baseAmount: number, community: string): number {
    const brackets = ES_REGIONAL_BRACKETS[community];
    if (!brackets) return 0;
    const b = Math.max(0, baseAmount);
    let tax = 0;
    for (const bracket of brackets) {
        if (b <= bracket.from) continue;
        const upper = Number.isFinite(bracket.to) ? bracket.to : b;
        const slice = Math.min(b, upper) - bracket.from;
        if (slice > 0) tax += slice * bracket.rate;
    }
    return Math.max(0, tax);
}

// ES savings (capital gains) brackets by tax year.
// 2023 LFI added two new top brackets (27% / 28%) for amounts above 200k and 300k EUR.
// Sources: AEAT / Ley de PGE 2023.
type EsBracket = { from: number; to: number; rate: number };

function getEsSavingsBrackets(taxYear: number): EsBracket[] {
    if (taxYear >= 2023) return ES_TAX_CONFIG.savingsBrackets; // 19/21/23/27/28%
    return [                                                    // ≤2022: 19/21/23/26%
        { from: 0,      to: 6000,    rate: 0.19 },
        { from: 6000,   to: 50000,   rate: 0.21 },
        { from: 50000,  to: 200000,  rate: 0.23 },
        { from: 200000, to: Infinity, rate: 0.26 },
    ];
}

function savingsTaxES(baseAmount: number, taxYear: number): number {
    const b = Math.max(0, baseAmount);
    const brackets = getEsSavingsBrackets(taxYear);
    let tax = 0;

    for (const bracket of brackets) {
        if (b <= bracket.from) continue;
        const upper = Number.isFinite(bracket.to) ? bracket.to : b;
        const taxableSlice = Math.min(b, upper) - bracket.from;
        if (taxableSlice > 0) {
            tax += taxableSlice * bracket.rate;
        }
    }

    return Math.max(0, tax);
}

export function calculateDeductionsES(profile: TaxProfile, taxableIncome: number) {
    const donations = Math.min(
        profile.deductions.donations.reduce((sum, donation) => sum + Math.max(0, donation.amount || 0), 0),
        Math.max(0, taxableIncome) * 0.15
    );

    const voluntary = Math.min(
        Math.max(0, profile.deductions.voluntaryContributions.pension || 0),
        1500
    );

    // Disability deduction (Deducción por minusvalía)
    // <74% disability: 3000 EUR
    // 75%+ disability: 9000 EUR
    let disabilityDeduction = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        if (profile.deductions.disabilityPercentage >= 75) {
            disabilityDeduction = 9000;
        } else if (profile.deductions.disabilityPercentage >= 33) {
            disabilityDeduction = 3000;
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

export function calculateTaxES(profile: TaxProfile): TaxCalculationResult {
    const calculationConfidence = assessCalculationConfidence(profile);
    const yearFraction = getResidenceFraction(profile, profile.residencePeriods[0]?.country || 'ES');
    const isResident = isTaxResident(profile, 'ES');

    let totalIncomeEUR = 0;
    let taxPaidEUR = 0;
    let specialBaseEUR = 0;
    let regularIncomeEUR = 0;
    let employmentIncomeEUR = 0;
    let outOfScopeEUR = 0;
    const currencyBreakdown: Record<string, number> = {};
    const breakdown: CalculationBreakdownItem[] = [];

    profile.incomes.forEach((income) => {
        const annualAmount = toAnnual(income.grossAmount || 0, income.period, income.monthsActive, yearFraction);
        const grossEUR = toEUR(income.grossAmount || 0, income.currency, income.period, income.monthsActive, yearFraction);
        const inScope = isIncomeInScope(income.sourceCountry, 'ES', isResident);

        totalIncomeEUR += grossEUR;

        const curr = income.currency || 'EUR';
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + annualAmount;

        if (!inScope) {
            outOfScopeEUR += grossEUR;
            return; // Non-residents not taxed on non-ES-source income
        }

        taxPaidEUR += toEUR(income.taxWithheld || 0, income.currency, income.period, income.monthsActive, yearFraction);

        if (SPECIAL_INCOME_CATEGORIES.includes(income.category)) {
            specialBaseEUR += grossEUR;
        } else {
            regularIncomeEUR += grossEUR;
            if (income.category === 'EMPLOYMENT') {
                employmentIncomeEUR += grossEUR;
            }
        }
    });

    if (!isResident && outOfScopeEUR > 0) {
        breakdown.push({
            section: 'income',
            label: 'Non-resident status',
            amount: 0,
            currency: 'EUR',
            note: `Less than 183 days in Spain — only Spain-sourced income is subject to Spanish tax (IRPF). Excluded foreign-source income: ${outOfScopeEUR.toFixed(2)} EUR.`
        });
    }

    breakdown.push({ section: 'income', label: 'Total gross income', amount: totalIncomeEUR, currency: 'EUR', note: 'Converted from all declared currencies.' });

    const employmentExpenseAllowance = employmentIncomeEUR > 0 ? 2000 : 0;
    const personalAllowance = 5550;
    const preDeductionTaxable = Math.max(0, regularIncomeEUR - employmentExpenseAllowance - personalAllowance);
    const deductions = calculateDeductionsES(profile, preDeductionTaxable);
    const appliedDeduction = Math.min(preDeductionTaxable, deductions.total);
    const taxableRegularEUR = Math.max(0, preDeductionTaxable - appliedDeduction);

    breakdown.push({ section: 'deduction', label: 'Employment expense allowance / personal allowance / deductions', amount: appliedDeduction, base: preDeductionTaxable, currency: 'EUR' });

    const regularTaxEUR = progressiveTaxES(taxableRegularEUR);
    const savingsTaxEUR = savingsTaxES(specialBaseEUR, profile.taxYear);

    const community = profile.autonomousCommunity || '';
    const communityName = ES_COMMUNITY_NAMES[community] || community;
    const hasRegional = !!ES_REGIONAL_BRACKETS[community];
    const regionalRegularTaxEUR = hasRegional ? regionalTaxES(taxableRegularEUR, community) : 0;

    const stateNote = hasRegional
        ? `State tramo estatal for ${communityName}.`
        : 'State tramo estatal only. Select autonomous community for combined IRPF total.';

    breakdown.push({
        section: 'tax',
        label: 'IRPF — state portion (tramo estatal)',
        amount: regularTaxEUR,
        base: taxableRegularEUR,
        currency: 'EUR',
        note: stateNote
    });

    if (hasRegional) {
        breakdown.push({
            section: 'tax',
            label: `IRPF — regional portion (${communityName})`,
            amount: regionalRegularTaxEUR,
            base: taxableRegularEUR,
            currency: 'EUR',
            note: `Tramo autonómico for ${communityName} (2024 rates).`
        });
    } else {
        breakdown.push({
            section: 'tax',
            label: 'IRPF — regional portion (tramo autonómico)',
            amount: 0,
            base: taxableRegularEUR,
            currency: 'EUR',
            note: 'No autonomous community selected. Choose your community in the wizard to compute the regional portion.'
        });
    }

    if (savingsTaxEUR > 0) breakdown.push({ section: 'tax', label: 'Savings tax (state + regional combined)', amount: savingsTaxEUR, base: specialBaseEUR, currency: 'EUR', note: 'Savings income taxed at flat rates (state portion). Regional savings rates are similar.' });

    const estimatedTaxEUR = regularTaxEUR + regionalRegularTaxEUR + savingsTaxEUR;
    const remainingTaxEUR = Math.max(0, estimatedTaxEUR - taxPaidEUR);
    const overpayment = Math.max(0, taxPaidEUR - estimatedTaxEUR);

    breakdown.push({ section: 'payment', label: 'Tax already paid / withheld', amount: taxPaidEUR, currency: 'EUR' });
    breakdown.push({ section: 'summary', label: 'Final tax due', amount: remainingTaxEUR, currency: 'EUR', note: overpayment > 0 ? `Overpayment: ${overpayment.toFixed(2)} EUR` : undefined });

    return {
        totalIncomeBGN: totalIncomeEUR,
        socialSecurityBGN: 0,
        healthInsuranceBGN: 0,
        totalTaxableIncomeBGN: taxableRegularEUR + specialBaseEUR,
        estimatedTaxBGN: regularTaxEUR + regionalRegularTaxEUR + savingsTaxEUR,
        taxPaidBGN: taxPaidEUR,
        remainingTaxBGN: remainingTaxEUR,
        overpayment,
        currencyBreakdown,
        deductions: {
            ...deductions,
            total: appliedDeduction
        },
        dividendTax: savingsTaxEUR,
        rentTax: 0,
        interestTax: 0,
        propertySaleTax: 0,
        earlyFilingDiscount: 0,
        finalTaxDue: remainingTaxEUR,
        calculationConfidence,
        breakdown
    };
}
