// Poland Tax Calculations
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { assessCalculationConfidence } from '../../confidence';
import { PL_TAX_CONFIG } from './config';
import { analyzeDTT } from '../../treaties';
import { getCurrentLanguage } from '@/i18n/currentLanguage';
import { getResidenceFraction, isTaxResident, isIncomeInScope } from '../shared/period-utils';
import { rateStore } from '../../services/rateStore';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

const EXCHANGE_RATES = PL_TAX_CONFIG.exchangeRates;

const SELF_INSURED_CATEGORIES = ['FREELANCE', 'BUSINESS', 'RENT', 'OTHER'];
const SPECIAL_TAX_CATEGORIES = ['DIVIDEND', 'INTEREST', 'PROPERTY_SALE'];
const YOUNG_RELIEF_LIMIT = 85528;

/** Approximate PLN rates used when the config entry is missing (prevents 1:1 fallback). */
const PLN_RATE_DEFAULTS: Record<string, number> = {
    PLN: 1, EUR: 4.30, USD: 3.98, GBP: 5.04, CZK: 0.17,
    UAH: 0.083,  // 1 UAH ≈ 0.083 PLN  (1 PLN ≈ 12 UAH, current NBU rate)
    BGN: 2.20,
};

function getRate(currency?: string): number {
    const curr = currency || 'PLN';
    const configRate = (EXCHANGE_RATES as Record<string, number>)[curr]
        ?? PLN_RATE_DEFAULTS[curr]   // safe fallback — UAH never defaults to 1
        ?? 1;
    return rateStore.getRate(curr, configRate);
}

function getAnnualAmount(amount: number, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    const multiplier = period === 'MONTH'
        ? Math.min(12, Math.max(1, monthsActive || 12))
        : yearFraction;
    return (amount || 0) * multiplier;
}

function toPLN(amount: number, currency?: string, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    return getAnnualAmount(amount, period, monthsActive, yearFraction) * getRate(currency);
}

function isUnder26OnTaxYearEnd(birthDate: string | undefined, taxYear: number): boolean {
    if (!birthDate) return false;
    const birth = new Date(birthDate);
    if (Number.isNaN(birth.getTime())) return false;

    const yearEnd = new Date(`${taxYear}-12-31`);
    let age = yearEnd.getFullYear() - birth.getFullYear();
    const monthDiff = yearEnd.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && yearEnd.getDate() < birth.getDate())) {
        age -= 1;
    }

    return age < 26;
}

/**
 * Progressive PIT (skala) with tax-reducing amount.
 * - up to 120,000 PLN: 12% - 3,600 PLN
 * - above 120,000 PLN: 10,800 PLN + 32% of excess
 */
function calculateProgressiveTax(baseAmount: number): number {
    const base = Math.max(0, baseAmount);
    if (base <= 120000) {
        return Math.max(0, base * 0.12 - 3600);
    }
    return 10800 + (base - 120000) * 0.32;
}

/**
 * Calculate tax for Poland
 * JDG (Jednoosobowa działalność gospodarcza) uses the same calculation engine,
 * but routes revenue through the income list as FREELANCE/BUSINESS.
 * The selfEmployedStatus === 'JDG' flag marks the person as an entrepreneur
 * which affects ZUS contributions and IKZE cap.
 * Income is entered via selfemployed_financials and injected as a synthetic FREELANCE entry.
 */
export function calculateTaxPL(profile: TaxProfile): TaxCalculationResult {
    // JDG: synthesise a FREELANCE income entry from self-employment fields
    if (profile.selfEmployedStatus === 'JDG' && (profile.selfEmployedRevenue || 0) > 0) {
        const currency = profile.selfEmployedCurrency || 'PLN';
        const syntheticProfile: typeof profile = {
            ...profile,
            plIsEntrepreneur: true,
            incomes: [
                ...profile.incomes,
                {
                    id: '__jdg_synthetic__',
                    category: 'FREELANCE',
                    sourceCountry: profile.residencePeriods[0]?.country || 'PL',
                    grossAmount: profile.selfEmployedRevenue || 0,
                    currency,
                    period: 'YEAR',
                    taxWithheld: 0,
                    hasProofOfTax: false,
                },
            ],
        };
        return calculateTaxPLImpl(syntheticProfile);
    }
    return calculateTaxPLImpl(profile);
}

function calculateTaxPLImpl(profile: TaxProfile): TaxCalculationResult {
    const calculationConfidence = assessCalculationConfidence(profile);
    const yearFraction = getResidenceFraction(profile, profile.residencePeriods[0]?.country || 'PL');
    const isResident = isTaxResident(profile, 'PL');
    let totalIncomePLN = 0;
    let regularIncomePLN = 0;
    let specialIncomeTaxBasePLN = 0;
    let taxPaidPLN = 0;
    let foreignIncomePLN = 0;
    let youthReliefEligibleIncomePLN = 0;
    let lumpSumCoreIncomePLN = 0;
    let outOfScopePLN = 0;

    let dividendIncomePLN = 0;
    let rentIncomePLN = 0;
    let interestIncomePLN = 0;
    let propertySaleIncomePLN = 0;
    let employmentIncomePLN = 0;

    const currencyBreakdown: Record<string, number> = {};
    const breakdown: CalculationBreakdownItem[] = [];

    profile.incomes.forEach((income) => {
        const annualAmount = getAnnualAmount(income.grossAmount || 0, income.period, income.monthsActive, yearFraction);
        const sourceCountry = (income.sourceCountry || '').toUpperCase();
        const currency = income.currency || 'PLN';
        const inScope = isIncomeInScope(income.sourceCountry, 'PL', isResident, income.workCountry);

        const grossPLN = annualAmount * getRate(currency);

        totalIncomePLN += grossPLN;
        currencyBreakdown[currency] = (currencyBreakdown[currency] || 0) + grossPLN;

        if (!inScope) {
            outOfScopePLN += grossPLN;
            return; // Non-residents not taxed on non-PL-source income
        }

        taxPaidPLN += toPLN(income.taxWithheld || 0, currency, income.period, income.monthsActive, yearFraction);

        if (sourceCountry && sourceCountry !== 'PL') {
            foreignIncomePLN += grossPLN;
        }

        const isLumpSumRent = income.category === 'RENT' && (profile.taxRegime || 'PROGRESSIVE') === 'LUMP_SUM';
        if (SPECIAL_TAX_CATEGORIES.includes(income.category) || isLumpSumRent) {
            specialIncomeTaxBasePLN += grossPLN;
            if (income.category === 'DIVIDEND') dividendIncomePLN += grossPLN;
            if (income.category === 'RENT') rentIncomePLN += grossPLN;
            if (income.category === 'INTEREST') interestIncomePLN += grossPLN;
            if (income.category === 'PROPERTY_SALE') propertySaleIncomePLN += grossPLN;
        } else {
            regularIncomePLN += grossPLN;
            if (['BUSINESS', 'FREELANCE', 'OTHER'].includes(income.category)) {
                lumpSumCoreIncomePLN += grossPLN;
            }
            if (income.category === 'EMPLOYMENT') {
                employmentIncomePLN += grossPLN;
            }
        }

        if (
            profile.under26Relief &&
            isUnder26OnTaxYearEnd(profile.taxpayerBirthDate, profile.taxYear) &&
            (income.category === 'EMPLOYMENT' || income.category === 'FREELANCE')
        ) {
            youthReliefEligibleIncomePLN += grossPLN;
        }
    });

    if (!isResident && outOfScopePLN > 0) {
        breakdown.push({
            section: 'income',
            label: l('Статус нерезидента', 'Non-resident status'),
            amount: 0,
            currency: 'PLN',
            note: l(
                `Менше 183 днів у Польщі - до бази оподаткування включаються лише доходи з польських джерел. Виключено доходи з іноземних джерел: ${outOfScopePLN.toFixed(2)} PLN.`,
                `Less than 183 days in Poland - only Poland-sourced income is included in the tax base. Excluded foreign-source income: ${outOfScopePLN.toFixed(2)} PLN.`
            )
        });
    }

    breakdown.push({
        section: 'income',
        label: l('Загальний брутто-дохід', 'Total gross income'),
        amount: totalIncomePLN,
        currency: 'PLN',
        note: l('Конвертовано з усіх задекларованих валют.', 'Converted from all declared currencies.')
    });

    // ZUS contribution block
    let socialSecurityPLN = 0;
    let healthInsurancePLN = 0;

    const hasSelfInsuredIncome =
        profile.isSelfInsured === 'YES' ||
        profile.incomes.some((i) => SELF_INSURED_CATEGORIES.includes(i.category) && isIncomeInScope(i.sourceCountry, 'PL', isResident));

    if (hasSelfInsuredIncome) {
        const paidContributions = Math.max(0, profile.socialInsurance?.contributionsPaidInPL || 0);
        // ~60% social security (pension+disability+sick; deductible for all regimes).
        // ~40% health (deductible only partially per Polish Deal 2022).
        socialSecurityPLN = paidContributions * 0.60;
        const rawHealthPLN = paidContributions * 0.40;

        // Health contribution deductibility by regime (Polish Deal 2022, Art. 26 UPDOF):
        // PROGRESSIVE: not deductible from income.
        // FLAT_RATE 19%: deductible from income up to 11,600 PLN/year (2024).
        // LUMP_SUM: 50% of paid health contribution deductible from income.
        const currentRegime = profile.taxRegime || 'PROGRESSIVE';
        if (currentRegime === 'FLAT_RATE') {
            healthInsurancePLN = Math.min(rawHealthPLN, 11600);
        } else if (currentRegime === 'LUMP_SUM') {
            healthInsurancePLN = rawHealthPLN * 0.50;
        } else {
            healthInsurancePLN = 0;
        }

        breakdown.push({
            section: 'social',
            label: l('ZUS - соціальний внесок (вираховується)', 'ZUS social contribution (deductible)'),
            amount: socialSecurityPLN,
            base: paidContributions,
            rate: 0.60,
            currency: 'PLN',
            note: l(
                'Прибл. 60% сплачених внесків (пенсійний + інвалідний + лікарняний).',
                'Approx. 60% of paid contributions (pension + disability + sick leave).'
            )
        });
        if (healthInsurancePLN > 0) {
            breakdown.push({
                section: 'social',
                label: l('ZUS - медичний внесок (частина, що вираховується)', 'ZUS health contribution (deductible portion)'),
                amount: healthInsurancePLN,
                base: rawHealthPLN,
                currency: 'PLN',
                note: currentRegime === 'FLAT_RATE'
                    ? l(
                        'Підприємці на фіксованій ставці: до 11 600 PLN/рік (Polish Deal 2022).',
                        'Flat-rate entrepreneurs: up to 11,600 PLN/year deductible (Polish Deal 2022).'
                    )
                    : l(
                        'Рyczałt: 50% медичного внеску вираховується.',
                        'Lump-sum: 50% of health contribution deductible.'
                    )
            });
        }
    }

    // Employee ZUS on EMPLOYMENT income — mandatory, withheld by employer.
    // Rates 2024: emerytalne 9.76% + rentowe 1.50% + chorobowe 2.45% = 13.71%
    // (deductible from PIT base under skala / FLAT_RATE / LUMP_SUM).
    // Annual cap on emerytalne+rentowe portion: 30× forecast avg wage
    // (≈234,720 PLN 2024, ≈260,190 PLN 2025); chorobowe uncapped.
    if (employmentIncomePLN > 0) {
        const ZUS_CAP: Record<number, number> = { 2024: 234720, 2025: 260190, 2026: 280000 };
        const cap = ZUS_CAP[profile.taxYear] ?? 234720;
        const cappedBase = Math.min(employmentIncomePLN, cap);
        const employeeZus = cappedBase * 0.1126 + employmentIncomePLN * 0.0245;
        socialSecurityPLN += employeeZus;
        breakdown.push({
            section: 'social',
            label: l('ZUS працівника (13.71%) — утримано роботодавцем', 'Employee ZUS (13.71%) — withheld by employer'),
            amount: employeeZus,
            base: employmentIncomePLN,
            rate: 0.1371,
            currency: 'PLN',
            note: l(
                'Емеритальний 9.76% + рентовий 1.5% (ліміт 30× середньої зарплати) + лікарняний 2.45% (без ліміту). Вираховується з бази PIT.',
                'Pension 9.76% + disability 1.5% (capped at 30× avg wage) + sick leave 2.45% (uncapped). Deductible from PIT base.'
            )
        });
    }

    // KUP for employment income (approximation)
    let kupAmount = 0;
    if (profile.employmentCostMode === 'ACTUAL') {
        kupAmount = Math.max(0, profile.employmentCostAmount || 0);
    } else if (profile.employmentCostMode === 'INCREASED') {
        kupAmount = 4500;
    } else {
        kupAmount = 3000;
    }

    // Relief for people under 26
    const youngReliefAmount =
        profile.under26Relief && isUnder26OnTaxYearEnd(profile.taxpayerBirthDate, profile.taxYear)
            ? Math.min(youthReliefEligibleIncomePLN, YOUNG_RELIEF_LIMIT)
            : 0;

    // Prepare regular taxable base; health contribution is 0 for progressive (already regime-filtered above).
    let regularTaxableIncome = Math.max(0, regularIncomePLN - socialSecurityPLN - healthInsurancePLN - kupAmount - youngReliefAmount);

    // Method for foreign income taxation
    const foreignReliefMethod = profile.foreignTaxRelief?.method || 'NONE';
    if (foreignReliefMethod === 'EXEMPTION') {
        regularTaxableIncome = Math.max(0, regularTaxableIncome - foreignIncomePLN);
    }

    // Deductions
    const deductions = calculateDeductionsPL(profile, regularTaxableIncome);
    // Child relief is modeled as a tax credit (ulga od podatku), not as income-base deduction.
    const childTaxCredit = Math.max(0, deductions.children || 0);
    const incomeBaseDeductions = Math.max(0, deductions.total - childTaxCredit);

    // Main PIT by regime
    const taxRegime = profile.taxRegime || 'PROGRESSIVE';
    let regularTaxPLN = 0;
    let estimatedTaxPLN = 0;

    let appliedDeduction = Math.min(incomeBaseDeductions, regularTaxableIncome);
    let totalTaxableIncomePLN = Math.max(0, regularTaxableIncome - appliedDeduction);

    breakdown.push({
        section: 'deduction',
        label: l(
            'Витрати на зайнятість / пільга для молоді / іноземні пільги / вирахування',
            'Employment costs / youth relief / foreign relief / deductions'
        ),
        amount: appliedDeduction,
        base: regularTaxableIncome,
        currency: 'PLN',
        note: taxRegime === 'LUMP_SUM'
            ? l('Рyczałt не використовує вирахування від бази доходу.', 'Ryczałt does not use income-base deductions.')
            : l('Застосовується до звичайного оподатковуваного доходу до PIT.', 'Applied against regular taxable income before PIT.')
    });

    if (taxRegime === 'FLAT_RATE') {
        regularTaxPLN = totalTaxableIncomePLN * PL_TAX_CONFIG.flatTaxRate;
        breakdown.push({ section: 'tax', label: l('PIT фіксована ставка 19%', 'Flat PIT'), amount: regularTaxPLN, base: totalTaxableIncomePLN, rate: PL_TAX_CONFIG.flatTaxRate, currency: 'PLN' });
    } else if (taxRegime === 'LUMP_SUM') {
        // Ryczałt is calculated on revenue base and does not use kwota wolna/deductions.
        const lumpRate = profile.lumpSumRate || 0.085;
        appliedDeduction = 0;
        totalTaxableIncomePLN = Math.max(0, lumpSumCoreIncomePLN + rentIncomePLN);
        regularTaxPLN = Math.max(0, lumpSumCoreIncomePLN) * lumpRate;
        breakdown.push({ section: 'tax', label: l('Рyczałt (єдиний податок)', 'Ryczałt tax'), amount: regularTaxPLN, base: lumpSumCoreIncomePLN, rate: lumpRate, currency: 'PLN', note: l('Розраховується від бази обороту.', 'Calculated on turnover base.') });
    } else {
        if (profile.filingMode === 'JOINT_SPOUSE') {
            const spouseIncomePLN =
                Math.max(0, profile.spouseAnnualIncome || 0) *
                getRate(profile.spouseAnnualIncomeCurrency || 'PLN');
            const splitBase = Math.max(0, totalTaxableIncomePLN + spouseIncomePLN) / 2;
            regularTaxPLN = calculateProgressiveTax(splitBase) * 2;
            breakdown.push({ section: 'tax', label: l('Прогресивний PIT - спільне подання', 'Joint filing progressive PIT'), amount: regularTaxPLN, base: splitBase, currency: 'PLN', note: l('Дохід поділяється на 2 для розрахунку.', 'Income split by 2 for calculation.') });
        } else if (profile.filingMode === 'SINGLE_PARENT') {
            const splitBase = Math.max(0, totalTaxableIncomePLN) / 2;
            regularTaxPLN = calculateProgressiveTax(splitBase) * 2;
            breakdown.push({ section: 'tax', label: l('Прогресивний PIT - одинокий батько/мати', 'Single parent progressive PIT'), amount: regularTaxPLN, base: splitBase, currency: 'PLN', note: l('Дохід поділяється на 2 для розрахунку.', 'Income split by 2 for calculation.') });
        } else {
            regularTaxPLN = calculateProgressiveTax(totalTaxableIncomePLN);
            breakdown.push({ section: 'tax', label: l('Прогресивний PIT', 'Progressive PIT'), amount: regularTaxPLN, base: totalTaxableIncomePLN, currency: 'PLN' });
        }
    }

    // Special income taxes
    const dividendTax = dividendIncomePLN * PL_TAX_CONFIG.flatTaxRate;
    const rentTax = profile.taxRegime === 'LUMP_SUM'
        ? (Math.min(rentIncomePLN, 100000) * 0.085) + (Math.max(0, rentIncomePLN - 100000) * 0.125)
        : 0;
    const interestTax = interestIncomePLN * PL_TAX_CONFIG.flatTaxRate;
    const propertySaleTax = propertySaleIncomePLN * PL_TAX_CONFIG.flatTaxRate;

    if (dividendTax > 0) breakdown.push({ section: 'tax', label: l('Податок на дивіденди', 'Dividend tax'), amount: dividendTax, base: dividendIncomePLN, rate: PL_TAX_CONFIG.flatTaxRate, currency: 'PLN' });
    if (rentTax > 0) breakdown.push({ section: 'tax', label: l('Податок на оренду', 'Rent tax'), amount: rentTax, base: rentIncomePLN, currency: 'PLN', note: l('Застосовано пороги рyczałt для оренди.', 'Ryczałt rent threshold applied where relevant.') });
    if (interestTax > 0) breakdown.push({ section: 'tax', label: l('Податок на відсотки', 'Interest tax'), amount: interestTax, base: interestIncomePLN, rate: PL_TAX_CONFIG.flatTaxRate, currency: 'PLN' });
    if (propertySaleTax > 0) breakdown.push({ section: 'tax', label: l('Податок на продаж нерухомості', 'Property sale tax'), amount: propertySaleTax, base: propertySaleIncomePLN, rate: PL_TAX_CONFIG.flatTaxRate, currency: 'PLN' });

    if (taxRegime === 'PROGRESSIVE') {
        regularTaxPLN = Math.max(0, regularTaxPLN - childTaxCredit);
    }

    // Solidarity surcharge (podatek solidarnościowy): 4% on total income exceeding 1,000,000 PLN.
    // Applies to progressive and flat-rate regimes; not applicable to lump-sum (ryczałt).
    const SOLIDARITY_THRESHOLD = 1_000_000;
    const solidarityTax =
        taxRegime !== 'LUMP_SUM' && totalIncomePLN > SOLIDARITY_THRESHOLD
            ? (totalIncomePLN - SOLIDARITY_THRESHOLD) * 0.04
            : 0;

    if (solidarityTax > 0) {
        breakdown.push({
            section: 'tax',
            label: l('Солідарний збір (podatek solidarnościowy)', 'Solidarity surcharge (podatek solidarnościowy)'),
            amount: solidarityTax,
            base: totalIncomePLN - SOLIDARITY_THRESHOLD,
            rate: 0.04,
            currency: 'PLN',
            note: l('4% від доходу, що перевищує 1 000 000 PLN.', '4% on income exceeding 1,000,000 PLN.')
        });
    }

    estimatedTaxPLN = regularTaxPLN + dividendTax + rentTax + interestTax + propertySaleTax + solidarityTax;

    // Foreign tax credit method applies to regular PIT component.
    if (foreignReliefMethod === 'CREDIT' && (profile.foreignTaxRelief?.foreignTaxPaid || 0) > 0) {
        const paidForeignTaxPLN =
            (profile.foreignTaxRelief?.foreignTaxPaid || 0) *
            getRate(profile.foreignTaxRelief?.currency || 'PLN');

        const proportionalLimit =
            totalIncomePLN > 0
                ? regularTaxPLN * Math.min(1, foreignIncomePLN / totalIncomePLN)
                : 0;

        const foreignTaxCreditPLN = Math.min(paidForeignTaxPLN, proportionalLimit, regularTaxPLN);
        estimatedTaxPLN = Math.max(0, estimatedTaxPLN - foreignTaxCreditPLN);

        breakdown.push({
            section: 'credit',
            label: l('Залік іноземного податку', 'Foreign tax credit'),
            amount: foreignTaxCreditPLN,
            base: paidForeignTaxPLN,
            currency: 'PLN',
            note: l('Обмежено пропорційною сумою PIT.', 'Limited by proportional PIT amount.')
        });
    }

    const earlyFilingDiscount = 0;
    const finalTaxAfterDiscount = Math.max(0, estimatedTaxPLN - earlyFilingDiscount);

    let remainingTaxPLN = finalTaxAfterDiscount - taxPaidPLN;
    const overpayment = remainingTaxPLN < 0 ? Math.abs(remainingTaxPLN) : 0;
    if (remainingTaxPLN < 0) remainingTaxPLN = 0;

    breakdown.push({ section: 'payment', label: l('Податок вже сплачено / утримано', 'Tax already paid / withheld'), amount: taxPaidPLN, currency: 'PLN' });
    breakdown.push({ section: 'summary', label: l('Підсумковий податок до сплати', 'Final tax due'), amount: remainingTaxPLN, currency: 'PLN', note: overpayment > 0 ? l(`Переплата: ${overpayment.toFixed(2)} PLN`, `Overpayment: ${overpayment.toFixed(2)} PLN`) : undefined });

    const dtt = analyzeDTT(profile, 'PL');

    return {
        totalIncomeBGN: totalIncomePLN,
        socialSecurityBGN: socialSecurityPLN,
        healthInsuranceBGN: healthInsurancePLN,
        totalTaxableIncomeBGN: totalTaxableIncomePLN + specialIncomeTaxBasePLN,
        estimatedTaxBGN: estimatedTaxPLN,
        taxPaidBGN: taxPaidPLN,
        remainingTaxBGN: remainingTaxPLN,
        overpayment,
        currencyBreakdown,
        deductions: {
            ...deductions,
            // Keep summary aligned with actual applied amount:
            // base deductions + child tax credit.
            total: appliedDeduction + (taxRegime === 'PROGRESSIVE' ? childTaxCredit : 0)
        },
        dividendTax,
        rentTax,
        interestTax,
        propertySaleTax,
        earlyFilingDiscount,
        finalTaxDue: remainingTaxPLN,
        calculationConfidence,
        breakdown,
        dtt
    };
}

/**
 * Calculate all Polish tax deductions
 */
export function calculateDeductionsPL(profile: TaxProfile, taxableIncome: number): {
    children: number;
    disability: number;
    mortgage: number;
    education: number;
    voluntary: number;
    donations: number;
    renovation: number;
    total: number;
} {
    // Children (ulga na dzieci): 1st=1112.04, 2nd=1112.04, 3rd=2000.04, 4th+=2700 each
    const CHILD_DEDUCTION_BASE = 1112.04;
    const CHILD_THIRD = 2000.04;
    const CHILD_FOURTH_PLUS = 2700.00;

    const eligibleChildren = profile.deductions.children.filter((child) => {
        const birthDate = child.birthDate;
        if (!birthDate) return false;

        const birth = new Date(birthDate);
        if (Number.isNaN(birth.getTime()) || birth > new Date()) {
            return false;
        }

        const taxYearEnd = new Date(`${profile.taxYear}-12-31`);
        const age = taxYearEnd.getFullYear() - birth.getFullYear();
        const monthDiff = taxYearEnd.getMonth() - birth.getMonth();
        const actualAge =
            monthDiff < 0 || (monthDiff === 0 && taxYearEnd.getDate() < birth.getDate()) ? age - 1 : age;

        if (actualAge < 18) return true;
        return !!child.isStudying || !!child.isDisabled;
    });

    const childrenCount = eligibleChildren.length;
    let childrenDeduction = 0;
    if (childrenCount >= 1) childrenDeduction += CHILD_DEDUCTION_BASE;
    if (childrenCount >= 2) childrenDeduction += CHILD_DEDUCTION_BASE;
    if (childrenCount >= 3) childrenDeduction += CHILD_THIRD;
    if (childrenCount >= 4) childrenDeduction += (childrenCount - 3) * CHILD_FOURTH_PLUS;

    // Income threshold for 1–2 children: deduction removed if household gross income > 112,000 PLN.
    // (Art. 27f §2a UPDOF - no limit for 3+ children.)
    if (childrenCount <= 2 && childrenCount > 0) {
        const rates = PL_TAX_CONFIG.exchangeRates as Record<string, number>;
        const grossAnnualPLN = profile.incomes.reduce((sum, inc) => {
            const m = inc.period === 'MONTH' ? Math.min(12, Math.max(1, inc.monthsActive || 12)) : 1;
            return sum + (inc.grossAmount || 0) * m * (rates[inc.currency || 'PLN'] || 1);
        }, 0);
        // For JOINT_SPOUSE filing the 112,000 PLN threshold applies to the household (both spouses combined).
        const spousePLN = profile.filingMode === 'JOINT_SPOUSE'
            ? (profile.spouseAnnualIncome || 0) * (rates[profile.spouseAnnualIncomeCurrency || 'PLN'] || 1)
            : 0;
        if (grossAnnualPLN + spousePLN > 112000) {
            childrenDeduction = 0;
        }
    }

    // Spouse
    const spouseEligibleClass = profile.taxClass === 'KLASA_III' || profile.taxClass === 'KLASA_IV';
    const spouseDeduction =
        profile.deductions.spouse.hasSpouse && spouseEligibleClass
            ? Math.min(profile.deductions.spouse.amount || 0, 1200)
            : 0;

    // Dependents
    const dependentsDeduction = profile.deductions.dependents.hasDependents
        ? profile.deductions.dependents.dependents.reduce(
              (sum, dep) => sum + Math.min(Math.max(0, dep.amount || 0), 1200),
              0
          )
        : 0;

    // Disability
    let disabilityDeduction = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        if (profile.deductions.disabilityPercentage >= 80) {
            disabilityDeduction = 2000;
        } else if (profile.deductions.disabilityPercentage >= 50) {
            disabilityDeduction = 1000;
        }
    }

    // Ulga rehabilitacyjna (Art. 26 §1 pt 6 UPDOF) — only for disabled persons or carers.
    // Cap 7,500 PLN/year applies to medicines/drugs; other rehab expenses have no cap.
    const medicalDeduction = profile.deductions.hasDisability && profile.deductions.medical.hasMedicalExpenses
        ? Math.min(Math.max(0, profile.deductions.medical.amount || 0), 7500)
        : 0;

    // Poland has no general education deduction (ulga edukacyjna was abolished in 2004).
    const educationDeduction = 0;

    // Internet
    const internetDeduction = profile.deductions.internet.hasInternetExpenses
        ? Math.min(Math.max(0, profile.deductions.internet.amount || 0), 760)
        : 0;

    // Donations (cap 6% of taxable income)
    const totalDonations = profile.deductions.donations.reduce((sum, don) => sum + (don.amount || 0), 0);
    const donationsDeduction = Math.min(totalDonations, taxableIncome * 0.06);

    // IKZE (Art. 26 §1 pkt 2b UPDOF) — deductible from income. Annual caps inflation-indexed.
    // IKE is NOT deductible (contributions are from after-tax money; benefit is tax-free withdrawal).
    // 2024: IKZE 9,388.80 PLN (employees) / 14,083.20 PLN (entrepreneurs, 1.5×).
    // 2025: IKZE 9,925.20 PLN / 14,887.80 PLN.
    // 2026: IKZE 10,407.60 PLN / 15,611.40 PLN.
    const isEntrepreneur = !!profile.plIsEntrepreneur
        || profile.taxRegime === 'FLAT_RATE'
        || profile.taxRegime === 'LUMP_SUM';
    const year = profile.taxYear || 2024;
    const ikzeEmployee = year >= 2026 ? 10407.60 : year === 2025 ? 9925.20 : 9388.80;
    const ikzeCap = isEntrepreneur ? ikzeEmployee * 1.5 : ikzeEmployee;
    const pensionDeduction = profile.deductions.pension.hasPensionContributions
        ? Math.min(profile.deductions.pension.ikze || 0, ikzeCap)
        : 0;

    // Ulga odsetkowa was abolished 01.01.2007; only transitional for mortgages from 2002–2006 (until 2027).
    // There is no general mortgage interest deduction for young families in current Polish law.
    const mortgageDeduction = 0;

    const renovationDeduction = 0;

    // Keep compatibility with current summary schema:
    // put Poland-specific extra deductions into voluntary bucket.
    const voluntaryBucket = pensionDeduction + spouseDeduction + dependentsDeduction + medicalDeduction + internetDeduction;

    const total =
        childrenDeduction +
        disabilityDeduction +
        mortgageDeduction +
        educationDeduction +
        voluntaryBucket +
        donationsDeduction +
        renovationDeduction;

    return {
        children: childrenDeduction,
        disability: disabilityDeduction,
        mortgage: mortgageDeduction,
        education: educationDeduction,
        voluntary: voluntaryBucket,
        donations: donationsDeduction,
        renovation: renovationDeduction,
        total
    };
}
