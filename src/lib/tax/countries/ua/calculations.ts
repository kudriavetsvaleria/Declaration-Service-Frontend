import { assessCalculationConfidence } from '../../confidence';
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { UA_TAX_CONFIG, getFopConfigForYear } from './config';
import { getResidenceFraction, isTaxResident, isIncomeInScope } from '../shared/period-utils';
import { rateStore } from '../../services/rateStore';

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

export function calculateDeductionsUA(profile: TaxProfile, taxableIncome: number, totalTaxableIncome?: number) {
    // ст. 166.3.2 ПКУ: ліміт 4% від ЗАГАЛЬНОГО оподатковуваного доходу (не лише стандартної бази)
    const donationsBase = Math.max(0, totalTaxableIncome ?? taxableIncome);
    const totalDonations = profile.deductions.donations.reduce((sum, d) =>
        sum + toUAH(Math.max(0, d.amount || 0), d.currency || 'UAH'), 0);
    const donations = Math.min(
        totalDonations,
        donationsBase * UA_TAX_CONFIG.deductions.donationsCapRatio
    );

    // ст. 166.3.3 ПКУ: ліміт = 3 × мінімальна зарплата за кожний місяць навчання.
    // Мінімальна зарплата на 1 січня: 2022→6500, 2023→6700, 2024→7100, 2025/2026→8000.
    const minWageByYear: Record<number, number> = { 2022: 6500, 2023: 6700, 2024: 7100, 2025: 8000, 2026: 8000 };
    const minWage = minWageByYear[profile.taxYear] ?? 8000;
    const educationMonthlyLimit = 3 * minWage; // 3 × мінзарплата за місяць навчання
    const educationAnnualLimit = educationMonthlyLimit * 12; // максимум за 12 місяців
    const educationRaw = profile.deductions.education.expenses.reduce((sum, e) => sum + Math.max(0, e.amount || 0), 0);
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

    return {
        children: 0,
        disability,
        mortgage: 0,
        education,
        voluntary,
        donations,
        renovation: 0,
        total: donations + education + voluntary + disability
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
        const annualAmount = toAnnual(income.grossAmount || 0, income.period, income.monthsActive, yearFraction);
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
            label: 'Статус нерезидента',
            amount: 0,
            currency: 'UAH',
            note: `Менше 183 днів в Україні - до бази оподаткування включаються лише доходи з українських джерел. Виключено доходи з іноземних джерел: ${outOfScopeUAH.toFixed(2)} грн.`
        });
    }

    breakdown.push({
        section: 'income',
        label: 'Загальний валовий дохід',
        amount: totalIncomeUAH,
        currency: 'UAH',
        note: 'Усі задекларовані доходи, перераховані в гривні.'
    });

    // ЄСВ роботодавця - інформаційний рядок (не впливає на суму до сплати працівником)
    if (!isFop && uaEmploymentIncomeUAH > 0) {
        const employerUscUAH = uaEmploymentIncomeUAH * EMPLOYER_USC_RATE;
        breakdown.push({
            section: 'social',
            label: 'ЄСВ роботодавця (22%)',
            amount: employerUscUAH,
            base: uaEmploymentIncomeUAH,
            rate: EMPLOYER_USC_RATE,
            currency: 'UAH',
            note: 'Зобов\'язання роботодавця - сплачується поверх вашої зарплати. У вашій декларації не відображається і до сплати не включається.'
        });
    }

    if (isFop) {
        const fopRevenueUAH = profile.fopAnnualRevenue && profile.fopAnnualRevenue > 0
            ? profile.fopAnnualRevenue
            : getFopRevenueUAH(profile);
        let fopTaxUAH = 0;
        let fopMilitaryUAH = 0;
        let fopNote = '';

        // ЄСВ: обов'язковий з 2024 р. (пільгу скасовано з 2024).
        // Мінімум: 22% від мінімальної зарплати на 01.01 відповідного року.
        const fopCfg = getFopConfigForYear(profile.taxYear);
        const USC_MONTHLY_UAH = Math.round((fopCfg.group1.annualRevenueLimit / 167) * 0.22); // 22% мін. зарплати
        const uscMinimum = profile.taxYear >= 2024 ? USC_MONTHLY_UAH * 12 : 0;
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
                          `Сума понад ліміт (${(fopRevenueUAH - limit3).toLocaleString('uk-UA')} грн) оподатковується ПДФО 18% + ВЗ 5%.`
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
                    ? `Фактична сума ЄСВ, введена вами. Мінімум: ${USC_MONTHLY_UAH.toLocaleString('uk-UA')} грн/місяць × 12 = ${uscMinimum.toLocaleString('uk-UA')} грн.`
                    : `Мінімальний ЄСВ: 22% від мінімальної зарплати (8 000 грн) = ${USC_MONTHLY_UAH.toLocaleString('uk-UA')} грн/місяць × 12. Введіть фактичну суму для точного розрахунку.`
            });
        }

        const estimatedTaxUAH = fopTaxUAH + fopMilitaryUAH + fopUscUAH;
        const remainingTaxUAH = Math.max(0, estimatedTaxUAH - taxPaidUAH);
        const overpayment = Math.max(0, taxPaidUAH - estimatedTaxUAH);

        if (autoEmployerWithheld > 0) {
            breakdown.push({
                section: 'payment',
                label: 'Утримано роботодавцем (ПДФО + ВЗ)',
                amount: autoEmployerWithheld,
                currency: 'UAH',
                note: `Розраховано автоматично: 18% ПДФО + ${mlPct}% ВЗ з доходу від роботодавця-резидента України. Уточніть суму у довідці 1-ДФ від роботодавця.`
            });
        }
        breakdown.push({ section: 'payment', label: 'Вже сплачено / утримано', amount: taxPaidUAH, currency: 'UAH' });
        breakdown.push({
            section: 'summary',
            label: 'До сплати (залишок)',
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
    const totalPitUAH = standardPitUAH + dividendTaxUAH + interestTaxUAH + propertySaleTaxUAH;

    // ВЗ рахується від валового доходу (до вирахувань) — ст. 1-1 Закону про ВЗ
    const militaryTaxBase = standardBaseUAH + dividendBaseUAH + interestBaseUAH + propertySaleBaseUAH;
    const militaryLevyUAH = militaryTaxBase * militaryLevyRate;

    if (appliedDeduction > 0) {
        breakdown.push({
            section: 'deduction',
            label: 'Податкові відрахування',
            amount: appliedDeduction,
            base: standardBaseUAH,
            currency: 'UAH',
            note: 'Включає допустимі відрахування (освіта, інвалідність, пожертви, добровільні внески).'
        });
    }

    breakdown.push({
        section: 'tax',
        label: 'ПДФО (18%)',
        amount: standardPitUAH,
        base: taxableStandardUAH,
        rate: UA_TAX_CONFIG.rates.standardPit,
        currency: 'UAH'
    });
    if (dividendTaxUAH > 0) {
        breakdown.push({
            section: 'tax',
            label: 'Податок на дивіденди',
            amount: dividendTaxUAH,
            base: dividendBaseUAH,
            currency: 'UAH'
        });
    }
    if (interestTaxUAH > 0) {
        breakdown.push({
            section: 'tax',
            label: 'Податок на відсотки',
            amount: interestTaxUAH,
            base: interestBaseUAH,
            rate: UA_TAX_CONFIG.rates.interest,
            currency: 'UAH'
        });
    }
    if (propertySaleTaxUAH > 0) {
        breakdown.push({
            section: 'tax',
            label: 'Податок з продажу майна',
            amount: propertySaleTaxUAH,
            base: propertySaleBaseUAH,
            currency: 'UAH'
        });
    }
    breakdown.push({
        section: 'tax',
        label: `Військовий збір (ВЗ ${mlPct}%)`,
        amount: militaryLevyUAH,
        base: militaryTaxBase,
        rate: militaryLevyRate,
        currency: 'UAH'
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
            label: 'Залік іноземного податку',
            amount: foreignTaxCreditUAH,
            base: profile.foreignTaxRelief.foreignTaxPaid,
            currency: 'UAH',
            note: 'Обмежено сумою ПДФО.'
        });
    }

    const estimatedTaxUAH = Math.max(0, totalPitUAH - foreignTaxCreditUAH) + militaryLevyUAH;
    const remainingTaxUAH = Math.max(0, estimatedTaxUAH - taxPaidUAH);
    const overpayment = Math.max(0, taxPaidUAH - estimatedTaxUAH);

    if (autoEmployerWithheld > 0) {
        breakdown.push({
            section: 'payment',
            label: 'Утримано роботодавцем (ПДФО + ВЗ)',
            amount: autoEmployerWithheld,
            currency: 'UAH',
            note: `Розраховано автоматично: 18% ПДФО + ${mlPct}% ВЗ з доходу від роботодавця-резидента України. Уточніть суму у довідці 1-ДФ від роботодавця.`
        });
    }
    breakdown.push({ section: 'payment', label: 'Вже сплачено / утримано', amount: taxPaidUAH, currency: 'UAH' });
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
        earlyFilingDiscount: 0,
        finalTaxDue: remainingTaxUAH,
        calculationConfidence,
        breakdown
    };
}
