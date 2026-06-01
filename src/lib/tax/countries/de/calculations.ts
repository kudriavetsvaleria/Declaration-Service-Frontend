import { assessCalculationConfidence } from '../../confidence';
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { DE_TAX_CONFIG } from './config';
import { getResidenceFraction, isTaxResident, isIncomeInScope } from '../shared/period-utils';
import { getCurrentLanguage } from '@/i18n/currentLanguage';
import { rateStore } from '../../services/rateStore';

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

/** Approximate EUR rates used when the config entry is missing (prevents 1:1 fallback). */
const EUR_RATE_DEFAULTS: Record<string, number> = {
    EUR: 1, PLN: 0.233, USD: 0.926, GBP: 1.173, CZK: 0.040,
    UAH: 0.0194,  // 1 UAH ≈ 0.0194 EUR  (1 EUR ≈ 51.6 UAH, current NBU rate)
    BGN: 0.511,
};

function toEUR(amount: number, currency?: string, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    const curr = currency || 'EUR';
    const configRate = (DE_TAX_CONFIG.exchangeRates as Record<string, number>)[curr]
        ?? EUR_RATE_DEFAULTS[curr]   // safe fallback — UAH never defaults to 1
        ?? 1;
    const rate = rateStore.getRate(curr, configRate);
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

// §33 Abs. 3 EStG — zumutbare Belastung (reasonable burden threshold).
// Medical expenses are deductible only above this progressive threshold.
// Rates per income segment depend on number of children.
function zumutbareLastung(income: number, childCount: number): number {
    const rates = childCount === 0
        ? [0.05, 0.06, 0.07]
        : childCount <= 2
            ? [0.04, 0.05, 0.06]
            : [0.02, 0.03, 0.04];

    const b1 = 15340, b2 = 51130;
    const t1 = Math.min(income, b1) * rates[0];
    const t2 = Math.max(0, Math.min(income, b2) - b1) * rates[1];
    const t3 = Math.max(0, income - b2) * rates[2];
    return t1 + t2 + t3;
}

export function calculateDeductionsDE(profile: TaxProfile, taxableIncome: number) {
    const donations = Math.min(
        profile.deductions.donations.reduce((sum, donation) => sum + Math.max(0, donation.amount || 0), 0),
        Math.max(0, taxableIncome) * 0.2
    );

    // §10 Abs. 1 Nr. 2 EStG — Rürup/Basis-Rente cap (year-indexed, 100% deductible since 2023)
    const voluntaryCap = profile.taxYear >= 2026 ? 30826
        : profile.taxYear >= 2025 ? 28750
        : profile.taxYear >= 2024 ? 27566
        : profile.taxYear >= 2023 ? 26528
        : 25787;
    const voluntary = Math.min(
        Math.max(0, profile.deductions.voluntaryContributions.pension || 0) + Math.max(0, profile.deductions.voluntaryContributions.health || 0),
        voluntaryCap
    );

    // §10 Abs. 1 Nr. 7 EStG — Berufsausbildungskosten (first degree / vocational training), cap 6,000 EUR
    const EDUCATION_CAP = 6000;
    const educationDeduction = Math.min(
        profile.deductions.education.expenses.reduce((sum, e) => sum + Math.max(0, e.amount || 0), 0),
        EDUCATION_CAP
    );

    // §33b Abs. 3 EStG — Behinderten-Pauschbetrag by GdB bracket
    let disabilityDeduction = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        const gdb = profile.deductions.disabilityPercentage;
        if      (gdb >= 100) disabilityDeduction = 7400;
        else if (gdb >= 90)  disabilityDeduction = 6540;
        else if (gdb >= 80)  disabilityDeduction = 5460;
        else if (gdb >= 70)  disabilityDeduction = 4380;
        else if (gdb >= 60)  disabilityDeduction = 3570;
        else if (gdb >= 50)  disabilityDeduction = 3000;
        else if (gdb >= 40)  disabilityDeduction = 1780;
        else if (gdb >= 30)  disabilityDeduction = 1320;
        else if (gdb >= 20)  disabilityDeduction = 924;
    }

    // §33 EStG — Außergewöhnliche Belastungen (extraordinary expenses, incl. medical).
    // Only the amount exceeding the zumutbare Belastung threshold is deductible.
    let medicalDeduction = 0;
    if (profile.deductions.medical?.hasMedicalExpenses) {
        const medicalAmount = Math.max(0, profile.deductions.medical.amount || 0);
        const childCount = profile.deductions.children?.length || 0;
        const threshold = zumutbareLastung(Math.max(0, taxableIncome), childCount);
        medicalDeduction = Math.max(0, medicalAmount - threshold);
    }

    return {
        children: 0,
        disability: disabilityDeduction,
        mortgage: 0,
        education: educationDeduction,
        voluntary,
        donations,
        renovation: medicalDeduction, // reuse renovation slot for medical (no DE renovation deduction)
        total: voluntary + donations + disabilityDeduction + educationDeduction + medicalDeduction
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
        const inScope = isIncomeInScope(income.sourceCountry, 'DE', isResident, income.workCountry);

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

    // Kinderfreibetrag §32 EStG: 4,656 EUR per child per parent (2024).
    // Finanzamt does Günstigerprüfung vs Kindergeld automatically — we apply the allowance
    // as a taxable-income reduction since the wizard user is calculating the rough liability.
    const KINDERFREIBETRAG_PER_CHILD = profile.taxYear >= 2025 ? 4800 : 4656;
    const eligibleChildren = profile.deductions.children.filter(c => {
        if (!c.birthDate) return false;
        const age = new Date(`${profile.taxYear}-12-31`).getFullYear() - new Date(c.birthDate).getFullYear();
        return age < 18 || c.isDisabled || c.isStudying;
    });
    const kinderfreibetragEUR = eligibleChildren.length * KINDERFREIBETRAG_PER_CHILD;

    const preDeductionTaxable = Math.max(0, regularIncomeEUR - socialSecurityEUR - healthInsuranceEUR - employmentExpenseAllowance - kinderfreibetragEUR);
    const deductions = calculateDeductionsDE(profile, preDeductionTaxable);
    const appliedDeduction = Math.min(preDeductionTaxable, deductions.total);
    const taxableRegularEUR = Math.max(0, preDeductionTaxable - appliedDeduction);

    if (kinderfreibetragEUR > 0) {
        breakdown.push({
            section: 'deduction',
            label: l(`Kinderfreibetrag (${eligibleChildren.length} × ${KINDERFREIBETRAG_PER_CHILD} EUR)`, `Kinderfreibetrag (${eligibleChildren.length} × ${KINDERFREIBETRAG_PER_CHILD} EUR)`),
            amount: kinderfreibetragEUR,
            currency: 'EUR',
            note: l('§32 EStG. Finanzamt автоматично порівнює з Kindergeld і застосовує вигіднішу опцію.', '§32 EStG. Finanzamt automatically compares with Kindergeld and applies the more favourable option.')
        });
    }
    // deductions.renovation slot holds §33 EStG medical deduction (DE has no renovation deduction)
    if (deductions.renovation > 0) {
        const childCount = profile.deductions.children?.length || 0;
        const threshold = zumutbareLastung(Math.max(0, preDeductionTaxable), childCount);
        breakdown.push({
            section: 'deduction',
            label: l('Außergewöhnliche Belastungen — медичні витрати (§33 EStG)', 'Außergewöhnliche Belastungen — medical expenses (§33 EStG)'),
            amount: deductions.renovation,
            currency: 'EUR',
            note: l(
                `Вираховується лише частина, що перевищує zumutbare Belastung (${threshold.toFixed(0)} EUR). Поріг залежить від доходу та кількості дітей.`,
                `Only the portion exceeding the zumutbare Belastung threshold (${threshold.toFixed(0)} EUR) is deductible. Threshold depends on income and number of children.`
            )
        });
    }
    breakdown.push({ section: 'deduction', label: l('Витратна надбавка / відрахування', 'Employment allowance / deductions'), amount: appliedDeduction, base: preDeductionTaxable, currency: 'EUR' });

    const regularTaxEUR = Math.max(0, progressiveTaxDE(taxableRegularEUR, profile.taxYear));
    const solidaritySurchargeEUR = regularTaxEUR > 18130 ? (regularTaxEUR - 18130) * 0.055 : 0;
    const investmentTaxEUR = specialBaseEUR * DE_TAX_CONFIG.investmentIncomeTaxRate;

    breakdown.push({ section: 'tax', label: l('Прогресивний прибутковий податок', 'Progressive income tax'), amount: regularTaxEUR, base: taxableRegularEUR, currency: 'EUR' });
    if (solidaritySurchargeEUR > 0) breakdown.push({ section: 'tax', label: l('Надбавка солідарності (5.5%)', 'Solidarity surcharge (5.5%)'), amount: solidaritySurchargeEUR, base: regularTaxEUR, rate: 0.055, currency: 'EUR' });
    if (investmentTaxEUR > 0) breakdown.push({ section: 'tax', label: l('Податок на інвестиційний дохід', 'Investment income tax'), amount: investmentTaxEUR, base: specialBaseEUR, rate: DE_TAX_CONFIG.investmentIncomeTaxRate, currency: 'EUR' });

    // Progressionsvorbehalt (§32b EStG): ALG I is tax-free but raises the effective rate
    // on other income. Extra tax = tax(regular + ALG I) - tax(regular).
    const alg1EUR = Math.max(0, profile.governmentBenefits?.alg1Amount || 0);
    let progressionExtra = 0;
    if (alg1EUR > 0) {
        const taxWithAlg1 = progressiveTaxDE(taxableRegularEUR + alg1EUR, profile.taxYear);
        progressionExtra = Math.max(0, taxWithAlg1 - regularTaxEUR);
        breakdown.push({
            section: 'tax',
            label: l('Progressionsvorbehalt — надбавка через ALG I', 'Progressionsvorbehalt — ALG I surcharge'),
            amount: progressionExtra,
            base: alg1EUR,
            currency: 'EUR',
            note: l(
                `Arbeitslosengeld I (${alg1EUR.toFixed(2)} EUR) не оподатковується, але підвищує ефективну ставку на інші доходи (§32b EStG).`,
                `Arbeitslosengeld I (${alg1EUR.toFixed(2)} EUR) is tax-free but raises the effective rate on other income (§32b EStG).`
            )
        });
    }

    const estimatedTaxEUR = regularTaxEUR + solidaritySurchargeEUR + investmentTaxEUR + progressionExtra;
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
            children: kinderfreibetragEUR,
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
