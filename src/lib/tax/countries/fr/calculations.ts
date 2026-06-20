import { assessCalculationConfidence } from '../../confidence';
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { FR_TAX_CONFIG } from './config';
import { getResidenceFraction, isTaxResident, isIncomeInScope } from '../shared/period-utils';
import { getCurrentLanguage } from '@/i18n/currentLanguage';
import { rateStore } from '../../services/rateStore';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

// PFU applies to financial instruments only. PROPERTY_SALE uses plus-values immobilières regime.
const PFU_CATEGORIES = ['DIVIDEND', 'INTEREST'];

// Prélèvements sociaux rate on rental income and property gains (Art. 1600-0 C CGI)
const PRELEVEMENTS_SOCIAUX_RATE = 0.172;

// Micro-foncier: 30% abatement if gross rent ≤ 15,000 EUR (Art. 32 CGI)
const MICRO_FONCIER_THRESHOLD = 15_000;
const MICRO_FONCIER_ABATEMENT = 0.30;

function toAnnual(amount: number, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    const multiplier = period === 'MONTH'
        ? Math.min(12, Math.max(1, monthsActive || 12))
        : yearFraction;
    return (amount || 0) * multiplier;
}

const EUR_RATE_DEFAULTS: Record<string, number> = {
    EUR: 1, PLN: 0.233, USD: 0.926, GBP: 1.173, CZK: 0.040,
    UAH: 0.0194,
    BGN: 0.511,
};

function toEUR(amount: number, currency?: string, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    const curr = currency || 'EUR';
    const configRate = (FR_TAX_CONFIG.exchangeRates as Record<string, number>)[curr]
        ?? EUR_RATE_DEFAULTS[curr]
        ?? 1;
    const rate = rateStore.getRate(curr, configRate);
    return toAnnual(amount, period, monthsActive, yearFraction) * rate;
}

// FR income tax brackets by tax year
type FrBracket = { from: number; to: number; rate: number };

function getFrBrackets(taxYear: number): FrBracket[] {
    if (taxYear >= 2024) return FR_TAX_CONFIG.progressiveBrackets;
    if (taxYear === 2023) return [
        { from: 0,      to: 11294,    rate: 0.00 },
        { from: 11294,  to: 28797,    rate: 0.11 },
        { from: 28797,  to: 82341,    rate: 0.30 },
        { from: 82341,  to: 177106,   rate: 0.41 },
        { from: 177106, to: Infinity, rate: 0.45 },
    ];
    return [
        { from: 0,      to: 10777,    rate: 0.00 },
        { from: 10777,  to: 27478,    rate: 0.11 },
        { from: 27478,  to: 78570,    rate: 0.30 },
        { from: 78570,  to: 168994,   rate: 0.41 },
        { from: 168994, to: Infinity, rate: 0.45 },
    ];
}

function getFrPfu(taxYear: number): number {
    // PFU 30% (12.8% IR + 17.2% PS) through 2024. Use config rate for 2025+.
    return taxYear >= 2025 ? FR_TAX_CONFIG.flatInvestmentTaxRate : 0.30;
}

function progressiveTaxFR(baseAmount: number, taxYear: number): number {
    const b = Math.max(0, baseAmount);
    let tax = 0;
    for (const bracket of getFrBrackets(taxYear)) {
        if (b <= bracket.from) continue;
        const upper = Number.isFinite(bracket.to) ? bracket.to : b;
        const slice = Math.min(b, upper) - bracket.from;
        if (slice > 0) tax += slice * bracket.rate;
    }
    return Math.max(0, tax);
}

function familyParts(profile: TaxProfile): number {
    const n = profile.deductions.children.length;
    const childParts = n <= 2 ? n * 0.5 : 1 + (n - 2);
    if (profile.filingMode === 'JOINT_SPOUSE')  return 2 + childParts;
    if (profile.filingMode === 'SINGLE_PARENT') return 1.5 + childParts;
    return 1 + childParts;
}

export function calculateDeductionsFR(profile: TaxProfile, taxableIncome: number) {
    const perCap = Math.max(4637, Math.min(Math.max(0, taxableIncome) * 0.10, 37094));
    const voluntary = Math.min(Math.max(0, profile.deductions.voluntaryContributions.pension || 0), perCap);

    let disability = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        if (profile.deductions.disabilityPercentage >= 80)
            disability = Math.max(taxableIncome * 0.2, 5400);
        else if (profile.deductions.disabilityPercentage >= 50)
            disability = Math.max(taxableIncome * 0.1, 2700);
    }

    return { children: 0, disability, mortgage: 0, education: 0, voluntary, donations: 0, renovation: 0, total: voluntary + disability };
}

export function calculateDonationsCreditFR(profile: TaxProfile, taxableIncome: number): number {
    const hardshipTotal = profile.deductions.donations.filter(d => d.isPublicBenefit).reduce((s, d) => s + Math.max(0, d.amount || 0), 0);
    const standardTotal = profile.deductions.donations.filter(d => !d.isPublicBenefit).reduce((s, d) => s + Math.max(0, d.amount || 0), 0);
    const total = hardshipTotal + standardTotal;
    if (total <= 0) return 0;

    const cap = Math.max(0, taxableIncome) * 0.20;
    let cappedH = hardshipTotal, cappedS = standardTotal;
    if (total > cap) { const r = cap / total; cappedH *= r; cappedS *= r; }

    return Math.min(cappedH, 2000) * 0.75 + Math.max(0, cappedH - 2000) * 0.66 + cappedS * 0.66;
}

// ── IR abatement on property gains (Art. 150 VC CGI) ────────────────────────
// 0% for ≤5 years; 6%/yr for years 6–21; 100% exempt after 22 years
function getPropertyIrAbatement(yearsHeld: number): number {
    if (yearsHeld >= 22) return 1;
    if (yearsHeld <= 5)  return 0;
    return Math.min(1, (yearsHeld - 5) * 0.06);
}

// ── PS abatement on property gains (Art. 150 VC CGI) ────────────────────────
// 1.65%/yr years 6–21; 1.6% year 22; 9%/yr years 23–30; 100% exempt after 30 years
function getPropertyPsAbatement(yearsHeld: number): number {
    if (yearsHeld >= 30) return 1;
    if (yearsHeld <= 5)  return 0;
    if (yearsHeld <= 21) return (yearsHeld - 5) * 0.0165;
    if (yearsHeld === 22) return 0.264 + 0.016; // 28%
    return 0.28 + (yearsHeld - 22) * 0.09;
}

// ── CEHR — Art. 223 sexies CGI ────────────────────────────────────────────────
// INDIVIDUAL: 3% on 250k–500k, 4% above 500k. JOINT_SPOUSE: 3% on 500k–1M, 4% above 1M.
function calculateCehr(totalTaxable: number, filingMode?: string): number {
    const [t1, t2] = filingMode === 'JOINT_SPOUSE' ? [500_000, 1_000_000] : [250_000, 500_000];
    if (totalTaxable <= t1) return 0;
    return totalTaxable > t2
        ? (t2 - t1) * 0.03 + (totalTaxable - t2) * 0.04
        : (totalTaxable - t1) * 0.03;
}

// ── Garde d'enfants crédit (Art. 200 quater B CGI) ───────────────────────────
// 50% of external childcare expenses, cap 3,500 EUR credit per child under 6
function calculateGardeEnfantsCredit(profile: TaxProfile): number {
    const expenses = profile.frChildCareExpenses || 0;
    if (expenses <= 0) return 0;

    const eligibleChildren = profile.deductions.children.filter(c => {
        if (!c.birthDate) return false;
        const age = profile.taxYear - new Date(c.birthDate).getFullYear();
        return age < 6;
    }).length;

    if (eligibleChildren === 0) return 0;
    return Math.min(expenses * 0.50, eligibleChildren * 3500);
}

// ── Emploi à domicile crédit (Art. 199 sexdecies CGI) ────────────────────────
// 50% of home-service expenses, expenses cap 12,000 EUR/year
function calculateEmploiDomicileCredit(profile: TaxProfile): number {
    const expenses = profile.frHomeServiceExpenses || 0;
    if (expenses <= 0) return 0;
    return Math.min(expenses, 12_000) * 0.50;
}

// ── Auto-entrepreneur / Micro-entrepreneur path ───────────────────────────────
const MICRO_SOCIAL: Record<string, number> = { COMMERCIAL: 0.123, SERVICES: 0.212, LIBERAL: 0.212 };
const MICRO_ABATEMENT: Record<string, number> = { COMMERCIAL: 0.71, SERVICES: 0.50, LIBERAL: 0.34 };
const MICRO_LIMIT: Record<string, number> = { COMMERCIAL: 188700, SERVICES: 77700, LIBERAL: 77700 };

function calculateMicroEntrepreneurFR(profile: TaxProfile): TaxCalculationResult {
    const confidence = assessCalculationConfidence(profile);
    const breakdown: CalculationBreakdownItem[] = [];
    const actType = profile.selfEmployedActivityType || 'SERVICES';
    const actLabels: Record<string, string> = { COMMERCIAL: 'Комерційна', SERVICES: 'Послуги', LIBERAL: 'Ліберальна професія' };
    const currency = profile.selfEmployedCurrency || 'EUR';

    const grossRevenueEUR = toEUR(profile.selfEmployedRevenue || 0, currency);
    const revenueLimit    = MICRO_LIMIT[actType];
    const overLimit       = grossRevenueEUR > revenueLimit;
    const overDoubleLimit = grossRevenueEUR > revenueLimit * 2;

    const abatement  = MICRO_ABATEMENT[actType];
    const taxBaseEUR = grossRevenueEUR * (1 - abatement);
    const parts      = Math.max(1, familyParts(profile));
    const pitEUR     = progressiveTaxFR(taxBaseEUR / parts, profile.taxYear) * parts;
    const socialEUR  = grossRevenueEUR * (MICRO_SOCIAL[actType] ?? 0.212);

    // New credits available even for micro-entrepreneurs
    const gardeCredit   = calculateGardeEnfantsCredit(profile);
    const emploiCredit  = calculateEmploiDomicileCredit(profile);
    const totalCredits  = gardeCredit + emploiCredit;
    const finalTaxDue   = Math.max(0, pitEUR + socialEUR - totalCredits);

    breakdown.push({ section: 'income', label: l('Валовий дохід (chiffre d\'affaires)', 'Gross revenue (CA)'), amount: grossRevenueEUR, currency: 'EUR', note: `${l('Ліміт', 'Limit')} (${actLabels[actType]}): ${revenueLimit.toLocaleString('fr-FR')} EUR/рік.` });

    if (overDoubleLimit) {
        breakdown.push({ section: 'summary', label: l('⛔ Критичне перевищення ліміту — мікростатус втрачено', '⛔ Revenue exceeds double limit — micro status lost'), amount: grossRevenueEUR - revenueLimit, currency: 'EUR', note: `Art. 50-0 CGI: дохід > ${(revenueLimit * 2).toLocaleString('fr-FR')} EUR → мікрорежим втрачається ЦЬОГО РОКУ. Перехід на régime réel обов'язковий.` });
    } else if (overLimit) {
        breakdown.push({ section: 'summary', label: l('⚠️ Перевищено ліміт мікропідприємця', '⚠️ Revenue limit exceeded'), amount: grossRevenueEUR - revenueLimit, currency: 'EUR', note: `Дохід > ${revenueLimit.toLocaleString('fr-FR')} EUR. Art. 50-0 CGI: якщо 2 роки поспіль — мікростатус втрачається з 1 січня наступного року.` });
    }

    breakdown.push({ section: 'selfemployed', label: l(`Мікро-абатман ${(abatement * 100).toFixed(0)}% (${actLabels[actType]})`, `Micro abatement ${(abatement * 100).toFixed(0)}%`), amount: grossRevenueEUR * abatement, base: grossRevenueEUR, rate: abatement, currency: 'EUR' });
    breakdown.push({ section: 'selfemployed', label: l('Оподатковувана база (після абатману)', 'Taxable base (after abatement)'), amount: taxBaseEUR, currency: 'EUR' });
    breakdown.push({ section: 'tax', label: l('Прибутковий податок (Impôt sur le revenu, прогресивний)', 'Income tax (Impôt sur le revenu, progressive)'), amount: pitEUR, base: taxBaseEUR, currency: 'EUR', note: `${l('Сімейний коефіцієнт (quotient familial)', 'Family quotient (quotient familial)')}: ${parts} ${l('частин', 'parts')}` });
    breakdown.push({ section: 'social', label: `Cotisations sociales URSSAF (${(MICRO_SOCIAL[actType] * 100).toFixed(1)}%)`, amount: socialEUR, base: grossRevenueEUR, rate: MICRO_SOCIAL[actType], currency: 'EUR', note: l('Пенсійні, медичні, материнські та ін. Сплачуються на валовий дохід.', 'Pension, health, maternity etc. Applied on gross revenue.') });
    if (gardeCredit > 0)  breakdown.push({ section: 'credit', label: l('Кред. garde d\'enfants (Art. 200 quater B)', 'Garde d\'enfants credit (Art. 200 quater B)'), amount: gardeCredit, currency: 'EUR' });
    if (emploiCredit > 0) breakdown.push({ section: 'credit', label: l('Кред. emploi à domicile (Art. 199 sexdecies)', 'Emploi à domicile crédit (Art. 199 sexdecies)'), amount: emploiCredit, currency: 'EUR' });
    breakdown.push({ section: 'summary', label: l('Загальне до сплати', 'Total tax due'), amount: finalTaxDue, currency: 'EUR', note: `IR ${pitEUR.toFixed(2)} EUR + соц. ${socialEUR.toFixed(2)} EUR${totalCredits > 0 ? ` − кредити ${totalCredits.toFixed(2)} EUR` : ''}` });

    return {
        totalIncomeBGN: grossRevenueEUR, socialSecurityBGN: socialEUR, healthInsuranceBGN: 0,
        totalTaxableIncomeBGN: taxBaseEUR, estimatedTaxBGN: pitEUR, taxPaidBGN: 0,
        remainingTaxBGN: finalTaxDue, overpayment: 0,
        currencyBreakdown: { [currency]: grossRevenueEUR },
        deductions: { children: 0, disability: 0, mortgage: 0, education: 0, voluntary: 0, donations: 0, renovation: 0, total: grossRevenueEUR * abatement },
        dividendTax: 0, rentTax: 0, interestTax: 0, propertySaleTax: 0, earlyFilingDiscount: 0,
        finalTaxDue, calculationConfidence: confidence, breakdown,
    };
}

export function calculateTaxFR(profile: TaxProfile): TaxCalculationResult {
    if (profile.selfEmployedStatus === 'MICRO_ENTREPRENEUR') {
        return calculateMicroEntrepreneurFR(profile);
    }

    const calculationConfidence = assessCalculationConfidence(profile);
    // Fix: use 'FR' explicitly — not profile.residencePeriods[0]?.country
    const yearFraction = getResidenceFraction(profile, 'FR');
    const isResident   = isTaxResident(profile, 'FR');

    let totalIncomeEUR      = 0;
    let taxPaidEUR          = 0;
    let pfuBaseEUR          = 0;   // DIVIDEND + INTEREST → PFU
    let regularIncomeEUR    = 0;   // progressive IR base
    let employmentIncomeEUR = 0;
    let rentGrossEUR        = 0;   // RENT tracked separately
    let propertySaleTaxEUR  = 0;   // plus-values immobilières
    let outOfScopeEUR       = 0;
    const warnings: string[] = [];
    const currencyBreakdown: Record<string, number> = {};
    const breakdown: CalculationBreakdownItem[] = [];

    profile.incomes.forEach((income) => {
        const grossEUR = toEUR(income.grossAmount || 0, income.currency, income.period, income.monthsActive, yearFraction);
        const inScope  = isIncomeInScope(income.sourceCountry, 'FR', isResident, income.workCountry);
        const curr     = income.currency || 'EUR';

        totalIncomeEUR += grossEUR;
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + grossEUR;

        if (!inScope) { outOfScopeEUR += grossEUR; return; }

        taxPaidEUR += toEUR(income.taxWithheld || 0, income.currency, income.period, income.monthsActive, yearFraction);

        if (income.category === 'PROPERTY_SALE') return; // handled in dedicated block below
        if (income.category === 'RENT') { rentGrossEUR += grossEUR; return; }
        if (PFU_CATEGORIES.includes(income.category)) { pfuBaseEUR += grossEUR; return; }

        regularIncomeEUR += grossEUR;
        if (income.category === 'EMPLOYMENT') employmentIncomeEUR += grossEUR;
    });

    if (!isResident && outOfScopeEUR > 0) {
        breakdown.push({ section: 'income', label: l('Статус нерезидента', 'Non-resident status'), amount: 0, currency: 'EUR',
            note: l(`Менше 183 днів у Франції — лише доходи з французьких джерел оподатковуються. Виключено: ${outOfScopeEUR.toFixed(2)} EUR.`,
                    `Less than 183 days in France — only France-source income is taxable. Excluded: ${outOfScopeEUR.toFixed(2)} EUR.`) });
    }

    // ── Plus-values immobilières (PROPERTY_SALE) ────────────────────────────
    // Art. 150 U CGI: 19% IR + 17.2% PS — distinct holding-period abatements.
    // NOT PFU: PFU covers only financial instruments (shares, bonds, crypto).
    profile.incomes.filter(i => i.category === 'PROPERTY_SALE' && isIncomeInScope(i.sourceCountry, 'FR', isResident, i.workCountry))
        .forEach((income) => {
            const saleEUR     = toEUR(income.grossAmount || 0, income.currency, income.period, income.monthsActive, yearFraction);
            const purchaseEUR = toEUR(income.propertyPurchasePrice || 0, income.currency);
            const netGain     = Math.max(0, saleEUR - purchaseEUR);
            taxPaidEUR += toEUR(income.taxWithheld || 0, income.currency, income.period, income.monthsActive, yearFraction);

            if (netGain <= 0) {
                breakdown.push({ section: 'tax', label: l('Plus-value immobilière: немає доходу', 'Plus-value immobilière: no gain'), amount: 0, currency: 'EUR', note: l('Ціна продажу ≤ ціна купівлі. Жодного податку.', 'Sale price ≤ purchase price. No tax due.') });
                return;
            }

            const yearsHeld   = income.propertyHoldingYears || 0;
            const irAbatement = getPropertyIrAbatement(yearsHeld);
            const psAbatement = getPropertyPsAbatement(yearsHeld);
            const irBase      = netGain * (1 - irAbatement);
            const psBase      = netGain * (1 - psAbatement);
            const irTax       = irBase * 0.19;
            const psTax       = psBase * PRELEVEMENTS_SOCIAUX_RATE;
            propertySaleTaxEUR += irTax + psTax;

            breakdown.push({ section: 'tax',
                label: l(`Plus-value immobilière (${yearsHeld} рок. утримання)`, `Property sale gain (${yearsHeld} yrs held)`),
                amount: irTax + psTax, base: netGain, currency: 'EUR',
                note: l(
                    `Абатман IR ${(irAbatement * 100).toFixed(0)}% → база ${irBase.toFixed(2)} EUR × 19% = ${irTax.toFixed(2)} EUR. Абатман PS ${(psAbatement * 100).toFixed(0)}% → база ${psBase.toFixed(2)} EUR × 17.2% = ${psTax.toFixed(2)} EUR. (Art. 150 U + 150 VC CGI)`,
                    `IR abatement ${(irAbatement * 100).toFixed(0)}% → base ${irBase.toFixed(2)} EUR × 19% = ${irTax.toFixed(2)} EUR. PS abatement ${(psAbatement * 100).toFixed(0)}% → base ${psBase.toFixed(2)} EUR × 17.2% = ${psTax.toFixed(2)} EUR. (Art. 150 U + 150 VC CGI)`)
            });
        });

    // ── RENT: micro-foncier abatement + prélèvements sociaux 17.2% ──────────
    // Art. 32 CGI: 30% abatement if gross rent ≤ 15,000 EUR (micro-foncier).
    // PS 17.2% applies on net rental income regardless of regime (Art. 1600-0 C CGI).
    let rentPsEUR = 0;
    if (rentGrossEUR > 0) {
        const isMicroFoncier = rentGrossEUR <= MICRO_FONCIER_THRESHOLD;
        const abatement      = isMicroFoncier ? MICRO_FONCIER_ABATEMENT : 0;
        const rentTaxable    = rentGrossEUR * (1 - abatement);
        regularIncomeEUR    += rentTaxable;
        rentPsEUR            = rentTaxable * PRELEVEMENTS_SOCIAUX_RATE;

        breakdown.push({ section: 'income',
            label: isMicroFoncier
                ? l('Дохід від оренди — micro-foncier (абатман 30%, Art. 32 CGI)', 'Rental income — micro-foncier (30% abatement, Art. 32 CGI)')
                : l('Дохід від оренди — régime réel (без абатману)', 'Rental income — régime réel (no abatement)'),
            amount: rentTaxable, base: rentGrossEUR, rate: abatement, currency: 'EUR',
            note: isMicroFoncier
                ? l(`Брутто ${rentGrossEUR.toFixed(2)} EUR ≤ 15 000 EUR → абатман 30%.`, `Gross ${rentGrossEUR.toFixed(2)} EUR ≤ 15,000 EUR → 30% abatement.`)
                : l(`Брутто ${rentGrossEUR.toFixed(2)} EUR > 15 000 EUR → régime réel (Form 2044 обов'язкова).`, `Gross ${rentGrossEUR.toFixed(2)} EUR > 15,000 EUR → régime réel (Form 2044 required).`)
        });

        breakdown.push({ section: 'social',
            label: l('Соціальні внески (prélèvements sociaux) на дохід від оренди (17.2%)', 'Social levies (prélèvements sociaux) on rental income (17.2%)'),
            amount: rentPsEUR, base: rentTaxable, rate: PRELEVEMENTS_SOCIAUX_RATE, currency: 'EUR',
            note: l('Загальний соц. внесок (CSG) 9.2% + Соц. борг (CRDS) 0.5% + Внесок солідарності 7.5%. Нараховується на чистий дохід від оренди. (Art. 1600-0 C CGI)',
                    'General social contribution (CSG) 9.2% + Social debt repayment (CRDS) 0.5% + Solidarity levy 7.5%. Levied on net rental income. (Art. 1600-0 C CGI)') });
    }

    // ── ARE (France Travail unemployment benefit) — fully taxable ────────────
    const areEUR = Math.max(0, profile.governmentBenefits?.areAmount || 0);
    if (areEUR > 0) {
        totalIncomeEUR   += areEUR;
        regularIncomeEUR += areEUR;
        breakdown.push({ section: 'income',
            label: l('ARE (допомога по безробіттю France Travail)', 'ARE — unemployment benefit (France Travail)'),
            amount: areEUR, currency: 'EUR',
            note: l('Повністю оподатковується як звичайний дохід. Soumis à l\'impôt sur le revenu.', 'Fully taxable as regular income. Soumis à l\'impôt sur le revenu.') });
    }

    breakdown.push({ section: 'income', label: l('Загальний брутто-дохід', 'Total gross income'), amount: totalIncomeEUR, currency: 'EUR', note: l('Конвертовано з усіх задекларованих валют.', 'Converted from all declared currencies.') });

    // ── Social contributions (TNS régime réel) ───────────────────────────────
    const tnsContribEUR = (profile.isSelfInsured === 'YES' && profile.socialInsurance?.contributionsPaidInFR) || 0;
    if (tnsContribEUR > 0) {
        regularIncomeEUR = Math.max(0, regularIncomeEUR - tnsContribEUR);
        breakdown.push({ section: 'social', label: l('Cotisations sociales TNS (відраховуються з доходу, Art. 154 bis CGI)', 'TNS social contributions (deductible, Art. 154 bis CGI)'), amount: tnsContribEUR, currency: 'EUR' });
    }

    // ── Salary expense abatement (10% forfait OR frais réels, Art. 83 CGI) ──
    let salaryAllowance: number;
    let fraisLabel: string;
    if (profile.frFraisReelsEnabled && (profile.frFraisReels ?? 0) > 0 && employmentIncomeEUR > 0) {
        salaryAllowance = profile.frFraisReels!;
        fraisLabel = l(`Frais réels déclarés (Art. 83 CGI) — ${salaryAllowance.toFixed(2)} EUR`, `Actual professional expenses (Art. 83 CGI) — ${salaryAllowance.toFixed(2)} EUR`);
        warnings.push(l('Frais réels: збережіть усі документи (чеки, км, квитки) — перевірка можлива протягом 3 років.', 'Frais réels: keep all receipts and documents for 3 years.'));
    } else {
        salaryAllowance = employmentIncomeEUR > 0
            ? Math.min(Math.max(employmentIncomeEUR * 0.1, 504), 14171)
            : 0;
        fraisLabel = l('Абатман 10% (frais forfaitaires, Art. 83 CGI)', 'Salary allowance 10% (forfait, Art. 83 CGI)');
    }
    const preDeductionTaxable = Math.max(0, regularIncomeEUR - salaryAllowance);
    const deductions          = calculateDeductionsFR(profile, preDeductionTaxable);
    const appliedDeduction    = Math.min(preDeductionTaxable, deductions.total);
    const taxableRegularEUR   = Math.max(0, preDeductionTaxable - appliedDeduction);

    breakdown.push({ section: 'deduction', label: fraisLabel + l(' + відрахування', ' + deductions'), amount: salaryAllowance + appliedDeduction, base: regularIncomeEUR, currency: 'EUR',
        note: l(`Абатман зарплати ${salaryAllowance.toFixed(2)} EUR + відрахування ${appliedDeduction.toFixed(2)} EUR.`,
                `Salary abatement ${salaryAllowance.toFixed(2)} EUR + deductions ${appliedDeduction.toFixed(2)} EUR.`) });

    // ── Quotient familial (Art. 197 CGI) ────────────────────────────────────
    const parts     = Math.max(1, familyParts(profile));
    const capHalf   = profile.taxYear >= 2024 ? 1759 : 1678;
    const baseParts = profile.filingMode === 'JOINT_SPOUSE' ? 2 : profile.filingMode === 'SINGLE_PARENT' ? 1.5 : 1;

    const taxNoChildren     = progressiveTaxFR(taxableRegularEUR / baseParts, profile.taxYear) * baseParts;
    const taxWithQFUncapped = progressiveTaxFR(taxableRegularEUR / parts, profile.taxYear) * parts;
    const extraHalfParts    = (parts - baseParts) * 2;
    const maxBenefit        = extraHalfParts * capHalf;
    const cappedBenefit     = Math.min(Math.max(0, taxNoChildren - taxWithQFUncapped), maxBenefit);
    const regularTaxEUR     = Math.max(0, taxNoChildren - cappedBenefit);

    breakdown.push({ section: 'tax',
        label: l(`Прогресивний податок (quotient familial ${parts.toFixed(1)} parts)`, `Progressive tax (quotient familial ${parts.toFixed(1)} parts)`),
        amount: regularTaxEUR, base: taxableRegularEUR / parts, currency: 'EUR',
        note: l(`Плафонування: макс. ${maxBenefit.toFixed(2)} EUR (${extraHalfParts.toFixed(1)} дем.-частин × ${capHalf} EUR). Застосовано: ${cappedBenefit.toFixed(2)} EUR.`,
                `Cap: max ${maxBenefit.toFixed(2)} EUR (${extraHalfParts.toFixed(1)} half-parts × ${capHalf} EUR). Applied: ${cappedBenefit.toFixed(2)} EUR.`) });

    // ── PFU on DIVIDEND + INTEREST ────────────────────────────────────────────
    const pfuRate        = getFrPfu(profile.taxYear);
    const investmentTax  = pfuBaseEUR * pfuRate;
    if (investmentTax > 0)
        breakdown.push({ section: 'tax', label: l('Єдиний фіксований податок (PFU) на дивіденди та відсотки', 'Single flat-rate withholding (PFU) on dividends & interest'), amount: investmentTax, base: pfuBaseEUR, rate: pfuRate, currency: 'EUR', note: l('12.8% податок на дохід + 17.2% соціальні внески. (Art. 200 A CGI)', '12.8% income tax + 17.2% social levies. (Art. 200 A CGI)') });

    // ── CEHR — Art. 223 sexies CGI ────────────────────────────────────────────
    const totalForCehr = taxableRegularEUR + pfuBaseEUR;
    const cehrEUR      = calculateCehr(totalForCehr, profile.filingMode);
    if (cehrEUR > 0)
        breakdown.push({ section: 'tax', label: l('Винятковий внесок на надвисокі доходи (CEHR)', 'Exceptional contribution on high incomes (CEHR)'), amount: cehrEUR, base: totalForCehr, currency: 'EUR',
            note: profile.filingMode === 'JOINT_SPOUSE'
                ? l('3% на 500k–1M EUR, 4% понад 1M EUR (Art. 223 sexies CGI)', '3% on EUR 500k–1M, 4% above EUR 1M (Art. 223 sexies CGI)')
                : l('3% на 250k–500k EUR, 4% понад 500k EUR (Art. 223 sexies CGI)', '3% on EUR 250k–500k, 4% above EUR 500k (Art. 223 sexies CGI)') });

    // ── Tax credits ───────────────────────────────────────────────────────────
    const donationsCredit   = calculateDonationsCreditFR(profile, taxableRegularEUR);
    const gardeCredit       = calculateGardeEnfantsCredit(profile);
    const emploiCredit      = calculateEmploiDomicileCredit(profile);
    const totalCredits      = donationsCredit + gardeCredit + emploiCredit;

    if (donationsCredit > 0) breakdown.push({ section: 'credit', label: l('Зменшення податку — пожертви (Art. 200 CGI)', 'Tax reduction — donations (Art. 200 CGI)'), amount: donationsCredit, currency: 'EUR', note: l('75% перші €2 000 (орг. допомоги) або 66% для інших. Ліміт: 20% доходу.', '75% on first €2,000 (hardship orgs) or 66% otherwise. Cap: 20% of taxable income.') });
    if (gardeCredit > 0)    breakdown.push({ section: 'credit', label: l('Кредит — догляд за дітьми (Art. 200 quater B CGI)', 'Tax credit — childcare (Art. 200 quater B CGI)'), amount: gardeCredit, currency: 'EUR', note: l('50% витрат на догляд за дітьми до 6 р. (ясла, нянька). Ліміт: 3 500 EUR/дитину.', '50% of childcare costs (crèche, child-minder) per child under 6. Cap: 3,500 EUR/child.') });
    if (emploiCredit > 0)   breakdown.push({ section: 'credit', label: l('Кредит — найм домашніх працівників (Art. 199 sexdecies CGI)', 'Tax credit — home employment (Art. 199 sexdecies CGI)'), amount: emploiCredit, currency: 'EUR', note: l('50% витрат на домашніх працівників (прибирання, догляд). Ліміт витрат: 12 000 EUR/рік.', '50% of home-service expenses (cleaning, care). Expense cap: 12,000 EUR/year.') });

    const estimatedTaxEUR = Math.max(0, regularTaxEUR + investmentTax + rentPsEUR + propertySaleTaxEUR + cehrEUR - totalCredits);
    const remainingTaxEUR = Math.max(0, estimatedTaxEUR - taxPaidEUR);
    const overpayment     = Math.max(0, taxPaidEUR - estimatedTaxEUR);

    breakdown.push({ section: 'payment', label: l('Податок вже сплачено / утримано', 'Tax already paid / withheld'), amount: taxPaidEUR, currency: 'EUR' });
    breakdown.push({ section: 'summary', label: l('Підсумковий податок до сплати', 'Final tax due'), amount: remainingTaxEUR, currency: 'EUR', note: overpayment > 0 ? l(`Переплата: ${overpayment.toFixed(2)} EUR`, `Overpayment: ${overpayment.toFixed(2)} EUR`) : undefined });

    return {
        totalIncomeBGN: totalIncomeEUR,
        socialSecurityBGN: rentPsEUR + (tnsContribEUR as number),
        healthInsuranceBGN: 0,
        totalTaxableIncomeBGN: taxableRegularEUR + pfuBaseEUR,
        estimatedTaxBGN: estimatedTaxEUR,
        taxPaidBGN: taxPaidEUR,
        remainingTaxBGN: remainingTaxEUR,
        overpayment,
        currencyBreakdown,
        deductions: { ...deductions, donations: donationsCredit, total: appliedDeduction },
        dividendTax: investmentTax,
        rentTax: rentPsEUR,
        interestTax: 0,
        propertySaleTax: propertySaleTaxEUR,
        earlyFilingDiscount: 0,
        finalTaxDue: remainingTaxEUR,
        calculationConfidence,
        breakdown
    };
}
