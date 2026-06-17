import { CalculationBreakdownItem, TaxProfile } from './types';
import { CalculationConfidence, assessCalculationConfidence } from './confidence';
import { analyzeDTT, DttResult } from './treaties';
import { getResidenceFraction, isTaxResident, isIncomeInScope } from './countries/shared/period-utils';
import { getCurrentLanguage } from '@/i18n/currentLanguage';
import { rateStore } from './services/rateStore';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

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
        childcare?: number; // §10 Abs. 1 Nr. 5 EStG — DE-specific childcare deduction
        total: number;
    };
    // Special income tax calculations
    dividendTax: number; // 5% on dividends
    rentTax: number; // 10% on rent after 10% deduction
    interestTax: number; // Tax on interest income
    propertySaleTax: number; // Tax on property sale
    inheritanceTax?: number; // ПДФО + ВЗ on inheritance/gifts (UA only, ст. 174 ПКУ)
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

// Bulgarian Tax Constants (2024+)
const TAX_RATE = 0.10; // 10% flat PIT (Art. 48 ЗДДФЛ)

// Social security rates for SELF-INSURED persons (самоосигуряващи се лица).
// Self-insured pay BOTH employer and employee shares (КСО + ЗЗО, 2024):
//   ДОО + ДЗПО (pension): 14.8% + 5% = 19.8% (born after 1959)
//                          19.8% + 0% = 19.8% (born before 1960, no ДЗПО)
//   НЗОК (health):         8% (full rate, Art. 40 ЗЗО)
const SOCIAL_SECURITY_RATE  = 0.198; // ДОО + ДЗПО = 19.8%
const HEALTH_INSURANCE_RATE = 0.08;  // НЗОК = 8%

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
        // Q1 (Jan–Mar): min 933, max 3,750 - Q2–Q4 (Apr–Dec): min 1,077, max 4,130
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
 * Art. 38 §1 ЗДДФЛ: ставка 5% діє для всіх років включно 2024.
 * Підвищення до 7% на 2025 р. обговорювалося, але станом на середину 2025 р. не прийнято.
 * Source: ЗДДФЛ чл. 38, ал. 1 (действаща редакция).
 */
function getBgDividendTaxRate(_taxYear: number): number {
    return 0.05; // 5% — для всіх років (чл. 38, ал. 1 ЗДДФЛ)
}

// Categories where user enters NET income (employer pays taxes)
const EMPLOYER_PAID_CATEGORIES = ['EMPLOYMENT', 'PENSION'];

// Net-to-Gross multipliers for EMPLOYED income (employee-side contributions, КСО чл.6 + ЗЗО чл.40).
//   ДОО employee: 7.58% (born after 1959)
//   ДЗПО employee: 2.20% (born after 1959, КСО чл. 157)
//   НЗОК employee: 3.20%
//   Total employee: 12.98%
// Source: КСО 2024, ЗЗО 2024.
const EMPLOYEE_SS_RATE        = 0.1298; // Employee-side social contributions (2024)
const NET_TO_GROSS_BOTH   = 1 / (1 - EMPLOYEE_SS_RATE - TAX_RATE); // ≈ 1.298 (PIT + employee SS)
const NET_TO_GROSS_PIT    = 1 / (1 - TAX_RATE);                     // ≈ 1.111 (PIT only)
const NET_TO_GROSS_ESV    = 1 / (1 - EMPLOYEE_SS_RATE);             // ≈ 1.149 (SS only)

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
            label: l('Статус нерезидента', 'Non-resident status'),
            amount: 0,
            currency: 'BGN',
            note: l('Менше 183 днів у Болгарії - лише доходи з джерел у Болгарії підлягають болгарському податку. Іноземні доходи виключено з бази оподаткування.', 'Less than 183 days in Bulgaria - only Bulgaria-sourced income is subject to Bulgarian tax. Foreign-source income is excluded from the Bulgarian tax base.')
        });
    }

    // Aggregate all incomes with NET→GROSS conversion for employer-paid categories
    profile.incomes.forEach(income => {
        const rate = rateStore.getRate(income.currency || 'BGN', EXCHANGE_RATES[income.currency || 'BGN'] || 1.0);
        const isEmployerPaid = EMPLOYER_PAID_CATEGORIES.includes(income.category);
        const inScope = isIncomeInScope(income.sourceCountry, TAX_COUNTRY, isResident, income.workCountry);

        // Convert monthly amounts to annual using selected active months (default 12)
        const periodMultiplier = getPeriodMultiplier(income.period, income.monthsActive, yearFraction);
        const annualAmount = (income.grossAmount || 0) * periodMultiplier;

        // Determine which employer taxes were withheld
        const pitPaid = isEmployerPaid && (income.pitPaid === true);
        const esvPaid = isEmployerPaid && (income.esvPaid === true);

        let grossBGN: number;
        if (isEmployerPaid) {
            const netBGN = annualAmount * rate;
            if (pitPaid && esvPaid) {
                grossBGN = netBGN * NET_TO_GROSS_BOTH;
            } else if (pitPaid) {
                grossBGN = netBGN * NET_TO_GROSS_PIT;
            } else if (esvPaid) {
                grossBGN = netBGN * NET_TO_GROSS_ESV;
            } else {
                grossBGN = netBGN; // entered as GROSS
            }
            if (inScope) {
                if (pitPaid) {
                    // Credit PIT: use manually entered amount if available, else estimate
                    const manualWithheld = (income.taxWithheld ?? 0) > 0
                        ? income.taxWithheld * getPeriodMultiplier(income.period, income.monthsActive, yearFraction) * rate
                        : grossBGN * TAX_RATE;
                    employerPaidTaxBGN += manualWithheld;
                }
                // ЄСВ credit is handled implicitly via social contributions section
            }
        } else {
            // Non-employment: user entered GROSS income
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

    breakdown.push({
        section: 'income',
        label: l('Загальний брутто-дохід', 'Total gross income'),
        amount: totalIncomeBGN,
        currency: 'BGN',
        note: isResident
            ? l('Конвертовано з усіх введених валют за курсами країни.', 'Converted from all entered currencies using country exchange rates.')
            : l(`Податковий резидент: НІ. Оподатковується в Болгарії: ${taxableBGN.toLocaleString('uk-UA', { maximumFractionDigits: 2 })} BGN (джерело BG). Виключено іноземні доходи: ${outOfScopeBGN.toLocaleString('uk-UA', { maximumFractionDigits: 2 })} BGN.`,
               `Tax resident: NO. Taxable in Bulgaria: ${taxableBGN.toLocaleString('en-US', { maximumFractionDigits: 2 })} BGN (BG-source). Excluded foreign-source income: ${outOfScopeBGN.toLocaleString('en-US', { maximumFractionDigits: 2 })} BGN.`)
    });

    // Add employer-paid tax to total tax paid
    taxPaidBGN += employerPaidTaxBGN;

    if (employerPaidTaxBGN > 0) {
        breakdown.push({
            section: 'payment',
            label: l('Утриманий роботодавцем податок', 'Employer-paid tax withheld'),
            amount: employerPaidTaxBGN,
            rate: TAX_RATE,
            currency: 'BGN',
            note: l('Розраховано з нетто-категорій доходу та зараховано як вже сплачений.', 'Calculated from net income categories and included as already paid.')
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
                const rate = rateStore.getRate(i.currency || 'BGN', EXCHANGE_RATES[i.currency || 'BGN'] || 1.0);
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
            label: l('Внески на соціальне страхування', 'Social security contribution'),
            base: annualInsurableIncome,
            rate: SOCIAL_SECURITY_RATE,
            amount: socialSecurityBGN,
            currency: 'BGN',
            note: l('ДОО + ДЗПО: 19.8% від осигурителния доход (самоосигуряващ се). Мін/макс прагів: ' + MIN_MONTHLY_INCOME + '–' + MAX_MONTHLY_INCOME + ' BGN/міс.',
                    'ДОО + ДЗПО: 19.8% of insurable income (self-insured). Threshold: ' + MIN_MONTHLY_INCOME + '–' + MAX_MONTHLY_INCOME + ' BGN/month.')
        });
        breakdown.push({
            section: 'social',
            label: l('Внески на медичне страхування', 'Health insurance contribution'),
            base: annualInsurableIncome,
            rate: HEALTH_INSURANCE_RATE,
            amount: healthInsuranceBGN,
            currency: 'BGN',
            note: l('Розраховано на тій самій страховій базі, що й соціальне страхування.', 'Calculated on the same insurable base as social security.')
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
        const rate = rateStore.getRate(income.currency || 'BGN', EXCHANGE_RATES[income.currency || 'BGN'] || 1.0);
        const periodMultiplier = getPeriodMultiplier(income.period, income.monthsActive, yearFraction);
        const incomeBGN = (income.grossAmount || 0) * periodMultiplier * rate;

        // Non-residents only taxed on BG-source income
        if (!isIncomeInScope(income.sourceCountry, TAX_COUNTRY, isResident, income.workCountry)) return;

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
                const rate = rateStore.getRate(income.currency || 'BGN', EXCHANGE_RATES[income.currency || 'BGN'] || 1.0);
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

    // Interest: Art. 38а ЗДДФЛ - 8% final tax, no exempt threshold.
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
        label: l('Діти / інвалідність / іпотека / освіта / добровільні / пожертви / ремонт', 'Children / disability / mortgage / education / voluntary / donations / renovation'),
        base: regularTaxableIncome,
        amount: appliedDeduction,
        currency: 'BGN',
        note: l(`Відрахування обмежено 50% регулярного оподатковуваного доходу (макс. ${maxAllowedDeduction.toFixed(2)} BGN).`,
               `Applied deduction limited to 50% of regular taxable income (${maxAllowedDeduction.toFixed(2)} BGN max).`)
    });

    // Recalculate regular tax on reduced taxable income
    const estimatedTaxBGN = (totalTaxableIncomeBGN * TAX_RATE) + dividendTax + rentTax + interestTax + propertySaleTax;

    breakdown.push({
        section: 'tax',
        label: l('Стандартний ПДФО', 'Standard PIT'),
        base: totalTaxableIncomeBGN,
        rate: TAX_RATE,
        amount: totalTaxableIncomeBGN * TAX_RATE,
        currency: 'BGN'
    });
    if (dividendTax > 0) breakdown.push({ section: 'tax', label: l('Податок на дивіденди', 'Dividend tax'), base: dividendIncomeBGN, rate: dividendRate, amount: dividendTax, currency: 'BGN', note: l(`Ставка для податкового року ${profile.taxYear}: ${(dividendRate * 100).toFixed(0)}% (ст. 38 §1 ЗДДФЛ).`, `Rate for tax year ${profile.taxYear}: ${(dividendRate * 100).toFixed(0)}% (Art. 38 §1 ЗДДФЛ).`) });
    if (rentTax > 0) breakdown.push({ section: 'tax', label: l('Податок на оренду', 'Rent tax'), base: rentAfterDeduction, rate: TAX_RATE, amount: rentTax, currency: 'BGN', note: l('Стандартне відрахування 10% застосовано до оподаткування.', '10% standard rent deduction applied before tax.') });
    if (interestTax > 0) breakdown.push({ section: 'tax', label: l('Податок на відсотки', 'Interest tax'), base: interestIncomeBGN, rate: INTEREST_TAX_RATE, amount: interestTax, currency: 'BGN', note: l(`Ст. 38а ЗДДФЛ: фінальна ставка 8% на відсотки з банківських депозитів (діє з 2013; застосовується до ${profile.taxYear} р.). Неоподатковуваного мінімуму немає.`, `Art. 38а ЗДДФЛ: 8% final rate on bank deposit interest (rate effective since 2013; applies to tax year ${profile.taxYear}). No exempt threshold.`) });
    if (propertySaleTax > 0) breakdown.push({ section: 'tax', label: l('Податок на продаж майна', 'Property sale tax'), base: propertySaleIncomeBGN, rate: TAX_RATE, amount: propertySaleTax, currency: 'BGN', note: l('Продажі, звільнені від податку (основне житло >3 років або ≤2 об\'єкти >5 років), виключено.', 'Sales marked as exempt (primary residence >3 yrs or ≤2 properties >5 yrs) are excluded.') });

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
        label: l('Податок вже сплачено / утримано', 'Tax already paid / withheld'),
        amount: taxPaidBGN,
        currency: 'BGN',
        note: l('Включає утриманий роботодавцем податок та будь-який сплачений/утриманий податок, введений користувачем.', 'Includes employer-paid tax and any withheld/paid tax entered by the user.')
    });
    breakdown.push({
        section: 'summary',
        label: l('Підсумковий податок до сплати', 'Final tax due'),
        amount: remainingTaxBGN,
        currency: 'BGN',
        note: overpayment > 0 ? l(`Переплата: ${overpayment.toFixed(2)} BGN`, `Overpayment: ${overpayment.toFixed(2)} BGN`) : l('Переплати немає.', 'No overpayment.')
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

    // Art. 22в ЗДДФЛ: eligible children are those under 18 at the START of the tax year.
    // The year a child turns 18 is the last eligible year (НАП practice).
    // Check age at Jan 1 of the tax year = age on Dec 31 of the previous year.
    const eligibleChildren = profile.deductions.children.filter(child => {
        // age at start of tax year = age on Dec 31 of (taxYear - 1)
        const ageAtYearStart = getChildAge(child.birthDate, profile.taxYear - 1);
        if (ageAtYearStart === null) return false;
        return ageAtYearStart < 18; // was a minor at start of year → eligible for full year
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
            disabilityDeduction = 7920; // BGN - Art. 18 ЗДДФЛ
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

    // Art. 19 ЗДДФЛ — voluntary pension + health insurance deductions.
    // Each type is capped INDIVIDUALLY at 10% of taxable income (not combined).
    // Combined maximum = 20% of taxable income.
    const voluntaryPension = _taxableIncome > 0
        ? Math.min(profile.deductions.voluntaryContributions.pension, _taxableIncome * 0.10)
        : profile.deductions.voluntaryContributions.pension;
    const voluntaryHealth = _taxableIncome > 0
        ? Math.min(profile.deductions.voluntaryContributions.health, _taxableIncome * 0.10)
        : profile.deductions.voluntaryContributions.health;
    const voluntaryDeduction = voluntaryPension + voluntaryHealth;

    // Donations: Art. 22 ЗДДФЛ - deducted as % of annual taxable base, total cap 65%.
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

    // Art. 22г ЗДДФЛ — home renovation deduction: max 2,000 BGN/year (in force since 2019).
    // Labour paid to VAT-registered contractors only; materials are not deductible.
    const renovationDeduction = profile.deductions.homeRenovation.hasRenovation
        ? Math.min(profile.deductions.homeRenovation.amount, 2000)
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
