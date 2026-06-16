import { assessCalculationConfidence } from '../../confidence';
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { UA_TAX_CONFIG, getFopConfigForYear } from './config';
import { getResidenceFraction, isTaxResident, isIncomeInScope } from '../shared/period-utils';
import { rateStore } from '../../services/rateStore';
import { getCurrentLanguage } from '@/i18n/currentLanguage';

/** Повертає рядок залежно від поточної мови інтерфейсу */
function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

const STANDARD_CATEGORIES = ['EMPLOYMENT', 'FREELANCE', 'BUSINESS', 'RENT', 'ROYALTY', 'PENSION', 'OTHER'];
const EMPLOYER_USC_RATE = 0.22; // ЄСВ - зобов'язання роботодавця

function toAnnual(amount: number, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    const multiplier = period === 'MONTH'
        ? Math.min(12, Math.max(1, monthsActive || 12))
        : yearFraction;
    return (amount || 0) * multiplier;
}

/** Approximate UAH rates used when the config entry is missing. */
const UAH_RATE_DEFAULTS: Record<string, number> = {
    UAH: 1, EUR: 51.6, USD: 41.7, GBP: 65.5, PLN: 12.0, CZK: 2.0, BGN: 26.4,
};

function toUAH(amount: number, currency?: string, period?: 'MONTH' | 'YEAR', monthsActive?: number, yearFraction = 1): number {
    const curr = currency || 'UAH';
    const configRate = (UA_TAX_CONFIG.exchangeRates as Record<string, number>)[curr]
        ?? UAH_RATE_DEFAULTS[curr]
        ?? 1;
    const rate = rateStore.getRate(curr, configRate);
    return toAnnual(amount, period, monthsActive, yearFraction) * rate;
}

function getMilitaryLevyRate(taxYear: number): number {
    return taxYear >= 2025
        ? UA_TAX_CONFIG.rates.militaryLevyFrom2025
        : UA_TAX_CONFIG.rates.militaryLevyBefore2025;
}

function calculatePropertySalePit(totalIncomeUAH: number, ordinal: number): number {
    if (ordinal <= 1) return totalIncomeUAH * UA_TAX_CONFIG.rates.propertyFirstSale;
    if (ordinal === 2) return totalIncomeUAH * UA_TAX_CONFIG.rates.propertySecondSale;
    return totalIncomeUAH * UA_TAX_CONFIG.rates.propertyThirdAndMore;
}

function getFopRevenueUAH(profile: TaxProfile): number {
    return profile.incomes
        .filter((income) => ['BUSINESS', 'FREELANCE', 'OTHER'].includes(income.category))
        .reduce((sum, income) => sum + toUAH(income.grossAmount || 0, income.currency, income.period, income.monthsActive), 0);
}

export function calculateDeductionsUA(profile: TaxProfile, _taxableIncome: number, _totalTaxableIncome?: number) {
    // ст. 166.3.2 ПКУ: ліміт 4% — база ТІЛЬКИ зарплатний дохід (ст. 166.4 ПКУ).
    // Доходи від оренди, фрілансу, ФОП не входять до бази для розрахунку знижки.
    const salaryBaseUAH = Math.max(0, profile.incomes
        .filter(i => i.category === 'EMPLOYMENT')
        .reduce((sum, i) => sum + toUAH(i.grossAmount || 0, i.currency, i.period, i.monthsActive), 0));
    const totalDonations = profile.deductions.donations.reduce((sum, d) =>
        sum + toUAH(Math.max(0, d.amount || 0), d.currency || 'UAH'), 0);
    const donations = Math.min(
        totalDonations,
        salaryBaseUAH * UA_TAX_CONFIG.deductions.donationsCapRatio
    );

    // ст. 166.3.3 ПКУ: ліміт = 3 × мінімальна зарплата за кожний місяць навчання.
    // Мінімальна зарплата на 1 січня: 2022→6500, 2023→6700, 2024→7100, 2025/2026→8000.
    const minWageByYear: Record<number, number> = { 2022: 6500, 2023: 6700, 2024: 7100, 2025: 8000, 2026: 8000 };
    const minWage = minWageByYear[profile.taxYear] ?? 8000;
    const educationMonthlyLimit = 3 * minWage; // 3 × мінзарплата за місяць навчання
    const educationAnnualLimit = educationMonthlyLimit * 12; // максимум за 12 місяців
    const educationRaw = profile.deductions.education.expenses.reduce((sum, e) => {
        const months = Math.min(12, Math.max(1, e.months ?? 12));
        return sum + Math.max(0, (e.amount || 0) * months);
    }, 0);
    const education = Math.min(educationRaw, educationAnnualLimit);

    // ст. 166.3.5 ПКУ: ліміт = 1,4 × прожитковий мінімум за місяць на кожен договір.
    // Прожитковий мінімум для працездатних на 1 січня:
    const voluntaryLwByYear: Record<number, number> = { 2022: 2481, 2023: 2684, 2024: 3028, 2025: 3028, 2026: 3541 };
    const voluntaryLw = voluntaryLwByYear[profile.taxYear] ?? 3541;
    const voluntaryMonthlyCap = voluntaryLw * 1.4;
    const voluntaryAnnualCap = Math.round(voluntaryMonthlyCap * 12);
    const voluntary = Math.min(
        Math.max(0, profile.deductions.voluntaryContributions.pension || 0) +
        Math.max(0, profile.deductions.voluntaryContributions.health || 0),
        voluntaryAnnualCap
    );

    // ПСП (ст. 169 ПКУ): 50% прожиткового мінімуму × 12 місяців
    // Living wage on Jan 1 per year:
    const livingWageByYear: Record<number, number> = { 2022: 2481, 2023: 2684, 2024: 3028, 2025: 3028, 2026: 3541 };
    const lw = livingWageByYear[profile.taxYear] ?? 3028;
    const pspBase = Math.round(lw * 0.5 * 12); // 100% PSP annual

    let disability = 0;
    const cat = profile.deductions.disabilityCategory;
    if (profile.deductions.hasDisability && cat) {
        if (cat === 'HERO_UBD') {
            disability = Math.round(pspBase * 2); // 200% PSP (п. 169.1.4)
        } else {
            disability = Math.round(pspBase * 1.5); // 150% PSP (п. 169.1.3)
        }
    } else if (profile.deductions.hasDisability && (profile.deductions.disabilityPercentage || 0) >= 50) {
        // fallback for non-UA or legacy data
        disability = Math.round(pspBase * 1.5);
    }

    // ст. 166.3.1 ПКУ: відсотки за іпотечним кредитом на основне місце проживання.
    // Коефіцієнт = мінімальна площа / фактична площа (якщо площа ≤ 100 м² → коефіцієнт 1.0).
    // Зменшує лише ПДФО (18%), ВЗ не зменшується.
    let mortgage = 0;
    if (
        profile.deductions.mortgageInterest.hasMortgage &&
        profile.deductions.mortgageInterest.propertyType === 'PRIMARY' &&
        (profile.deductions.mortgageInterest.interestPaid || 0) > 0
    ) {
        mortgage = Math.max(0, profile.deductions.mortgageInterest.interestPaid || 0);
    }

    return {
        children: 0,
        disability,
        mortgage,
        education,
        voluntary,
        donations,
        renovation: 0,
        total: donations + education + voluntary + disability + mortgage
    };
}

export function calculateTaxUA(profile: TaxProfile): TaxCalculationResult {
    const calculationConfidence = assessCalculationConfidence(profile);
    const militaryLevyRate = getMilitaryLevyRate(profile.taxYear);
    const mlPct = (militaryLevyRate * 100).toFixed(0);
    const isFop = profile.entrepreneurStatus === 'FOP';
    const fopGroup = profile.fopGroup || '3';
    const yearFraction = getResidenceFraction(profile, profile.residencePeriods[0]?.country || 'UA');
    const isResident = isTaxResident(profile, 'UA');

    let totalIncomeUAH = 0;
    let taxPaidUAH = 0;
    let outOfScopeUAH = 0;

    let standardBaseUAH = 0;
    let dividendBaseUAH = 0;
    let interestBaseUAH = 0;
    let propertySaleBaseUAH = 0;

    let dividendTaxUAH = 0;
    let interestTaxUAH = 0;
    let propertySaleTaxUAH = 0;

    // Track UA employment/pension income to show employer ЄСВ info
    let uaEmploymentIncomeUAH = 0;

    const currencyBreakdown: Record<string, number> = {};
    const breakdown: CalculationBreakdownItem[] = [];
    let autoEmployerWithheld = 0;

    profile.incomes.forEach((income) => {
        const amountUAH = toUAH(income.grossAmount || 0, income.currency, income.period, income.monthsActive, yearFraction);
        const inScope = isIncomeInScope(income.sourceCountry, 'UA', isResident, income.workCountry);

        totalIncomeUAH += amountUAH;

        const isUaEmployerIncome =
            ['EMPLOYMENT', 'PENSION'].includes(income.category) &&
            (income.sourceCountry || '').toUpperCase() === 'UA';

        if (isUaEmployerIncome) {
            uaEmploymentIncomeUAH += amountUAH;
        }

        // Only count explicitly entered withholding for in-scope income.
        // isUaEmployerIncome implies sourceCountry === 'UA', so it is always in scope.
        if (inScope && income.taxWithheld && income.taxWithheld > 0) {
            taxPaidUAH += toUAH(income.taxWithheld, income.currency, income.period, income.monthsActive, yearFraction);
        } else if (isUaEmployerIncome && income.pitPaid === true) {
            // Auto-calculate withheld for confirmed UA employer income (ПДФО checkbox checked)
            const withheld = amountUAH * (UA_TAX_CONFIG.rates.standardPit + militaryLevyRate);
            taxPaidUAH += withheld;
            autoEmployerWithheld += withheld;
        }
        // If pitPaid is not true (checkbox OFF) - do not assume any withholding

        if ((income.sourceCountry || '').toUpperCase() === 'UA' && income.taxPaidInUkraine) {
            taxPaidUAH += toUAH(income.taxPaidInUkraine || 0, income.taxPaidInUkraineCurrency || 'UAH');
        }

        // Store the UAH-converted amount grouped by original currency.
        // This ensures breakdown rows use the same rate as the calculation (rateStore live rate),
        // preventing a mismatch with the total when static and live rates differ.
        const curr = income.currency || 'UAH';
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + amountUAH;

        if (!inScope) {
            outOfScopeUAH += amountUAH;
            return; // Non-residents not taxed on non-UA-source income
        }

        if (STANDARD_CATEGORIES.includes(income.category)) {
            standardBaseUAH += amountUAH;
        }

        if (income.category === 'DIVIDEND') {
            dividendBaseUAH += amountUAH;
            const isUaDividend = (income.sourceCountry || '').toUpperCase() === 'UA';
            const pitRate = isUaDividend ? UA_TAX_CONFIG.rates.dividendResident : UA_TAX_CONFIG.rates.dividendNonResident;
            dividendTaxUAH += amountUAH * pitRate;
        }

        if (income.category === 'INTEREST') {
            interestBaseUAH += amountUAH;
            interestTaxUAH += amountUAH * UA_TAX_CONFIG.rates.interest;
        }

        if (income.category === 'PROPERTY_SALE') {
            propertySaleBaseUAH += amountUAH;
        }
    });

    if (!isResident && outOfScopeUAH > 0) {
        breakdown.push({
            section: 'income',
            label: l('Статус нерезидента', 'Non-resident status'),
            amount: 0,
            currency: 'UAH',
            note: `Менше 183 днів в Україні - до бази оподаткування включаються лише доходи з українських джерел. Виключено доходи з іноземних джерел: ${outOfScopeUAH.toFixed(2)} грн.`
        });
    }

    // ── Окремі рядки по кожному джерелу доходу ──────────────────────────────
    const CATEGORY_LABELS: Record<string, string> = {
        EMPLOYMENT:    l('Працевлаштування', 'Employment'),
        FREELANCE:     l('Фриланс', 'Freelance'),
        BUSINESS:      l('Бізнес', 'Business'),
        RENT:          l('Оренда', 'Rent'),
        DIVIDEND:      l('Дивіденди', 'Dividends'),
        INTEREST:      l('Відсотки', 'Interest'),
        PENSION:       l('Пенсія', 'Pension'),
        ROYALTY:       l('Роялті', 'Royalties'),
        PROPERTY_SALE: l('Продаж майна', 'Property sale'),
        OTHER:         l('Інші доходи', 'Other income'),
    };
    // Групуємо по категорії (сума в UAH)
    const incomeByCategory: Record<string, number> = {};
    profile.incomes.forEach((inc) => {
        const amtUAH = toUAH(inc.grossAmount || 0, inc.currency, inc.period, inc.monthsActive, yearFraction);
        const key = inc.category;
        incomeByCategory[key] = (incomeByCategory[key] || 0) + amtUAH;
    });
    // Також додаємо спадщину якщо є
    if (profile.ukraineInheritance?.items?.length) {
        const inhTotal = profile.ukraineInheritance.items.reduce((s, i) => s + toUAH(i.amount || 0, i.currency), 0);
        if (inhTotal > 0) incomeByCategory['INHERITANCE'] = inhTotal;
        CATEGORY_LABELS['INHERITANCE'] = l('Спадщина / подарунки', 'Inheritance / gifts');
    }
    Object.entries(incomeByCategory).forEach(([cat, amt]) => {
        if (amt > 0) {
            breakdown.push({
                section: 'income',
                label: CATEGORY_LABELS[cat] ?? cat,
                amount: amt,
                currency: 'UAH',
            });
        }
    });

    // ── Загальний підсумок доходів ────────────────────────────────────────────
    breakdown.push({
        section: 'income',
        label: l('Загальний валовий дохід', 'Total gross income'),
        amount: totalIncomeUAH,
        currency: 'UAH',
        note: l('Усі задекларовані доходи, перераховані в гривні.', 'All declared income converted to UAH.')
    });

    // ЄСВ роботодавця - інформаційний рядок (не впливає на суму до сплати працівником)
    if (!isFop && uaEmploymentIncomeUAH > 0) {
        const employerUscUAH = uaEmploymentIncomeUAH * EMPLOYER_USC_RATE;
        breakdown.push({
            section: 'social',
            label: l('ЄСВ роботодавця (22%)', 'Employer USC (22%)'),
            amount: employerUscUAH,
            base: uaEmploymentIncomeUAH,
            rate: EMPLOYER_USC_RATE,
            currency: 'UAH',
            note: l('Зобов\'язання роботодавця — сплачується поверх зарплати. У вашій декларації не відображається і до сплати не включається.', 'Employer obligation — paid on top of salary. Not included in your declaration or tax due.')
        });
    }

    // ── Спадщина та подарунки (ст. 174 ПКУ) — розраховується для всіх (і ФОП, і найманих) ─
    let inheritancePitUAH = 0;
    let inheritanceMilitaryUAH = 0;
    let inheritanceTaxPaidUAH = 0;
    if (profile.ukraineInheritance?.items?.length) {
        profile.ukraineInheritance.items.forEach((item) => {
            const amountUAH = toUAH(item.amount || 0, item.currency);
            const pitRate = item.relationshipType === 'FIRST_DEGREE' ? 0
                : item.relationshipType === 'NON_RESIDENT' ? 0.18
                : 0.05; // OTHER_RESIDENT
            const mlRate = item.relationshipType === 'FIRST_DEGREE' ? 0 : militaryLevyRate;
            inheritancePitUAH += amountUAH * pitRate;
            inheritanceMilitaryUAH += amountUAH * mlRate;
            inheritanceTaxPaidUAH += toUAH(item.taxAlreadyPaid || 0, item.currency);
        });

        const inheritanceTotalTax = inheritancePitUAH + inheritanceMilitaryUAH;
        if (inheritanceTotalTax > 0) {
            breakdown.push({
                section: 'tax',
                label: l('Податок на спадщину/подарунки (ст. 174 ПКУ)', 'Inheritance/gift tax (Art. 174 Tax Code)'),
                amount: inheritanceTotalTax,
                currency: 'UAH',
                note: `ПДФО: ${inheritancePitUAH.toFixed(2)} грн + ВЗ ${mlPct}%: ${inheritanceMilitaryUAH.toFixed(2)} грн.`
            });
        }
        if (inheritanceTaxPaidUAH > 0) {
            taxPaidUAH += inheritanceTaxPaidUAH;
            breakdown.push({
                section: 'payment',
                label: l('Сплачено нотаріусом (утримано при оформленні спадщини)', 'Paid by notary (withheld at inheritance registration)'),
                amount: inheritanceTaxPaidUAH,
                currency: 'UAH'
            });
        }
    }

    if (isFop) {
        const fopRevenueUAH = profile.fopAnnualRevenue && profile.fopAnnualRevenue > 0
            ? profile.fopAnnualRevenue
            : getFopRevenueUAH(profile);
        let fopTaxUAH = 0;
        let fopMilitaryUAH = 0;
        let fopNote = '';

        // ЄСВ: обов'язковий з 2024 р. (пільгу скасовано з 2024, Закон № 3721-IX).
        // Мінімум: 22% від мінімальної зарплати на 01.01 відповідного року (ст. 8 Закону про ЄСВ).
        const fopCfg = getFopConfigForYear(profile.taxYear);
        const fopMinWage = fopCfg.group1.annualRevenueLimit / 167; // відновлюємо мін.зп з ліміту гр.1
        const USC_MONTHLY_UAH = Math.round(fopMinWage * 0.22 * 100) / 100; // 22% мін.зп, з копійками
        const uscMinimum = profile.taxYear >= 2024 ? Math.round(USC_MONTHLY_UAH * 12 * 100) / 100 : 0;
        const fopUscUAH = (profile.fopUscActual !== undefined && profile.fopUscActual >= 0)
            ? profile.fopUscActual
            : uscMinimum;

        if (fopGroup === '1' || fopGroup === '2') {
            const config = fopGroup === '1' ? fopCfg.group1 : fopCfg.group2;
            const annualSingleTax = config.singleTaxMonthly * 12;
            const annualMilitaryLevy = config.militaryLevyMonthly * 12;
            fopTaxUAH = annualSingleTax;
            fopMilitaryUAH = annualMilitaryLevy;
            fopNote = `ФОП гр. ${fopGroup} - фіксоване оподаткування. Ліміт доходу: ${config.annualRevenueLimit.toLocaleString('uk-UA', { maximumFractionDigits: 0 })} грн.`;

            breakdown.push({
                section: 'fop',
                label: `ФОП гр. ${fopGroup}: єдиний податок`,
                amount: annualSingleTax,
                base: fopRevenueUAH,
                currency: 'UAH',
                note: `Фіксований місячний платіж ${config.singleTaxMonthly.toFixed(2)} грн × 12 місяців.`
            });
            breakdown.push({
                section: 'fop',
                label: `ФОП гр. ${fopGroup}: військовий збір`,
                amount: annualMilitaryLevy,
                base: fopRevenueUAH,
                currency: 'UAH',
                note: `Фіксований місячний збір ${config.militaryLevyMonthly.toFixed(2)} грн × 12 місяців.`
            });
            if (fopRevenueUAH > config.annualRevenueLimit) {
                const nextGroup = fopGroup === '1' ? '2' : '3';
                breakdown.push({
                    section: 'fop',
                    label: `⛔ Перевищено ліміт доходу для групи ${fopGroup}`,
                    amount: fopRevenueUAH - config.annualRevenueLimit,
                    currency: 'UAH',
                    note: `Ліміт: ${config.annualRevenueLimit.toLocaleString('uk-UA')} грн/рік. ` +
                          `Задекларовано: ${fopRevenueUAH.toLocaleString('uk-UA')} грн. ` +
                          `Згідно ПКУ ст. 293.8, ФОП зобов'язаний перейти до групи ${nextGroup} або на загальну систему ` +
                          `з 1-го числа наступного місяця після перевищення. ` +
                          `Сума понад ліміт (${(fopRevenueUAH - config.annualRevenueLimit).toLocaleString('uk-UA')} грн) оподатковується за ставкою 15%.`
                });
            }
        } else if (fopGroup === '3') {
            const singleTaxRate = profile.fopVatRegistered ? fopCfg.group3.vatSingleTaxRate : fopCfg.group3.singleTaxRate;
            fopTaxUAH = fopRevenueUAH * singleTaxRate;

            // ВЗ 1% для ФОП гр. 3: введено Законом № 4015-IX з 01.08.2024.
            // Для 2024 р. — пропорційно 5/12 (серп–груд); до 2024 — не застосовується.
            let fop3MilitaryEffectiveRate: number;
            if (profile.taxYear >= 2025) {
                fop3MilitaryEffectiveRate = fopCfg.group3.militaryLevyRate; // 1%
            } else if (profile.taxYear === 2024) {
                fop3MilitaryEffectiveRate = fopCfg.group3.militaryLevyRate * (5 / 12); // 5/12
            } else {
                fop3MilitaryEffectiveRate = 0;
            }
            fopMilitaryUAH = fopRevenueUAH * fop3MilitaryEffectiveRate;

            const militaryNote2024 = profile.taxYear === 2024
                ? ' (пропорційно: серп–груд 2024, 5/12)'
                : '';
            fopNote = `ФОП гр. 3: єдиний податок ${(singleTaxRate * 100).toFixed(0)}%${profile.fopVatRegistered ? ' (з ПДВ)' : ' (без ПДВ)'}${fop3MilitaryEffectiveRate > 0 ? ` та ${(fop3MilitaryEffectiveRate * 100).toFixed(2)}% ВЗ${militaryNote2024}.` : ' (без ВЗ до 2024).'}`;

            breakdown.push({
                section: 'fop',
                label: 'ФОП гр. 3: єдиний податок',
                amount: fopTaxUAH,
                rate: singleTaxRate,
                base: fopRevenueUAH,
                currency: 'UAH'
            });
            if (fop3MilitaryEffectiveRate > 0) {
                breakdown.push({
                    section: 'fop',
                    label: profile.taxYear === 2024
                        ? 'ФОП гр. 3: військовий збір (пропорційно серп–груд 2024)'
                        : 'ФОП гр. 3: військовий збір 1%',
                    amount: fopMilitaryUAH,
                    rate: fop3MilitaryEffectiveRate,
                    base: fopRevenueUAH,
                    currency: 'UAH',
                    note: 'Закон № 4015-IX від 10.10.2024.'
                });
            }
            if (fopRevenueUAH > fopCfg.group3.annualRevenueLimit) {
                const limit3 = fopCfg.group3.annualRevenueLimit;
                breakdown.push({
                    section: 'fop',
                    label: '⛔ Перевищено ліміт доходу для групи 3',
                    amount: fopRevenueUAH - limit3,
                    currency: 'UAH',
                    note: `Ліміт групи 3: ${limit3.toLocaleString('uk-UA')} грн/рік. ` +
                          `Задекларовано: ${fopRevenueUAH.toLocaleString('uk-UA')} грн. ` +
                          `Згідно ПКУ ст. 293.8, ФОП зобов'язаний перейти на загальну систему ` +
                          `з 1-го числа наступного місяця після перевищення. ` +
                          `Сума понад ліміт (${(fopRevenueUAH - limit3).toLocaleString('uk-UA')} грн) оподатковується ПДФО 18% + ВЗ ${(militaryLevyRate * 100).toFixed(1).replace('.0', '')}%.`
                });
            }
        } else {
            const fopExpenses = Math.max(0, profile.fopAnnualExpenses || 0);
            const taxableBase = Math.max(0, fopRevenueUAH - fopExpenses);
            fopTaxUAH = taxableBase * UA_TAX_CONFIG.fop.general.pitRate  // загальна система — ставка ПДФО не залежить від року;

            // ВЗ для ФОП загальна система: введено Законом № 4015-IX.
            // До 2024 — не сплачувався; 2024 — 1.5% (з 01.08.2024); 2025+ — 5%.
            const generalMilitaryRate = profile.taxYear >= 2025
                ? UA_TAX_CONFIG.fop.general.militaryLevyRate  // 5%
                : profile.taxYear === 2024
                    ? 0.015  // 1.5% з 01.08.2024
                    : 0;
            fopMilitaryUAH = taxableBase * generalMilitaryRate;
            fopNote = `Загальна система: ПДФО 18% + ВЗ ${(generalMilitaryRate * 100).toFixed(1)}% від чистого доходу.`;

            breakdown.push({
                section: 'fop',
                label: 'Загальна система: оподатковувана база',
                amount: taxableBase,
                base: fopRevenueUAH,
                currency: 'UAH',
                note: `Дохід мінус витрати (${fopExpenses.toFixed(2)} грн).`
            });
            breakdown.push({
                section: 'fop',
                label: 'Загальна система: ПДФО (18%)',
                amount: fopTaxUAH,
                base: taxableBase,
                rate: UA_TAX_CONFIG.fop.general.pitRate, // загальна система — ставка ПДФО не залежить від року
                currency: 'UAH'
            });
            if (generalMilitaryRate > 0) {
                breakdown.push({
                    section: 'fop',
                    label: profile.taxYear === 2024
                        ? 'Загальна система: військовий збір 1.5% (з 01.08.2024)'
                        : `Загальна система: військовий збір ${(generalMilitaryRate * 100).toFixed(0)}%`,
                    amount: fopMilitaryUAH,
                    base: taxableBase,
                    rate: generalMilitaryRate,
                    currency: 'UAH',
                    note: 'Закон № 4015-IX від 10.10.2024.'
                });
            }
        }

        if (fopUscUAH > 0) {
            const uscIsActual = profile.fopUscActual !== undefined && profile.fopUscActual >= 0;
            breakdown.push({
                section: 'fop',
                label: 'ЄСВ (єдиний соціальний внесок)',
                amount: fopUscUAH,
                currency: 'UAH',
                note: uscIsActual
                    ? `Фактична сума ЄСВ, введена вами. Мінімум ${profile.taxYear} р.: ${USC_MONTHLY_UAH.toLocaleString('uk-UA')} грн/місяць × 12 = ${uscMinimum.toLocaleString('uk-UA')} грн.`
                    : `Мінімальний ЄСВ ${profile.taxYear} р.: 22% від мін. зарплати (${fopMinWage.toLocaleString('uk-UA')} грн) = ${USC_MONTHLY_UAH.toLocaleString('uk-UA')} грн/місяць × 12 = ${uscMinimum.toLocaleString('uk-UA')} грн. Введіть фактичну суму для точного розрахунку.`
            });
        }

        const estimatedTaxUAH = fopTaxUAH + fopMilitaryUAH + fopUscUAH + inheritancePitUAH + inheritanceMilitaryUAH;
        const remainingTaxUAH = Math.max(0, estimatedTaxUAH - taxPaidUAH);
        const overpayment = Math.max(0, taxPaidUAH - estimatedTaxUAH);

        if (autoEmployerWithheld > 0) {
            breakdown.push({
                section: 'payment',
                label: l('Утримано роботодавцем (ПДФО + ВЗ)', 'Withheld by employer (PIT + ML)'),
                amount: autoEmployerWithheld,
                currency: 'UAH',
                note: l(`Розраховано автоматично: 18% ПДФО + ${mlPct}% ВЗ з доходу від роботодавця-резидента України. Уточніть суму у довідці 1-ДФ від роботодавця.`, `Auto-calculated: 18% PIT + ${mlPct}% ML on income from Ukrainian employer. Verify the amount in your Form 1-DF from the employer.`)
            });
        }
        if (taxPaidUAH > 0) breakdown.push({ section: 'payment', label: l('Вже сплачено / утримано', 'Already paid / withheld'), amount: taxPaidUAH, currency: 'UAH' });
        breakdown.push({
            section: 'summary',
            label: l('До сплати (залишок)', 'Tax due (remaining)'),
            amount: remainingTaxUAH,
            currency: 'UAH',
            note: `${fopNote}${overpayment > 0 ? ` Переплата: ${overpayment.toLocaleString('uk-UA', { maximumFractionDigits: 2 })} грн.` : ''}`
        });

        return {
            totalIncomeBGN: totalIncomeUAH,
            socialSecurityBGN: Math.max(0, profile.socialInsurance?.contributionsPaidInUkraine || 0),
            healthInsuranceBGN: 0,
            totalTaxableIncomeBGN: fopRevenueUAH,
            estimatedTaxBGN: estimatedTaxUAH,
            taxPaidBGN: taxPaidUAH,
            remainingTaxBGN: remainingTaxUAH,
            overpayment,
            currencyBreakdown,
            deductions: {
                children: 0,
                disability: 0,
                mortgage: 0,
                education: 0,
                voluntary: 0,
                donations: 0,
                renovation: 0,
                total: 0
            },
            dividendTax: 0,
            rentTax: 0,
            interestTax: 0,
            propertySaleTax: 0,
            earlyFilingDiscount: 0,
            finalTaxDue: remainingTaxUAH,
            calculationConfidence,
            breakdown
        };
    }

    if (profile.ukraineAssets?.soldAssetsDetails?.length) {
        profile.ukraineAssets.soldAssetsDetails.forEach((sale, idx) => {
            const saleAmount = Math.max(0, sale.saleAmount || 0);
            propertySaleTaxUAH += calculatePropertySalePit(saleAmount, idx + 1);
            taxPaidUAH += Math.max(0, sale.taxPaidInUkraine || 0);
        });
    } else if (propertySaleBaseUAH > 0) {
        propertySaleTaxUAH += calculatePropertySalePit(propertySaleBaseUAH, 1);
    }

    // Передаємо загальний оподатковуваний дохід для правильного розрахунку ліміту пожертв (4%)
    const totalTaxableForDonations = standardBaseUAH + dividendBaseUAH + interestBaseUAH + propertySaleBaseUAH;
    const deductions = calculateDeductionsUA(profile, standardBaseUAH, totalTaxableForDonations);
    const appliedDeduction = Math.min(standardBaseUAH, deductions.total);
    // Вирахування (ст. 166 ПКУ) зменшують лише базу ПДФО — не базу ВЗ
    const taxableStandardUAH = Math.max(0, standardBaseUAH - appliedDeduction);

    const standardPitUAH = taxableStandardUAH * UA_TAX_CONFIG.rates.standardPit;
    const totalPitUAH = standardPitUAH + dividendTaxUAH + interestTaxUAH + propertySaleTaxUAH + inheritancePitUAH;

    // ВЗ рахується від валового доходу (до вирахувань) — ст. 1-1 Закону про ВЗ
    // Для спадщини ВЗ вже розраховано окремо в inheritanceMilitaryUAH
    const militaryTaxBase = standardBaseUAH + dividendBaseUAH + interestBaseUAH + propertySaleBaseUAH;
    const militaryLevyUAH = militaryTaxBase * militaryLevyRate + inheritanceMilitaryUAH;

    if (appliedDeduction > 0) {
        breakdown.push({
            section: 'deduction',
            label: l('Податкові відрахування', 'Tax deductions'),
            amount: appliedDeduction,
            base: standardBaseUAH,
            currency: 'UAH',
            note: l('Включає допустимі відрахування (освіта, іпотека, інвалідність, пожертви, добровільні внески). Військовий збір не зменшується.', 'Includes eligible deductions (education, mortgage, disability, donations, voluntary contributions). Military levy is not reduced.')
        });
    }

    breakdown.push({
        section: 'tax',
        label: l('ПДФО (18%)', 'PIT (18%)'),
        amount: standardPitUAH,
        base: taxableStandardUAH,
        rate: UA_TAX_CONFIG.rates.standardPit,
        currency: 'UAH'
    });
    if (dividendTaxUAH > 0) {
        breakdown.push({
            section: 'tax',
            label: l('Податок на дивіденди', 'Dividend tax'),
            amount: dividendTaxUAH,
            base: dividendBaseUAH,
            currency: 'UAH'
        });
    }
    if (interestTaxUAH > 0) {
        breakdown.push({
            section: 'tax',
            label: l('Податок на відсотки', 'Interest tax'),
            amount: interestTaxUAH,
            base: interestBaseUAH,
            rate: UA_TAX_CONFIG.rates.interest,
            currency: 'UAH'
        });
    }
    if (propertySaleTaxUAH > 0) {
        breakdown.push({
            section: 'tax',
            label: l('Податок з продажу майна', 'Property sale tax'),
            amount: propertySaleTaxUAH,
            base: propertySaleBaseUAH,
            currency: 'UAH'
        });
    }
    breakdown.push({
        section: 'tax',
        label: l(`Військовий збір (ВЗ ${mlPct}%)`, `Military levy (ML ${mlPct}%)`),
        amount: militaryLevyUAH,
        base: militaryTaxBase,
        rate: militaryLevyRate,
        currency: 'UAH',
        note: l('За законом ВЗ нараховується на повний дохід до вирахувань (ст. 1-1 Закону про ВЗ). Податкова знижка ВЗ не зменшує.', 'By law, ML is charged on full income before deductions (Art. 1-1, ML Law). Tax deductions do not reduce ML.')
    });

    let foreignTaxCreditUAH = 0;
    if (profile.foreignTaxRelief?.method === 'CREDIT' && profile.foreignTaxRelief.foreignTaxPaid > 0) {
        foreignTaxCreditUAH = toUAH(
            profile.foreignTaxRelief.foreignTaxPaid,
            profile.foreignTaxRelief.currency || 'UAH'
        );
        foreignTaxCreditUAH = Math.min(foreignTaxCreditUAH, totalPitUAH);

        breakdown.push({
            section: 'credit',
            label: l('Залік іноземного податку', 'Foreign tax credit'),
            amount: foreignTaxCreditUAH,
            base: profile.foreignTaxRelief.foreignTaxPaid,
            currency: 'UAH',
            note: l('Обмежено сумою ПДФО.', 'Capped at PIT amount.')
        });
    }

    const estimatedTaxUAH = Math.max(0, totalPitUAH - foreignTaxCreditUAH) + militaryLevyUAH;
    const remainingTaxUAH = Math.max(0, estimatedTaxUAH - taxPaidUAH);
    const overpayment = Math.max(0, taxPaidUAH - estimatedTaxUAH);

    if (autoEmployerWithheld > 0) {
        breakdown.push({
            section: 'payment',
            label: l('Утримано роботодавцем (ПДФО + ВЗ)', 'Withheld by employer (PIT + ML)'),
            amount: autoEmployerWithheld,
            currency: 'UAH',
            note: `Розраховано автоматично: 18% ПДФО + ${mlPct}% ВЗ з доходу від роботодавця-резидента України. Уточніть суму у довідці 1-ДФ від роботодавця.`
        });
    }
    breakdown.push({ section: 'payment', label: l('Вже сплачено / утримано', 'Already paid / withheld'), amount: taxPaidUAH, currency: 'UAH' });
    breakdown.push({
        section: 'summary',
        label: 'До сплати (залишок)',
        amount: remainingTaxUAH,
        currency: 'UAH',
        note: overpayment > 0 ? `Переплата: ${overpayment.toLocaleString('uk-UA', { maximumFractionDigits: 2 })} грн` : undefined
    });

    return {
        totalIncomeBGN: totalIncomeUAH,
        socialSecurityBGN: Math.max(0, profile.socialInsurance?.contributionsPaidInUkraine || 0),
        healthInsuranceBGN: 0,
        totalTaxableIncomeBGN: taxableStandardUAH + dividendBaseUAH + interestBaseUAH + propertySaleBaseUAH,
        estimatedTaxBGN: estimatedTaxUAH,
        taxPaidBGN: taxPaidUAH,
        remainingTaxBGN: remainingTaxUAH,
        overpayment,
        currencyBreakdown,
        deductions: {
            ...deductions,
            total: appliedDeduction
        },
        dividendTax: dividendTaxUAH,
        rentTax: 0,
        interestTax: interestTaxUAH,
        propertySaleTax: propertySaleTaxUAH,
        inheritanceTax: inheritancePitUAH + inheritanceMilitaryUAH > 0 ? inheritancePitUAH + inheritanceMilitaryUAH : undefined,
        earlyFilingDiscount: 0,
        finalTaxDue: remainingTaxUAH,
        calculationConfidence,
        breakdown
    };
}
