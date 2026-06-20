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
// Abgeltungssteuer (§32d EStG) applies to capital investment income only.
// PROPERTY_SALE (private real estate) is NOT capital income — handled separately
// under §23 EStG (Spekulationsgeschäft): progressive rate within 10 years, else tax-free.
const SPECIAL_INCOME_CATEGORIES = ['DIVIDEND', 'INTEREST'];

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

// Ehegattensplitting (§32a Abs. 5 EStG): for jointly assessed spouses the tax is
// twice the tax on half of the combined taxable income — captures the doubled
// Grundfreibetrag and the flatter progression for married couples.
function incomeTaxDE(baseAmount: number, taxYear: number, isJoint: boolean): number {
    if (isJoint) return 2 * progressiveTaxDE(Math.max(0, baseAmount) / 2, taxYear);
    return progressiveTaxDE(baseAmount, taxYear);
}

// Solidaritätszuschlag Freigrenze (§4 SolzG 1995), doubled for joint assessment.
function getSoliThreshold(taxYear: number, isJoint: boolean): number {
    const single = taxYear >= 2025 ? 19950
        : taxYear === 2024 ? 18130
        : taxYear === 2023 ? 17543
        : 16956;
    return isJoint ? single * 2 : single;
}

// Sparer-Pauschbetrag (§20 Abs. 9 EStG): tax-free allowance for capital income.
function getSparerPauschbetrag(taxYear: number, isJoint: boolean): number {
    if (taxYear >= 2023) return isJoint ? 2000 : 1000;
    return isJoint ? 1602 : 801;
}

// Beitragsbemessungsgrenzen (contribution ceilings) for the Vorsorgepauschale estimate.
function getRvCeiling(taxYear: number): number {
    // Rentenversicherung (general, unified from 2025).
    return taxYear >= 2025 ? 96600 : taxYear === 2024 ? 90600 : 87600;
}
function getKvCeiling(taxYear: number): number {
    // Kranken-/Pflegeversicherung.
    return taxYear >= 2025 ? 66150 : taxYear === 2024 ? 62100 : 59850;
}

// Vorsorgepauschale (§10 EStG): the employee share of statutory social contributions
// is deductible as Sonderausgaben. This is the single largest deduction for employees
// and was previously missing for the EMPLOYMENT path. Estimated from gross employment
// income, capped at the respective Beitragsbemessungsgrenzen.
//   • Rentenversicherung employee share ≈ 9.3% — fully deductible since 2023 (§10 Abs. 1 Nr. 2)
//   • Kranken-/Pflegeversicherung employee share ≈ 9.0% (Basisabsicherung) — §10 Abs. 1 Nr. 3
function calculateEmployeeVorsorge(employmentIncomeEUR: number, taxYear: number): number {
    if (employmentIncomeEUR <= 0) return 0;
    // Realistic split (employee share, 2024/2025):
    //   • Rentenversicherung — 9.3% (100% deductible since 2023, §10 Abs. 1 Nr. 2)
    //   • Krankenversicherung Basis — 7.3% allgemeiner Beitragssatz / 2 (Arbeitnehmeranteil),
    //     Zusatzbeitrag ~1.7% / 2 ≈ +0.85% — Basisversorgung deductible per §10 Abs. 1 Nr. 3a
    //   • Pflegeversicherung — 1.7% (Arbeitnehmeranteil 2024) deductible per §10 Abs. 1 Nr. 3
    const rv = Math.min(employmentIncomeEUR, getRvCeiling(taxYear)) * 0.093;
    const kv = Math.min(employmentIncomeEUR, getKvCeiling(taxYear)) * 0.073;
    const pv = Math.min(employmentIncomeEUR, getKvCeiling(taxYear)) * 0.017;
    return rv + kv + pv;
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

    // §33b Abs. 3 EStG — Behinderten-Pauschbetrag (amounts doubled by Behinderten-Pauschbetragsgesetz 2021).
    // Special flat 7,400 EUR for blind / permanently helpless (Merkzeichen H/Bl) — §33b Abs. 3 Satz 3.
    let disabilityDeduction = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        const gdb = profile.deductions.disabilityPercentage;
        if (profile.deDisabilityIsBlindOrHelpless) {
            disabilityDeduction = 7400;
        } else if (gdb >= 100) disabilityDeduction = 2840;
        else if (gdb >= 90)    disabilityDeduction = 2460;
        else if (gdb >= 80)    disabilityDeduction = 2120;
        else if (gdb >= 70)    disabilityDeduction = 1740;
        else if (gdb >= 60)    disabilityDeduction = 1440;
        else if (gdb >= 50)    disabilityDeduction = 1140;
        else if (gdb >= 40)    disabilityDeduction = 860;
        else if (gdb >= 30)    disabilityDeduction = 620;
        else if (gdb >= 20)    disabilityDeduction = 384;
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

    // §10 Abs. 1 Nr. 5 EStG — Kinderbetreuungskosten.
    // 2/3 of qualified childcare costs, capped at 4 800 EUR/child (Höchstbetrag 4 000 EUR
    // before 2025 tax law amendment, 4 800 EUR from 2025). Child must be under 14
    // (or disabled, any age). Costs include Kindergarten, Tagesmutter, after-school care.
    let childcareDeduction = 0;
    const childcareTotal = Math.max(0, profile.deChildcareCostsTotal || 0);
    if (childcareTotal > 0) {
        const eligibleForCare = profile.deductions.children.filter(c => {
            if (!c.birthDate) return false;
            const age = new Date(`${profile.taxYear}-12-31`).getFullYear() - new Date(c.birthDate).getFullYear();
            return age < 14 || c.isDisabled;
        }).length;
        if (eligibleForCare > 0) {
            const perChildCap = profile.taxYear >= 2025 ? 4800 : 4000;
            const twoThirds = childcareTotal * (2 / 3);
            childcareDeduction = Math.min(twoThirds, perChildCap * eligibleForCare);
        }
    }

    return {
        children: 0,
        disability: disabilityDeduction,
        mortgage: 0,
        education: educationDeduction,
        voluntary,
        donations,
        renovation: medicalDeduction, // reuse renovation slot for medical (no DE renovation deduction)
        childcare: childcareDeduction,
        total: voluntary + donations + disabilityDeduction + educationDeduction + medicalDeduction + childcareDeduction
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

    // Progressive income tax (with optional Ehegattensplitting for joint assessment)
    const isJointSE = profile.filingMode === 'JOINT_SPOUSE';
    const pitEUR = incomeTaxDE(taxBaseEUR, profile.taxYear, isJointSE);

    // Solidaritätszuschlag — year-indexed Freigrenze (§4 SolzG), doubled for joint.
    const soliThresholdSE = getSoliThreshold(profile.taxYear, isJointSE);
    const soliEUR = pitEUR > soliThresholdSE ? (pitEUR - soliThresholdSE) * 0.055 : 0;

    // Gewerbesteuer (only Gewerbetreibender): Steuermesszahl 3.5% × Hebesatz (typ. 400%)
    // Freibetrag 24,500 EUR (§11 Abs. 1 Nr. 1 GewStG).
    const GEWERBE_FREIBETRAG = 24500;
    const gewerbeBase = isFreiberufler ? 0 : Math.max(0, taxBaseEUR - GEWERBE_FREIBETRAG);
    const STEUERMESSZAHL = 0.035;
    const HEBESATZ = 4.0; // typical German Hebesatz ≈ 400%
    const gewerbeEUR = gewerbeBase * STEUERMESSZAHL * HEBESATZ;
    // §35 EStG — Gewerbesteuer credit raised to 4.0× Steuermesszahl since 2020.
    const gewerbeCredit = Math.min(gewerbeEUR, gewerbeBase * STEUERMESSZAHL * 4.0);

    // Statutory health insurance (GKV) for self-employed - optional but typical
    // 14.9% (GKV) + 3.4% (Pflegeversicherung) on income, capped at ~66,150 EUR/year
    const KV_RATE = 0.149 + 0.034; // 18.3%
    const KV_MAX_BASE = profile.taxYear >= 2025 ? 66150 : 62100;
    const kvBase = Math.min(taxBaseEUR, KV_MAX_BASE);
    const kvEUR = kvBase * KV_RATE;

    const estimatedTax = Math.max(0, pitEUR + soliEUR + gewerbeEUR - gewerbeCredit);
    const finalTaxDue = estimatedTax + kvEUR;

    breakdown.push({ section: 'income', label: l('Валовий дохід', 'Gross revenue'), amount: grossRevenueEUR, currency: 'EUR', note: currency !== 'EUR' ? l(`Перераховано з ${currency}`, `Converted from ${currency}`) : undefined });
    breakdown.push({ section: 'selfemployed', label: `${statusLabel}: ${l('витрати', 'expenses')} (${useStd ? l('25% оцінка', '25% estimate') : l('фактичні', 'actual')})`, amount: expenseEUR, base: grossRevenueEUR, rate: useStd ? STD_EXPENSE_PCT : undefined, currency: 'EUR' });
    breakdown.push({ section: 'selfemployed', label: `${statusLabel}: ${l('оподатковувана база', 'taxable base')}`, amount: taxBaseEUR, currency: 'EUR' });
    breakdown.push({ section: 'tax', label: l('Прибутковий податок (Einkommensteuer, прогресивний)', 'Income tax (Einkommensteuer, progressive)'), amount: pitEUR, base: taxBaseEUR, currency: 'EUR' });
    if (soliEUR > 0) breakdown.push({ section: 'tax', label: l('Надбавка солідарності (Solidaritätszuschlag, 5.5%)', 'Solidarity surcharge (Solidaritätszuschlag, 5.5%)'), amount: soliEUR, base: pitEUR, rate: 0.055, currency: 'EUR' });
    if (!isFreiberufler && gewerbeEUR > 0) {
        breakdown.push({ section: 'tax', label: l(`Промисловий податок (Gewerbesteuer, ставка муніципалітету ${(HEBESATZ * 100).toFixed(0)}%)`, `Trade tax (Gewerbesteuer, municipal rate ${(HEBESATZ * 100).toFixed(0)}%)`), amount: gewerbeEUR, base: gewerbeBase, rate: STEUERMESSZAHL * HEBESATZ, currency: 'EUR', note: l(`Неоподатковуваний мінімум ${GEWERBE_FREIBETRAG.toLocaleString()} EUR. Зарахування за §35 EStG (4,0×): ${gewerbeCredit.toFixed(2)} EUR`, `Tax-free allowance ${GEWERBE_FREIBETRAG.toLocaleString()} EUR. Credited under §35 EStG (4.0×): ${gewerbeCredit.toFixed(2)} EUR`) });
    }
    breakdown.push({ section: 'social', label: l('Медичне + страхування догляду (Kranken- + Pflegeversicherung, 18.3%)', 'Health + long-term care insurance (Kranken- + Pflegeversicherung, 18.3%)'), amount: kvEUR, base: kvBase, rate: KV_RATE, currency: 'EUR', note: l(`Максимальна база: ${KV_MAX_BASE.toLocaleString()} EUR/рік. Freiberufler зазвичай обирають державне (GKV) або приватне (PKV) страхування самостійно.`, `Contribution ceiling: ${KV_MAX_BASE.toLocaleString()} EUR/year. Freiberufler typically choose statutory (GKV) or private (PKV) insurance themselves.`) });
    breakdown.push({ section: 'summary', label: l('Загальне до сплати', 'Total payable'), amount: finalTaxDue, currency: 'EUR', note: l(`Прибутковий податок ${estimatedTax.toFixed(2)} EUR + медичне страхування ${kvEUR.toFixed(2)} EUR`, `Income tax ${estimatedTax.toFixed(2)} EUR + health insurance ${kvEUR.toFixed(2)} EUR`) });

    return {
        totalIncomeBGN: grossRevenueEUR,
        socialSecurityBGN: kvEUR,
        healthInsuranceBGN: kvEUR,
        totalTaxableIncomeBGN: taxBaseEUR,
        estimatedTaxBGN: pitEUR + soliEUR + gewerbeEUR - gewerbeCredit,
        taxPaidBGN: 0,
        remainingTaxBGN: pitEUR + soliEUR + gewerbeEUR - gewerbeCredit,
        overpayment: 0,
        currencyBreakdown: { [currency]: grossRevenueEUR },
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
    const isJoint = profile.filingMode === 'JOINT_SPOUSE';

    let totalIncomeEUR = 0;
    let taxPaidEUR = 0;
    let specialBaseEUR = 0;
    let regularIncomeEUR = 0;
    let employmentIncomeEUR = 0;
    let outOfScopeEUR = 0;
    let propertyGainEUR = 0;
    let propertyExemptEUR = 0;
    const currencyBreakdown: Record<string, number> = {};
    const breakdown: CalculationBreakdownItem[] = [];

    profile.incomes.forEach((income) => {
        const grossEUR = toEUR(income.grossAmount || 0, income.currency, income.period, income.monthsActive, yearFraction);
        const inScope = isIncomeInScope(income.sourceCountry, 'DE', isResident, income.workCountry);

        totalIncomeEUR += grossEUR;

        const curr = income.currency || 'EUR';
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + grossEUR;

        if (!inScope) {
            outOfScopeEUR += grossEUR;
            return; // Non-residents not taxed on non-DE-source income
        }

        taxPaidEUR += toEUR(income.taxWithheld || 0, income.currency, income.period, income.monthsActive, yearFraction);

        if (SPECIAL_INCOME_CATEGORIES.includes(income.category)) {
            specialBaseEUR += grossEUR;
        } else if (income.category === 'PROPERTY_SALE') {
            // §23 EStG — private Veräußerungsgeschäft.
            // Exemptions:
            //   (a) holding period ≥ 10 years (cumulative ownership), OR
            //   (b) "Nutzung zu eigenen Wohnzwecken" in the year of sale AND the two
            //       preceding calendar years — requires explicit confirmation
            //       (dePropertyOwnUseFullPeriod), not just propertySaleType label.
            const heldOver10y = (income.propertyHoldingYears ?? 0) >= 10;
            const ownUseExempt = income.propertySaleType === 'RESIDENTIAL_PRIMARY'
                && profile.dePropertyOwnUseFullPeriod === true;
            const exempt = heldOver10y || ownUseExempt;
            if (!exempt) {
                // Gain = sale price − (purchase price + Anschaffungsnebenkosten).
                // Note: this simplified model does not subtract AfA already claimed
                // on rented-out portions; users with prior rental income should
                // consult a Steuerberater for the precise base.
                const purchaseEUR = toEUR(income.propertyPurchasePrice || 0, income.currency);
                const acquisitionCostsEUR = Math.max(0, profile.dePropertyAcquisitionCosts || 0);
                const basisEUR = purchaseEUR + acquisitionCostsEUR;
                const gainEUR = Math.max(0, grossEUR - basisEUR);
                regularIncomeEUR += gainEUR;
                propertyGainEUR += gainEUR;
            } else {
                propertyExemptEUR += grossEUR;
            }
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

    // Treat self-insured contributions only as the dedicated input for non-employment
    // activities (FREELANCE/BUSINESS/RENT). If the taxpayer also has EMPLOYMENT income,
    // the Vorsorgepauschale on that wage is still applied — both deductions co-exist
    // because each represents contributions on a different income source.
    const hasSelfInsuredContribInput =
        (profile.socialInsurance?.contributionsPaidInDE ?? 0) > 0
        || profile.isSelfInsured === 'YES'
        || profile.incomes.some((i) => SELF_INSURED_CATEGORIES.includes(i.category) && isIncomeInScope(i.sourceCountry, 'DE', isResident));
    const hasSelfInsured = hasSelfInsuredContribInput;

    let socialSecurityEUR = 0;
    let healthInsuranceEUR = 0;
    if (hasSelfInsured) {
        // Bug fix: was reading the Poland field (contributionsPaidInPL); now reads the DE field.
        const paid = Math.max(0, profile.socialInsurance?.contributionsPaidInDE || 0);
        socialSecurityEUR = paid * 0.55;
        healthInsuranceEUR = paid * 0.45;

        breakdown.push({ section: 'social', label: l('Внески на соціальне страхування', 'Social contribution'), amount: socialSecurityEUR, base: paid, rate: 0.55, currency: 'EUR' });
        breakdown.push({ section: 'social', label: l('Внески на медичне страхування', 'Health contribution'), amount: healthInsuranceEUR, base: paid, rate: 0.45, currency: 'EUR' });
    }

    // Vorsorgepauschale (§10 EStG) — employee share of statutory social contributions
    // on the EMPLOYMENT income, independent of any separately-declared self-insured
    // contributions on freelance/business activities (those don't cover the wage).
    const employeeVorsorgeEUR = calculateEmployeeVorsorge(employmentIncomeEUR, profile.taxYear);
    if (employeeVorsorgeEUR > 0) {
        breakdown.push({
            section: 'social',
            label: l('Vorsorgepauschale — внески працівника (пенсія + медицина)', 'Vorsorgepauschale — employee social contributions (pension + health)'),
            amount: employeeVorsorgeEUR,
            base: employmentIncomeEUR,
            currency: 'EUR',
            note: l('§10 EStG. Оцінка внеску працівника (~9,3% пенсія + ~9,0% медицина/догляд) у межах внескових стель.',
                    '§10 EStG. Estimated employee share (~9.3% pension + ~9.0% health/care) up to the contribution ceilings.')
        });
    }

    // Werbungskosten (§9 EStG). The Arbeitnehmer-Pauschbetrag of 1,230 EUR is the floor;
    // it can be replaced by larger actual expenses (Pendlerpauschale + Home-Office).
    //   • Pendlerpauschale: 0.30 €/km for the first 20 km + 0.38 €/km from km 21 (2024/2025).
    //   • Home-Office-Pauschale: 6 €/day, capped at 1,260 EUR/year (210 days).
    const days = Math.max(0, profile.deCommuteWorkingDays || 0);
    const distance = Math.max(0, profile.deCommuteDistanceKm || 0);
    const pendlerRaw = days > 0 && distance > 0
        ? days * (Math.min(distance, 20) * 0.30 + Math.max(0, distance - 20) * 0.38)
        : 0;
    // §9 Abs. 1 Nr. 4 Satz 2 EStG — Entfernungspauschale capped at 4 500 EUR/year
    // unless the taxpayer used their own/company car (deCommuteOwnCar = true).
    const pendlerCap = profile.deCommuteOwnCar ? Number.POSITIVE_INFINITY : 4500;
    const pendlerEUR = Math.min(pendlerRaw, pendlerCap);
    const homeOfficeEUR = Math.min(Math.max(0, profile.deHomeOfficeDays || 0), 210) * 6;
    const werbungskostenActual = pendlerEUR + homeOfficeEUR;
    const employmentExpenseAllowance = employmentIncomeEUR > 0
        ? Math.max(1230, werbungskostenActual)
        : 0;
    if (employmentIncomeEUR > 0 && werbungskostenActual > 1230) {
        breakdown.push({
            section: 'deduction',
            label: l('Werbungskosten — Pendlerpauschale + Home-Office', 'Werbungskosten — commute + home-office'),
            amount: werbungskostenActual,
            base: employmentIncomeEUR,
            currency: 'EUR',
            note: l(`Pendler ${pendlerEUR.toFixed(0)} EUR + Home-Office ${homeOfficeEUR.toFixed(0)} EUR > Pauschbetrag 1 230 EUR.`,
                    `Commute ${pendlerEUR.toFixed(0)} EUR + home-office ${homeOfficeEUR.toFixed(0)} EUR > 1,230 EUR allowance.`)
        });
    }

    // Altersentlastungsbetrag (§24a EStG) — extra allowance for taxpayers ≥64 at the
    // start of the tax year. Applied to all income except pensions and Versorgungsbezüge.
    // Birth-year cohort-based percentage; cohort-frozen tables since 2005 reform.
    let altersentlastungEUR = 0;
    if (profile.taxpayerBirthDate) {
        const birthYear = new Date(profile.taxpayerBirthDate).getFullYear();
        const ageAtYearStart = profile.taxYear - birthYear - 1; // age on 1 Jan of taxYear
        if (ageAtYearStart >= 64) {
            // Cohort percentage frozen at the year the taxpayer turned 64.
            // Linear phase-out: ~40% in 2005 cohort → 13.6% in 2024 cohort (per §24a Tabelle).
            const cohortYear = birthYear + 64;
            const stepsFrom2005 = Math.max(0, cohortYear - 2005);
            const pct = Math.max(0.136, 0.40 - stepsFrom2005 * 0.0136);
            const cap = Math.max(646, 1900 - stepsFrom2005 * 64); // approximated cap schedule
            // Base: non-pension income (employment, freelance, business, rent, etc.)
            const altersBase = Math.max(0, regularIncomeEUR
                - profile.incomes
                    .filter(i => i.category === 'PENSION')
                    .reduce((s, i) => s + toEUR(i.grossAmount || 0, i.currency, i.period, i.monthsActive, yearFraction), 0));
            altersentlastungEUR = Math.min(cap, altersBase * pct);
            if (altersentlastungEUR > 0) {
                breakdown.push({
                    section: 'deduction',
                    label: l(`Altersentlastungsbetrag (§24a EStG, ${(pct * 100).toFixed(1)}%)`, `Old-age relief (§24a EStG, ${(pct * 100).toFixed(1)}%)`),
                    amount: altersentlastungEUR,
                    base: altersBase,
                    currency: 'EUR',
                    note: l('Додаткова знижка для платників ≥64 років (когорта фіксується).', 'Additional allowance for taxpayers ≥64 (cohort-frozen percentage).')
                });
            }
        }
    }

    // Entlastungsbetrag für Alleinerziehende (§24b EStG) — 4,260 EUR for the first
    // child + 240 EUR for each additional child. Requires household with no other adult.
    let alleinerziehendeEUR = 0;
    if (profile.deIsSinglePareWithChildInHousehold && !isJoint) {
        const extra = Math.max(0, profile.deAdditionalChildrenInHousehold || 0);
        alleinerziehendeEUR = 4260 + extra * 240;
        breakdown.push({
            section: 'deduction',
            label: l('Entlastungsbetrag für Alleinerziehende (§24b EStG)', 'Single-parent relief (§24b EStG)'),
            amount: alleinerziehendeEUR,
            currency: 'EUR',
            note: l(`4 260 EUR + 240 EUR × ${extra} додаткових дітей у домогосподарстві.`, `4,260 EUR + 240 EUR × ${extra} additional children in household.`)
        });
    }

    // Kirchensteuer paid in the previous year is a Sonderausgabe in the current year
    // (§10 Abs. 1 Nr. 4 EStG). Refunds of Kirchensteuer would offset this.
    const churchTaxSonderausgabeEUR = Math.max(0, profile.deChurchTaxPaidPriorYear || 0);
    if (churchTaxSonderausgabeEUR > 0) {
        breakdown.push({
            section: 'deduction',
            label: l('Kirchensteuer попереднього року (Sonderausgabe §10 Abs. 1 Nr. 4)', 'Prior-year church tax (Sonderausgabe §10 Abs. 1 Nr. 4)'),
            amount: churchTaxSonderausgabeEUR,
            currency: 'EUR',
            note: l('Сплачена у попередньому році Kirchensteuer вираховується у поточному.', 'Church tax paid in the previous year reduces this year\'s taxable income.')
        });
    }

    // Kinderfreibetrag §32 Abs. 6 EStG. The full per-child allowance (both parents,
    // incl. BEA) is 9,312 EUR (2024) / 9,600 EUR (2025); per parent = half.
    // Finanzamt performs a Günstigerprüfung: the allowance is only granted if the tax
    // saving exceeds the Kindergeld already received — otherwise Kindergeld is kept.
    const kinderfreibetragTotalPerChild = profile.taxYear >= 2025 ? 9600 : profile.taxYear === 2024 ? 9312 : 8952;
    const kindergeldPerChild = profile.taxYear >= 2023 ? 3000 : 2652; // EUR/year
    const perChildShare = isJoint ? kinderfreibetragTotalPerChild : kinderfreibetragTotalPerChild / 2;
    const kindergeldShare = isJoint ? kindergeldPerChild : kindergeldPerChild / 2;
    const eligibleChildren = profile.deductions.children.filter(c => {
        if (!c.birthDate) return false;
        const age = new Date(`${profile.taxYear}-12-31`).getFullYear() - new Date(c.birthDate).getFullYear();
        return age < 18 || c.isDisabled || c.isStudying;
    });
    const candidateKinderfreibetrag = eligibleChildren.length * perChildShare;

    // Günstigerprüfung: compare tax saving from the allowance against Kindergeld received.
    // Per EStG §2 ordering: Werbungskosten → Einkünfte → Sonderausgaben → außerg. Belastungen.
    // For the comparison we apply all elements except the Kinderfreibetrag itself.
    const baseExceptChild = Math.max(0, regularIncomeEUR
        - employmentExpenseAllowance            // §9 Werbungskosten
        - socialSecurityEUR - healthInsuranceEUR // self-insured contributions
        - employeeVorsorgeEUR                    // §10 Vorsorgepauschale
        - altersentlastungEUR                    // §24a
        - alleinerziehendeEUR                    // §24b
        - churchTaxSonderausgabeEUR);            // §10 Abs. 1 Nr. 4

    let kinderfreibetragEUR = 0;
    let kindergeldReceived = 0;
    if (candidateKinderfreibetrag > 0) {
        const taxWithout = incomeTaxDE(baseExceptChild, profile.taxYear, isJoint);
        const taxWith = incomeTaxDE(Math.max(0, baseExceptChild - candidateKinderfreibetrag), profile.taxYear, isJoint);
        const taxSaving = taxWithout - taxWith;
        kindergeldReceived = eligibleChildren.length * kindergeldShare;
        if (taxSaving > kindergeldReceived) {
            kinderfreibetragEUR = candidateKinderfreibetrag;
        }
    }

    const preDeductionTaxable = Math.max(0, baseExceptChild - kinderfreibetragEUR);
    const deductions = calculateDeductionsDE(profile, preDeductionTaxable);
    const appliedDeduction = Math.min(preDeductionTaxable, deductions.total);
    const taxableRegularEUR = Math.max(0, preDeductionTaxable - appliedDeduction);

    if (kinderfreibetragEUR > 0) {
        breakdown.push({
            section: 'deduction',
            label: l(`Kinderfreibetrag (${eligibleChildren.length} × ${perChildShare.toFixed(0)} EUR)`, `Kinderfreibetrag (${eligibleChildren.length} × ${perChildShare.toFixed(0)} EUR)`),
            amount: kinderfreibetragEUR,
            currency: 'EUR',
            note: l(`§32 Abs. 6 EStG. Freibetrag вигідніший за Kindergeld (${kindergeldReceived.toFixed(0)} EUR) — застосовано. Kindergeld буде донараховано у Steuerbescheid.`,
                    `§32 Abs. 6 EStG. Allowance more favourable than Kindergeld (${kindergeldReceived.toFixed(0)} EUR) — applied. Kindergeld is added back in the tax assessment.`)
        });
    } else if (candidateKinderfreibetrag > 0) {
        breakdown.push({
            section: 'deduction',
            label: l(`Kinderfreibetrag — Kindergeld вигідніший (${eligibleChildren.length} дит.)`, `Kinderfreibetrag — Kindergeld more favourable (${eligibleChildren.length} child(ren))`),
            amount: 0,
            currency: 'EUR',
            note: l(`§32 Abs. 6 EStG. Kindergeld (${kindergeldReceived.toFixed(0)} EUR) ≥ податкова економія — Freibetrag не застосовується.`,
                    `§32 Abs. 6 EStG. Kindergeld (${kindergeldReceived.toFixed(0)} EUR) ≥ tax saving — allowance not applied.`)
        });
    }
    if ((deductions.childcare ?? 0) > 0) {
        breakdown.push({
            section: 'deduction',
            label: l('Kinderbetreuungskosten (§10 Abs. 1 Nr. 5 EStG) — 2/3 від витрат', 'Childcare costs (§10 Abs. 1 Nr. 5 EStG) — 2/3 deductible'),
            amount: deductions.childcare ?? 0,
            currency: 'EUR',
            note: l(
                `2/3 фактичних витрат, ліміт ${profile.taxYear >= 2025 ? 4800 : 4000} EUR/дитину до 14 років.`,
                `Two-thirds of actual costs, capped at ${profile.taxYear >= 2025 ? 4800 : 4000} EUR/child under age 14.`
            )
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

    // Ehegattensplitting (§32a Abs. 5 EStG) for jointly assessed spouses: the combined
    // taxable income is split, taxed, and doubled — capturing the doubled Grundfreibetrag
    // and flatter progression. The taxpayer's share is prorated by income.
    let regularTaxEUR: number;
    if (isJoint) {
        const spouseTaxableEUR = Math.max(0, toEUR(profile.spouseAnnualIncome || 0, profile.spouseAnnualIncomeCurrency));
        const combinedBase = taxableRegularEUR + spouseTaxableEUR;
        const combinedTax = incomeTaxDE(combinedBase, profile.taxYear, true);
        regularTaxEUR = combinedBase > 0
            ? Math.max(0, combinedTax * (taxableRegularEUR / combinedBase))
            : 0;
        breakdown.push({
            section: 'tax',
            label: l('Прибутковий податок (Ehegattensplitting §32a Abs. 5)', 'Income tax (Ehegattensplitting §32a Abs. 5)'),
            amount: regularTaxEUR, base: taxableRegularEUR, currency: 'EUR',
            note: l(`Спільне декларування подружжя. Дохід дружини/чоловіка: ${spouseTaxableEUR.toFixed(0)} EUR. Показано частку платника.`,
                    `Joint spouse assessment. Spouse income: ${spouseTaxableEUR.toFixed(0)} EUR. Taxpayer's prorated share shown.`)
        });
    } else {
        regularTaxEUR = Math.max(0, progressiveTaxDE(taxableRegularEUR, profile.taxYear));
        breakdown.push({ section: 'tax', label: l('Прогресивний прибутковий податок', 'Progressive income tax'), amount: regularTaxEUR, base: taxableRegularEUR, currency: 'EUR' });
    }

    const soliThreshold = getSoliThreshold(profile.taxYear, isJoint);
    const solidaritySurchargeEUR = regularTaxEUR > soliThreshold ? (regularTaxEUR - soliThreshold) * 0.055 : 0;

    // Abgeltungssteuer (§32d EStG) after deducting the Sparer-Pauschbetrag (§20 Abs. 9).
    const sparerPauschbetrag = getSparerPauschbetrag(profile.taxYear, isJoint);
    const taxableInvestmentEUR = Math.max(0, specialBaseEUR - sparerPauschbetrag);
    const investmentTaxEUR = taxableInvestmentEUR * DE_TAX_CONFIG.investmentIncomeTaxRate;

    if (solidaritySurchargeEUR > 0) breakdown.push({ section: 'tax', label: l('Надбавка солідарності (5.5%)', 'Solidarity surcharge (5.5%)'), amount: solidaritySurchargeEUR, base: regularTaxEUR, rate: 0.055, currency: 'EUR' });
    if (specialBaseEUR > 0) breakdown.push({ section: 'deduction', label: l(`Sparer-Pauschbetrag (${sparerPauschbetrag} EUR)`, `Sparer-Pauschbetrag (${sparerPauschbetrag} EUR)`), amount: Math.min(specialBaseEUR, sparerPauschbetrag), base: specialBaseEUR, currency: 'EUR', note: l('§20 Abs. 9 EStG — неоподатковуваний мінімум для капітальних доходів.', '§20 Abs. 9 EStG — tax-free allowance for capital income.') });
    if (investmentTaxEUR > 0) breakdown.push({ section: 'tax', label: l('Abgeltungssteuer (25% + Soli)', 'Abgeltungssteuer (25% + Soli)'), amount: investmentTaxEUR, base: taxableInvestmentEUR, rate: DE_TAX_CONFIG.investmentIncomeTaxRate, currency: 'EUR' });
    if (propertyGainEUR > 0) breakdown.push({ section: 'income', label: l('Прибуток від продажу нерухомості (§23 EStG)', 'Real-estate sale gain (§23 EStG)'), amount: propertyGainEUR, currency: 'EUR', note: l('Оподатковується за прогресивною ставкою у складі загального доходу (продаж у межах 10 років).', 'Taxed at the progressive rate within the regular income (sale within the 10-year period).') });
    if (propertyExemptEUR > 0) breakdown.push({ section: 'income', label: l('Продаж нерухомості — звільнено (§23 EStG)', 'Real-estate sale — exempt (§23 EStG)'), amount: 0, base: propertyExemptEUR, currency: 'EUR', note: l('Понад 10 років володіння або власне житло — не оподатковується.', 'Held over 10 years or owner-occupied — not taxable.') });

    // Progressionsvorbehalt (§32b EStG): tax-free Lohnersatzleistungen raise the effective
    // rate on other income. Extra tax = tax(regular + Lohnersatzleistungen) − tax(regular).
    // Aggregates ALG I, Krankengeld, Elterngeld, Kurzarbeitergeld, Mutterschaftsgeld.
    const alg1EUR = Math.max(0, profile.governmentBenefits?.alg1Amount || 0);
    const krankengeldEUR = Math.max(0, profile.deKrankengeld || 0);
    const elterngeldEUR = Math.max(0, profile.deElterngeld || 0);
    const kurzarbeiterEUR = Math.max(0, profile.deKurzarbeitergeld || 0);
    const mutterschaftEUR = Math.max(0, profile.deMutterschaftsgeld || 0);
    const lohnersatzTotalEUR = alg1EUR + krankengeldEUR + elterngeldEUR + kurzarbeiterEUR + mutterschaftEUR;
    let progressionExtra = 0;
    if (lohnersatzTotalEUR > 0) {
        const taxOwn = incomeTaxDE(taxableRegularEUR, profile.taxYear, isJoint);
        const taxWithBenefits = incomeTaxDE(taxableRegularEUR + lohnersatzTotalEUR, profile.taxYear, isJoint);
        progressionExtra = Math.max(0, taxWithBenefits - taxOwn);
        const detail = [
            alg1EUR > 0 ? `ALG I ${alg1EUR.toFixed(0)}` : '',
            krankengeldEUR > 0 ? `Krankengeld ${krankengeldEUR.toFixed(0)}` : '',
            elterngeldEUR > 0 ? `Elterngeld ${elterngeldEUR.toFixed(0)}` : '',
            kurzarbeiterEUR > 0 ? `Kurzarbeit ${kurzarbeiterEUR.toFixed(0)}` : '',
            mutterschaftEUR > 0 ? `Mutterschaft ${mutterschaftEUR.toFixed(0)}` : '',
        ].filter(Boolean).join(', ');
        breakdown.push({
            section: 'tax',
            label: l('Progressionsvorbehalt — Lohnersatzleistungen (§32b EStG)', 'Progressionsvorbehalt — wage-replacement benefits (§32b EStG)'),
            amount: progressionExtra,
            base: lohnersatzTotalEUR,
            currency: 'EUR',
            note: l(
                `Сума ${lohnersatzTotalEUR.toFixed(0)} EUR (${detail}) не оподатковується, але підвищує ефективну ставку на інші доходи.`,
                `Total ${lohnersatzTotalEUR.toFixed(0)} EUR (${detail}) is tax-free but raises the effective rate on other income.`
            )
        });
    }

    // Kirchensteuer (church tax) — surcharge on Einkommensteuer for registered church members.
    // Base = ESt (incl. Abgeltungssteuer share on capital income); rate 8% in BY/BW, else 9%.
    const churchRate = profile.deChurchTaxRate ?? 0;
    const kirchensteuerEUR = churchRate > 0
        ? (regularTaxEUR + progressionExtra + investmentTaxEUR) * churchRate
        : 0;
    if (kirchensteuerEUR > 0) {
        breakdown.push({
            section: 'tax',
            label: l(`Kirchensteuer (${(churchRate * 100).toFixed(0)}%)`, `Church tax (${(churchRate * 100).toFixed(0)}%)`),
            amount: kirchensteuerEUR,
            base: regularTaxEUR + progressionExtra + investmentTaxEUR,
            rate: churchRate,
            currency: 'EUR',
            note: l('8% у Баварії та Баден-Вюртембергу, 9% в інших землях. Сплачується лише членами зареєстрованих релігійних громад.',
                    '8% in Bavaria & Baden-Württemberg, 9% elsewhere. Paid only by members of registered religious communities.')
        });
    }

    // §35a EStG — direct tax credits (Steuerermäßigung), not deductions from the base.
    //   Abs. 2: Haushaltsnahe Dienstleistungen — 20% of cost, cap 4 000 EUR/year.
    //   Abs. 3: Handwerkerleistungen (labour only) — 20% of cost, cap 1 200 EUR/year.
    // Cash payment + invoice required (§35a Abs. 5 Satz 3 EStG). Credit applies to
    // tarifliche Einkommensteuer (regular tax + Progressionsvorbehalt), NOT to Soli,
    // Abgeltungssteuer or Kirchensteuer.
    const householdServiceCosts = Math.max(0, profile.deHouseholdServiceCosts || 0);
    const craftsmanCosts = Math.max(0, profile.deCraftsmanLabourCosts || 0);
    const householdCredit = Math.min(householdServiceCosts * 0.20, 4000);
    const craftsmanCredit = Math.min(craftsmanCosts * 0.20, 1200);
    const para35aCredit = Math.min(householdCredit + craftsmanCredit, regularTaxEUR + progressionExtra);
    if (householdCredit > 0) {
        breakdown.push({
            section: 'tax',
            label: l('§35a Abs. 2 — Haushaltsnahe Dienstleistungen (кредит 20%)', '§35a Abs. 2 — Household services (20% credit)'),
            amount: -householdCredit, base: householdServiceCosts, rate: 0.20, currency: 'EUR',
            note: l('Прямий вирахунок з податку, ліміт 4 000 EUR/рік. Потрібна безготівкова оплата та рахунок.',
                    'Direct tax credit, capped at 4,000 EUR/year. Requires cashless payment and invoice.')
        });
    }
    if (craftsmanCredit > 0) {
        breakdown.push({
            section: 'tax',
            label: l('§35a Abs. 3 — Handwerkerleistungen (кредит 20% на роботу)', '§35a Abs. 3 — Tradesperson labour (20% credit)'),
            amount: -craftsmanCredit, base: craftsmanCosts, rate: 0.20, currency: 'EUR',
            note: l('Прямий вирахунок з податку лише за вартість праці, ліміт 1 200 EUR/рік.',
                    'Direct tax credit on labour cost only, capped at 1,200 EUR/year.')
        });
    }

    // §34c EStG — Anrechnung ausländischer Steuern (foreign tax credit).
    // CREDIT method: foreign tax already paid is credited against German tax, limited
    // to the share of German tax falling on the foreign-source income.
    // EXEMPTION method: handled implicitly by isIncomeInScope() (income excluded upstream).
    const reliefMethod = profile.foreignTaxRelief?.method ?? 'NONE';
    const foreignTaxPaidEUR = Math.max(0, toEUR(
        profile.foreignTaxRelief?.foreignTaxPaid || 0,
        profile.foreignTaxRelief?.currency
    ));
    let foreignTaxCreditEUR = 0;
    if (reliefMethod === 'CREDIT' && foreignTaxPaidEUR > 0 && taxableRegularEUR > 0) {
        // Höchstbetragsberechnung: limit = German tax × (foreign income / total income).
        // Approximation: use share of non-DE-sourced income within regular base.
        const foreignIncomeEUR = profile.incomes
            .filter(i => (i.sourceCountry || '').toUpperCase() !== 'DE'
                && !SPECIAL_INCOME_CATEGORIES.includes(i.category)
                && i.category !== 'PROPERTY_SALE')
            .reduce((s, i) => s + toEUR(i.grossAmount || 0, i.currency, i.period, i.monthsActive, yearFraction), 0);
        if (foreignIncomeEUR > 0 && regularIncomeEUR > 0) {
            const limit = regularTaxEUR * (foreignIncomeEUR / regularIncomeEUR);
            foreignTaxCreditEUR = Math.min(foreignTaxPaidEUR, limit);
            breakdown.push({
                section: 'tax',
                label: l('§34c EStG — зарахування іноземного податку (Anrechnung)', '§34c EStG — foreign tax credit (Anrechnung)'),
                amount: -foreignTaxCreditEUR,
                base: foreignTaxPaidEUR,
                currency: 'EUR',
                note: l(
                    `Сплачено за кордоном: ${foreignTaxPaidEUR.toFixed(2)} EUR; ліміт зарахування: ${limit.toFixed(2)} EUR (частка DE-податку на іноземний дохід).`,
                    `Foreign tax paid: ${foreignTaxPaidEUR.toFixed(2)} EUR; credit cap: ${limit.toFixed(2)} EUR (German tax share on foreign income).`
                )
            });
        }
    }

    const estimatedTaxEUR = Math.max(0,
        regularTaxEUR + solidaritySurchargeEUR + investmentTaxEUR + progressionExtra + kirchensteuerEUR
        - para35aCredit - foreignTaxCreditEUR);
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
