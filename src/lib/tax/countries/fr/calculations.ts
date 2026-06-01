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
    const configRate = (FR_TAX_CONFIG.exchangeRates as Record<string, number>)[curr]
        ?? EUR_RATE_DEFAULTS[curr]
        ?? 1;
    const rate = rateStore.getRate(curr, configRate);
    return toAnnual(amount, period, monthsActive, yearFraction) * rate;
}

// FR income tax brackets by tax year (income earned in that year, declared the following spring).
// Sources: Loi de finances 2023/2024/2025 - indexed annually for inflation.
type FrBracket = { from: number; to: number; rate: number };

function getFrBrackets(taxYear: number): FrBracket[] {
    if (taxYear >= 2024) return FR_TAX_CONFIG.progressiveBrackets; // LFI 2025: +1.8% vs 2023
    if (taxYear === 2023) return [                                   // LFI 2024: +4.8% vs 2022
        { from: 0,      to: 11294,   rate: 0.00 },
        { from: 11294,  to: 28797,   rate: 0.11 },
        { from: 28797,  to: 82341,   rate: 0.30 },
        { from: 82341,  to: 177106,  rate: 0.41 },
        { from: 177106, to: Infinity, rate: 0.45 },
    ];
    return [                                                         // LFI 2023 (2022 income): +5.4%
        { from: 0,      to: 10777,   rate: 0.00 },
        { from: 10777,  to: 27478,   rate: 0.11 },
        { from: 27478,  to: 78570,   rate: 0.30 },
        { from: 78570,  to: 168994,  rate: 0.41 },
        { from: 168994, to: Infinity, rate: 0.45 },
    ];
}

function getFrPfu(taxYear: number): number {
    // PFU (Prélèvement Forfaitaire Unique): 12.8% IR + 17.2% PS = 30% through 2024.
    // Use confirmed 30% for all supported years; update when 2025 LFI is finalised.
    return taxYear >= 2025 ? FR_TAX_CONFIG.flatInvestmentTaxRate : 0.30;
}

function progressiveTaxFR(baseAmount: number, taxYear: number): number {
    const b = Math.max(0, baseAmount);
    const brackets = getFrBrackets(taxYear);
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

function familyParts(profile: TaxProfile): number {
    const childrenCount = profile.deductions.children.length;
    const childParts = childrenCount <= 2 ? childrenCount * 0.5 : 1 + (childrenCount - 2);

    if (profile.filingMode === 'JOINT_SPOUSE') {
        return 2 + childParts;
    }

    if (profile.filingMode === 'SINGLE_PARENT') {
        return 1.5 + childParts;
    }

    return 1 + childParts;
}

export function calculateDeductionsFR(profile: TaxProfile, taxableIncome: number) {
    // Art. 163 quatervicies CGI — PER/PERIN: 10% of income, min 4,637 EUR, max 37,094 EUR (2024)
    const perCap = Math.max(4637, Math.min(Math.max(0, taxableIncome) * 0.10, 37094));
    const voluntary = Math.min(Math.max(0, profile.deductions.voluntaryContributions.pension || 0), perCap);

    // Art. 157 bis CGI — disability abatement
    let disabilityDeduction = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        if (profile.deductions.disabilityPercentage >= 80) {
            disabilityDeduction = Math.max(taxableIncome * 0.2, 5400);
        } else if (profile.deductions.disabilityPercentage >= 50) {
            disabilityDeduction = Math.max(taxableIncome * 0.1, 2700);
        }
    }

    return {
        children: 0,
        disability: disabilityDeduction,
        mortgage: 0,
        education: 0,
        voluntary,
        donations: 0, // donations handled as tax credit in calculateDonationsCreditFR
        renovation: 0,
        total: voluntary + disabilityDeduction
    };
}

// Art. 200 CGI — réduction d'impôt pour dons (tax credit, NOT income deduction).
// IsPublicBenefit = hardship organizations (Restos du Cœur, CCAS, DV shelters): 75% rate up to €2,000.
// Other public-interest orgs: 66% rate.
// Eligible donation amount capped at 20% of revenu net imposable.
export function calculateDonationsCreditFR(profile: TaxProfile, taxableIncome: number): number {
    const hardshipTotal = profile.deductions.donations
        .filter(d => d.isPublicBenefit)
        .reduce((s, d) => s + Math.max(0, d.amount || 0), 0);
    const standardTotal = profile.deductions.donations
        .filter(d => !d.isPublicBenefit)
        .reduce((s, d) => s + Math.max(0, d.amount || 0), 0);
    const total = hardshipTotal + standardTotal;
    if (total <= 0) return 0;

    const cap = Math.max(0, taxableIncome) * 0.20;
    let cappedHardship = hardshipTotal;
    let cappedStandard = standardTotal;
    if (total > cap) {
        const ratio = cap / total;
        cappedHardship = hardshipTotal * ratio;
        cappedStandard = standardTotal * ratio;
    }

    // 75% on first €2,000 of hardship donations, 66% on excess; 66% on all standard donations
    const hardshipCredit = Math.min(cappedHardship, 2000) * 0.75
                         + Math.max(0, cappedHardship - 2000) * 0.66;
    const standardCredit = cappedStandard * 0.66;

    return hardshipCredit + standardCredit;
}

// ── Auto-entrepreneur / Micro-entrepreneur path ───────────────────────────────

// Social contribution rates (cotisations sociales) applied on gross revenue
const MICRO_SOCIAL: Record<string, number> = {
    COMMERCIAL: 0.123,
    SERVICES:   0.212,
    LIBERAL:    0.212, // BNC (non-regulated); CIPAV-regulated: 0.231 - use 0.212 for simplicity
};

// Abatements (abattement forfaitaire) for computing PIT base
const MICRO_ABATEMENT: Record<string, number> = {
    COMMERCIAL: 0.71, // taxable = revenue × 29%
    SERVICES:   0.50,
    LIBERAL:    0.34,
};

// Revenue limits (Art. 151-0 CGI, 2024-2025)
const MICRO_LIMIT: Record<string, number> = {
    COMMERCIAL: 188700,
    SERVICES:   77700,
    LIBERAL:    77700,
};

function calculateMicroEntrepreneurFR(profile: TaxProfile): TaxCalculationResult {
    const confidence = assessCalculationConfidence(profile);
    const breakdown: CalculationBreakdownItem[] = [];
    const actType = profile.selfEmployedActivityType || 'SERVICES';
    const actLabels: Record<string, string> = { COMMERCIAL: 'Комерційна', SERVICES: 'Послуги', LIBERAL: 'Ліберальна профессія' };
    const currency = profile.selfEmployedCurrency || 'EUR';

    const grossRevenueEUR = toEUR(profile.selfEmployedRevenue || 0, currency);
    const revenueLimit = MICRO_LIMIT[actType];
    const overLimit = grossRevenueEUR > revenueLimit;
    // If revenue exceeds 2× the limit, micro status is lost in the CURRENT year (Art. 50-0 CGI).
    const overDoubleLimit = grossRevenueEUR > revenueLimit * 2;

    // Abatement (forfaitaire)
    const abatement = MICRO_ABATEMENT[actType];
    const taxBaseEUR = grossRevenueEUR * (1 - abatement);

    // Income tax: apply quotient familial (parts) - use progressive FR brackets on base/parts
    const parts = familyParts(profile);
    const taxPerPart = progressiveTaxFR(taxBaseEUR / parts, profile.taxYear);
    const pitEUR = taxPerPart * parts;

    // Social contributions (cotisations sociales) on gross revenue
    const socialRate = MICRO_SOCIAL[actType];
    const socialEUR = grossRevenueEUR * socialRate;

    const finalTaxDue = pitEUR + socialEUR;

    breakdown.push({
        section: 'income',
        label: 'Валовий дохід (chiffre d\'affaires)',
        amount: grossRevenueEUR,
        currency: 'EUR',
        note: `Ліміт мікропідприємця (${actLabels[actType]}): ${revenueLimit.toLocaleString('fr-FR')} EUR/рік.`
    });

    // Warning when limit is exceeded
    if (overDoubleLimit) {
        breakdown.push({
            section: 'summary',
            label: '⛔ Критичне перевищення ліміту — мікростатус втрачено',
            amount: grossRevenueEUR - revenueLimit,
            currency: 'EUR',
            note: `Дохід перевищує подвійний ліміт (${(revenueLimit * 2).toLocaleString('fr-FR')} EUR). ` +
                  'Відповідно до Art. 50-0 CGI, мікрорежим втрачається вже з ПОТОЧНОГО року. ' +
                  'Необхідно перейти на régime réel (реальні витрати). ' +
                  'Розрахунок нижче є наближеним — зверніться до бухгалтера або consommateur fiscal.'
        });
    } else if (overLimit) {
        breakdown.push({
            section: 'summary',
            label: '⚠️ Перевищено ліміт мікропідприємця',
            amount: grossRevenueEUR - revenueLimit,
            currency: 'EUR',
            note: `Дохід перевищує ліміт ${revenueLimit.toLocaleString('fr-FR')} EUR. ` +
                  'За Art. 50-0 CGI: якщо ліміт перевищено 2 роки поспіль — мікростатус втрачається з 1 січня наступного року. ' +
                  'Для поточного року розрахунок ще застосовується за мікрорежимом (якщо це перший рік перевищення). ' +
                  'Наступного року може знадобитися перехід на régime réel.'
        });
    }

    breakdown.push({ section: 'selfemployed', label: `Micro-entrepreneur: абатман ${(abatement * 100).toFixed(0)}% (${actLabels[actType]})`, amount: grossRevenueEUR * abatement, base: grossRevenueEUR, rate: abatement, currency: 'EUR' });
    breakdown.push({ section: 'selfemployed', label: 'Micro-entrepreneur: оподатковувана база', amount: taxBaseEUR, currency: 'EUR' });
    breakdown.push({ section: 'tax', label: 'Impôt sur le revenu (прогресивний)', amount: pitEUR, base: taxBaseEUR, currency: 'EUR', note: `Quotient familial: ${parts} частин` });
    breakdown.push({ section: 'social', label: `Cotisations sociales (${(socialRate * 100).toFixed(1)}%)`, amount: socialEUR, base: grossRevenueEUR, rate: socialRate, currency: 'EUR', note: 'Включає пенсійні, медичні, материнські та інші внески. Сплачуються на валовий дохід.' });
    breakdown.push({ section: 'summary', label: 'Загальне до сплати', amount: finalTaxDue, currency: 'EUR', note: `ПДФ ${pitEUR.toFixed(2)} EUR + соціальні ${socialEUR.toFixed(2)} EUR` });

    return {
        totalIncomeBGN: grossRevenueEUR,
        socialSecurityBGN: socialEUR,
        healthInsuranceBGN: 0,
        totalTaxableIncomeBGN: taxBaseEUR,
        estimatedTaxBGN: pitEUR,
        taxPaidBGN: 0,
        remainingTaxBGN: pitEUR,
        overpayment: 0,
        currencyBreakdown: { [currency]: profile.selfEmployedRevenue || 0 },
        deductions: { children: 0, disability: 0, mortgage: 0, education: 0, voluntary: 0, donations: 0, renovation: 0, total: grossRevenueEUR * abatement },
        dividendTax: 0, rentTax: 0, interestTax: 0, propertySaleTax: 0,
        earlyFilingDiscount: 0,
        finalTaxDue,
        calculationConfidence: confidence,
        breakdown,
    };
}

export function calculateTaxFR(profile: TaxProfile): TaxCalculationResult {
    if (profile.selfEmployedStatus === 'MICRO_ENTREPRENEUR') {
        return calculateMicroEntrepreneurFR(profile);
    }

    const calculationConfidence = assessCalculationConfidence(profile);
    const yearFraction = getResidenceFraction(profile, profile.residencePeriods[0]?.country || 'FR');
    const isResident = isTaxResident(profile, 'FR');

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
        const inScope = isIncomeInScope(income.sourceCountry, 'FR', isResident, income.workCountry);

        totalIncomeEUR += grossEUR;

        const curr = income.currency || 'EUR';
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + annualAmount;

        if (!inScope) {
            outOfScopeEUR += grossEUR;
            return; // Non-residents not taxed on non-FR-source income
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
            note: l(`Менше 183 днів у Франції - лише доходи з французьких джерел підлягають французькому податку. Виключено іноземні доходи: ${outOfScopeEUR.toFixed(2)} EUR.`,
                    `Less than 183 days in France - only France-sourced income is subject to French income tax. Excluded foreign-source income: ${outOfScopeEUR.toFixed(2)} EUR.`)
        });
    }

    // ARE (Aide au Retour à l'Emploi) from France Travail is fully taxable income
    const areEUR = Math.max(0, profile.governmentBenefits?.areAmount || 0);
    if (areEUR > 0) {
        totalIncomeEUR += areEUR;
        regularIncomeEUR += areEUR;
        breakdown.push({
            section: 'income',
            label: l('ARE (допомога по безробіттю France Travail)', 'ARE — unemployment benefit (France Travail)'),
            amount: areEUR,
            currency: 'EUR',
            note: l('Підлягає оподаткуванню як звичайний дохід (прибутковий податок). Soumis à l\'impôt sur le revenu.', 'Subject to income tax as regular income. Soumis à l\'impôt sur le revenu.')
        });
    }

    breakdown.push({ section: 'income', label: l('Загальний брутто-дохід', 'Total gross income'), amount: totalIncomeEUR, currency: 'EUR', note: l('Конвертовано з усіх задекларованих валют.', 'Converted from all declared currencies.') });

    const salaryExpenseAllowance = employmentIncomeEUR > 0
        ? Math.min(Math.max(employmentIncomeEUR * 0.1, 504), 14171)
        : 0;
    const preDeductionTaxable = Math.max(0, regularIncomeEUR - salaryExpenseAllowance);
    const deductions = calculateDeductionsFR(profile, preDeductionTaxable);
    const appliedDeduction = Math.min(preDeductionTaxable, deductions.total);
    const taxableRegularEUR = Math.max(0, preDeductionTaxable - appliedDeduction);
    const parts = Math.max(1, familyParts(profile));

    breakdown.push({ section: 'deduction', label: l('Витратна надбавка / відрахування / сімейний коефіцієнт', 'Salary expense allowance / deductions / family quotient'), amount: appliedDeduction, base: preDeductionTaxable, currency: 'EUR', note: l(`Сімейних частин: ${parts.toFixed(2)}.`, `Family parts: ${parts.toFixed(2)}.`) });

    const regularTaxEUR = progressiveTaxFR(taxableRegularEUR / parts, profile.taxYear) * parts;
    const investmentTaxEUR = specialBaseEUR * getFrPfu(profile.taxYear);
    const donationsCredit = calculateDonationsCreditFR(profile, taxableRegularEUR);

    breakdown.push({ section: 'tax', label: l('Прогресивний прибутковий податок', 'Progressive income tax'), amount: regularTaxEUR, base: taxableRegularEUR / parts, currency: 'EUR', note: l(`Розраховано з ${parts.toFixed(2)} сімейних частин.`, `Calculated using ${parts.toFixed(2)} family parts.`) });
    if (investmentTaxEUR > 0) breakdown.push({ section: 'tax', label: l('Податок на інвестиційний дохід (PFU)', 'Investment income tax (PFU)'), amount: investmentTaxEUR, base: specialBaseEUR, rate: FR_TAX_CONFIG.flatInvestmentTaxRate, currency: 'EUR' });
    if (donationsCredit > 0) breakdown.push({ section: 'credit', label: l('Réduction d\'impôt — пожертви (Art. 200 CGI)', 'Réduction d\'impôt — donations (Art. 200 CGI)'), amount: donationsCredit, currency: 'EUR', note: l('75% на перші €2 000 (орг. допомоги) або 66% для інших. Ліміт: 20% доходу.', '75% on first €2,000 (hardship orgs) or 66% for others. Cap: 20% of taxable income.') });

    const estimatedTaxEUR = Math.max(0, regularTaxEUR + investmentTaxEUR - donationsCredit);

    const remainingTaxEUR = Math.max(0, estimatedTaxEUR - taxPaidEUR);
    const overpayment = Math.max(0, taxPaidEUR - estimatedTaxEUR);

    breakdown.push({ section: 'payment', label: l('Податок вже сплачено / утримано', 'Tax already paid / withheld'), amount: taxPaidEUR, currency: 'EUR' });
    breakdown.push({ section: 'summary', label: l('Підсумковий податок до сплати', 'Final tax due'), amount: remainingTaxEUR, currency: 'EUR', note: overpayment > 0 ? l(`Переплата: ${overpayment.toFixed(2)} EUR`, `Overpayment: ${overpayment.toFixed(2)} EUR`) : undefined });

    return {
        totalIncomeBGN: totalIncomeEUR,
        socialSecurityBGN: 0,
        healthInsuranceBGN: 0,
        totalTaxableIncomeBGN: taxableRegularEUR + specialBaseEUR,
        estimatedTaxBGN: estimatedTaxEUR,
        taxPaidBGN: taxPaidEUR,
        remainingTaxBGN: remainingTaxEUR,
        overpayment,
        currencyBreakdown,
        deductions: {
            ...deductions,
            donations: donationsCredit,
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
