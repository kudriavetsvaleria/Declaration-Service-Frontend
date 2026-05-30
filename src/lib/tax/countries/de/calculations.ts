import { assessCalculationConfidence } from '../../confidence';
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { DE_TAX_CONFIG } from './config';
import { getResidenceFraction, isTaxResident, isIncomeInScope } from '../shared/period-utils';
import { getCurrentLanguage } from '@/i18n/currentLanguage';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

const SELF_INSURED_CATEGORIES = ['FREELANCE', 'BUSINESS', 'RENT', 'OTHER'];
const SPECIAL_INCOME_CATEGORIES = ['DIVIDEND', 'INTEREST', 'PROPERTY_SALE'];

function toAnnual(amount: number, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    const multiplier = period === 'MONTH'
        ? Math.min(12, Math.max(1, monthsActive || 12))
        : yearFraction;
    return (amount || 0) * multiplier;
}

function toEUR(amount: number, currency?: string, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    const rate = (DE_TAX_CONFIG.exchangeRates as Record<string, number>)[currency || 'EUR'] || 1;
    return toAnnual(amount, period, monthsActive, yearFraction) * rate;
}

// EStG §32a year-specific bracket thresholds (cold-progression adjustments).
// Sources: Jahressteuergesetz 2022/2023, Inflationsausgleichsgesetz 2024, Steuerfortentwicklungsgesetz 2025.
interface DeBrackets { b1: number; b2: number; b3: number; coefA: number; coefB: number; }

function getDeBrackets(taxYear: number): DeBrackets {
    if (taxYear >= 2025) return { b1: 12096, b2: 17443, b3: 68480, coefA: 979.18, coefB: 192.59 };
    if (taxYear === 2024) return { b1: 11784, b2: 17005, b3: 66760, coefA: 941.74, coefB: 191.73 };
    // 2023 and earlier (Grundfreibetrag raised to 10,908 per JStG 2022)
    return { b1: 10908, b2: 15999, b3: 62809, coefA: 979.18, coefB: 192.59 };
}

function progressiveTaxDE(baseAmount: number, taxYear: number): number {
    const b = Math.max(0, baseAmount);
    const { b1, b2, b3, coefA, coefB } = getDeBrackets(taxYear);
    const b4 = 277826; // start of 45% zone - unchanged since 2007

    if (b <= b1) return 0;
    if (b <= b2) {
        const y = (b - b1) / 10000;
        return (coefA * y + 1400) * y;
    }
    const taxAtB2 = (() => { const y = (b2 - b1) / 10000; return (coefA * y + 1400) * y; })();
    if (b <= b3) {
        const z = (b - b2) / 10000;
        return (coefB * z + 2397) * z + taxAtB2;
    }
    const taxAtB3 = (() => { const z = (b3 - b2) / 10000; return (coefB * z + 2397) * z + taxAtB2; })();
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

// ── Freiberufler / Gewerbetreibender self-employment path ─────────────────────

function calculateSelfEmployedDE(profile: TaxProfile): TaxCalculationResult {
    const confidence = assessCalculationConfidence(profile);
    const breakdown: CalculationBreakdownItem[] = [];
    const isFreiberufler = profile.selfEmployedStatus === 'FREIBERUFLER';
    const statusLabel = isFreiberufler ? 'Freiberufler' : 'Gewerbetreibender';
    const currency = profile.selfEmployedCurrency || 'EUR';

    const grossRevenueEUR = toEUR(profile.selfEmployedRevenue || 0, currency);
    const useStd = profile.selfEmployedUseStandardExpenses !== false;
    // DE: no fixed standard expense %; user should enter actual expenses.
    // If "standard" selected, apply 25% as a general professional-cost estimate.
    const STD_EXPENSE_PCT = 0.25;
    const expenseEUR = useStd
        ? grossRevenueEUR * STD_EXPENSE_PCT
        : Math.min(toEUR(profile.selfEmployedExpenses || 0, currency), grossRevenueEUR);
    const taxBaseEUR = Math.max(0, grossRevenueEUR - expenseEUR);

    // Progressive income tax
    const pitEUR = progressiveTaxDE(taxBaseEUR, profile.taxYear);

    // Solidarity surcharge (Solidaritätszuschlag): 5.5% of PIT, exempt if PIT < threshold
    const soliThreshold = profile.taxYear >= 2021 ? 17543 : 972;
    const soliEUR = pitEUR > soliThreshold ? pitEUR * 0.055 : 0;

    // Gewerbesteuer (only Gewerbetreibender): effective rate ~14% on profit over 24,500 EUR Freibetrag
    const GEWERBE_FREIBETRAG = 24500;
    const gewerbeBase = isFreiberufler ? 0 : Math.max(0, taxBaseEUR - GEWERBE_FREIBETRAG);
    const GEWERBE_RATE = 0.035 * 3.5; // Steuermesszahl 3.5% × typical Hebesatz 350% ≈ 12.25%
    const gewerbeEUR = gewerbeBase * GEWERBE_RATE;
    // Gewerbesteuer offsets income tax: credit = min(gewerbeEUR, 3.8 × Steuermesszahl)
    const gewerbeCredit = Math.min(gewerbeEUR, gewerbeBase * 0.035 * 3.8);

    // Statutory health insurance (GKV) for self-employed - optional but typical
    // 14.9% (GKV) + 3.4% (Pflegeversicherung) on income, capped at ~66,150 EUR/year
    const KV_RATE = 0.149 + 0.034; // 18.3%
    const KV_MAX_BASE = profile.taxYear >= 2025 ? 66150 : 62100;
    const kvBase = Math.min(taxBaseEUR, KV_MAX_BASE);
    const kvEUR = kvBase * KV_RATE;

    const estimatedTax = Math.max(0, pitEUR + soliEUR + gewerbeEUR - gewerbeCredit);
    const finalTaxDue = estimatedTax + kvEUR;

    breakdown.push({ section: 'income', label: 'Валовий дохід', amount: grossRevenueEUR, currency: 'EUR', note: currency !== 'EUR' ? `Перераховано з ${currency}` : undefined });
    breakdown.push({ section: 'selfemployed', label: `${statusLabel}: витрати (${useStd ? '25% оцінка' : 'фактичні'})`, amount: expenseEUR, base: grossRevenueEUR, rate: useStd ? STD_EXPENSE_PCT : undefined, currency: 'EUR' });
    breakdown.push({ section: 'selfemployed', label: `${statusLabel}: оподатковувана база`, amount: taxBaseEUR, currency: 'EUR' });
    breakdown.push({ section: 'tax', label: 'Einkommensteuer (прогресивний)', amount: pitEUR, base: taxBaseEUR, currency: 'EUR' });
    if (soliEUR > 0) breakdown.push({ section: 'tax', label: 'Solidaritätszuschlag (5.5%)', amount: soliEUR, base: pitEUR, rate: 0.055, currency: 'EUR' });
    if (!isFreiberufler && gewerbeEUR > 0) {
        breakdown.push({ section: 'tax', label: 'Gewerbesteuer (~12.25%)', amount: gewerbeEUR, base: gewerbeBase, rate: GEWERBE_RATE, currency: 'EUR', note: `Freibetrag ${GEWERBE_FREIBETRAG.toLocaleString()} EUR. Зарахування: ${gewerbeCredit.toFixed(2)} EUR` });
    }
    breakdown.push({ section: 'social', label: 'Kranken- + Pflegeversicherung (18.3%)', amount: kvEUR, base: kvBase, rate: KV_RATE, currency: 'EUR', note: `Максимальна база: ${KV_MAX_BASE.toLocaleString()} EUR/рік. Freiberufler, як правило, самостійно обирають ГКВ або ПКВ.` });
    breakdown.push({ section: 'summary', label: 'Загальне до сплати', amount: finalTaxDue, currency: 'EUR', note: `Прибутковий податок ${estimatedTax.toFixed(2)} EUR + ГКВ ${kvEUR.toFixed(2)} EUR` });

    return {
        totalIncomeBGN: grossRevenueEUR,
        socialSecurityBGN: kvEUR,
        healthInsuranceBGN: kvEUR,
        totalTaxableIncomeBGN: taxBaseEUR,
        estimatedTaxBGN: pitEUR + soliEUR + gewerbeEUR - gewerbeCredit,
        taxPaidBGN: 0,
        remainingTaxBGN: pitEUR + soliEUR + gewerbeEUR - gewerbeCredit,
        overpayment: 0,
        currencyBreakdown: { [currency]: profile.selfEmployedRevenue || 0 },
        deductions: { children: 0, disability: 0, mortgage: 0, education: 0, voluntary: 0, donations: 0, renovation: 0, total: expenseEUR },
        dividendTax: 0, rentTax: 0, interestTax: 0, propertySaleTax: 0,
        earlyFilingDiscount: 0,
        finalTaxDue,
        calculationConfidence: confidence,
        breakdown,
    };
}

export function calculateTaxDE(profile: TaxProfile): TaxCalculationResult {
    if (profile.selfEmployedStatus === 'FREIBERUFLER' || profile.selfEmployedStatus === 'GEWERBETREIBENDER') {
        return calculateSelfEmployedDE(profile);
    }

    const calculationConfidence = assessCalculationConfidence(profile);
    const yearFraction = getResidenceFraction(profile, profile.residencePeriods[0]?.country || 'DE');
    const isResident = isTaxResident(profile, 'DE');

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
        const inScope = isIncomeInScope(income.sourceCountry, 'DE', isResident);

        totalIncomeEUR += grossEUR;

        const curr = income.currency || 'EUR';
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + annualAmount;

        if (!inScope) {
            outOfScopeEUR += grossEUR;
            return; // Non-residents not taxed on non-DE-source income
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
            label: l('Статус нерезидента', 'Non-resident status'),
            amount: 0,
            currency: 'EUR',
            note: l(`Менше 183 днів у Німеччині - лише доходи з джерел у Німеччині підлягають оподаткуванню. Виключено іноземні доходи: ${outOfScopeEUR.toFixed(2)} EUR.`,
                    `Less than 183 days in Germany - only Germany-sourced income is subject to German tax. Excluded foreign-source income: ${outOfScopeEUR.toFixed(2)} EUR.`)
        });
    }

    breakdown.push({ section: 'income', label: l('Загальний брутто-дохід', 'Total gross income'), amount: totalIncomeEUR, currency: 'EUR', note: l('Конвертовано з усіх задекларованих валют.', 'Converted from all declared currencies.') });

    const hasSelfInsured =
        profile.isSelfInsured === 'YES' ||
        profile.incomes.some((i) => SELF_INSURED_CATEGORIES.includes(i.category) && isIncomeInScope(i.sourceCountry, 'DE', isResident));

    let socialSecurityEUR = 0;
    let healthInsuranceEUR = 0;
    if (hasSelfInsured) {
        const paid = Math.max(0, profile.socialInsurance?.contributionsPaidInPL || 0);
        socialSecurityEUR = paid * 0.55;
        healthInsuranceEUR = paid * 0.45;

        breakdown.push({ section: 'social', label: l('Внески на соціальне страхування', 'Social contribution'), amount: socialSecurityEUR, base: paid, rate: 0.55, currency: 'EUR' });
        breakdown.push({ section: 'social', label: l('Внески на медичне страхування', 'Health contribution'), amount: healthInsuranceEUR, base: paid, rate: 0.45, currency: 'EUR' });
    }

    const employmentExpenseAllowance = employmentIncomeEUR > 0 ? 1230 : 0;
    const preDeductionTaxable = Math.max(0, regularIncomeEUR - socialSecurityEUR - healthInsuranceEUR - employmentExpenseAllowance);
    const deductions = calculateDeductionsDE(profile, preDeductionTaxable);
    const appliedDeduction = Math.min(preDeductionTaxable, deductions.total);
    const taxableRegularEUR = Math.max(0, preDeductionTaxable - appliedDeduction);

    breakdown.push({ section: 'deduction', label: l('Витратна надбавка / відрахування', 'Employment allowance / deductions'), amount: appliedDeduction, base: preDeductionTaxable, currency: 'EUR' });

    const regularTaxEUR = Math.max(0, progressiveTaxDE(taxableRegularEUR, profile.taxYear));
    const solidaritySurchargeEUR = regularTaxEUR > 18130 ? (regularTaxEUR - 18130) * 0.055 : 0;
    const investmentTaxEUR = specialBaseEUR * DE_TAX_CONFIG.investmentIncomeTaxRate;

    breakdown.push({ section: 'tax', label: l('Прогресивний прибутковий податок', 'Progressive income tax'), amount: regularTaxEUR, base: taxableRegularEUR, currency: 'EUR' });
    if (solidaritySurchargeEUR > 0) breakdown.push({ section: 'tax', label: l('Надбавка солідарності (5.5%)', 'Solidarity surcharge (5.5%)'), amount: solidaritySurchargeEUR, base: regularTaxEUR, rate: 0.055, currency: 'EUR' });
    if (investmentTaxEUR > 0) breakdown.push({ section: 'tax', label: l('Податок на інвестиційний дохід', 'Investment income tax'), amount: investmentTaxEUR, base: specialBaseEUR, rate: DE_TAX_CONFIG.investmentIncomeTaxRate, currency: 'EUR' });

    const estimatedTaxEUR = regularTaxEUR + solidaritySurchargeEUR + investmentTaxEUR;
    const remainingTaxEUR = Math.max(0, estimatedTaxEUR - taxPaidEUR);
    const overpayment = Math.max(0, taxPaidEUR - estimatedTaxEUR);

    breakdown.push({ section: 'payment', label: l('Податок вже сплачено / утримано', 'Tax already paid / withheld'), amount: taxPaidEUR, currency: 'EUR' });
    breakdown.push({ section: 'summary', label: l('Підсумковий податок до сплати', 'Final tax due'), amount: remainingTaxEUR, currency: 'EUR', note: overpayment > 0 ? l(`Переплата: ${overpayment.toFixed(2)} EUR`, `Overpayment: ${overpayment.toFixed(2)} EUR`) : undefined });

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
