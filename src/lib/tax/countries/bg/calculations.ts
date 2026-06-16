/**
 * Bulgaria self-employment calculations.
 * Handles: Свободна практика (SVOBODNA_PRAKTIKA) and ЕТ (ET_BG).
 *
 * Regular employee income stays in the shared BG engine (src/lib/tax/calculations.ts).
 */
import { assessCalculationConfidence } from '../../confidence';
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult, calculateDeductions } from '../../calculations';
import { rateStore } from '../../services/rateStore';
import { getCurrentLanguage } from '@/i18n/currentLanguage';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

const PIT_SVOBODNA = 0.10; // 10% for свободна практика
const PIT_ET       = 0.15; // 15% for ЕТ (commercial activity rate)

// Standard Art. 29 ЗДДФЛ expense deduction
const STD_EXPENSE_PCT = 0.25; // 25% of gross revenue

// Self-employed total social contribution rates (both sides paid by individual).
// ДОО (pension, both sides): 14.8%; ДЗПО (supplementary pension, both sides): 5%.
// Total pension = 19.8%. ДЗПО is already included — do NOT add 2.2% again.
// Source: КСО чл. 6 + чл. 157 (2024 rates for persons born after 1959).
const SOC_PENSION  = 0.198; // ДОО 14.8% + ДЗПО 5% = 19.8% (both employer and employee sides)
const SOC_HEALTH   = 0.08;  // НЗОК 8% (Art. 40 ЗЗО, full rate for self-insured)
const SOC_ACCIDENT = 0.007; // ТЗПБ ~0.7% (average, КСО чл. 12)
const SOC_TOTAL    = SOC_PENSION + SOC_HEALTH + SOC_ACCIDENT; // 19.8 + 8 + 0.7 = 28.5%

/** Monthly insurable income thresholds (BGN) - weighted annual average */
function getSocialThresholds(taxYear: number): { min: number; max: number } {
    if (taxYear >= 2026) return { min: 1213, max: 4130 };
    if (taxYear === 2025) return { min: 1041, max: 4035 };
    return { min: 933, max: 3750 }; // 2024 and earlier
}

function toBGN(amount: number, currency?: string): number {
    const staticRates: Record<string, number> = {
        BGN: 1, EUR: 1.95583, USD: 1.80, GBP: 2.31,
        PLN: 0.45, UAH: 0.045, CZK: 0.078,
    };
    const rate = rateStore.getRate(currency || 'BGN', staticRates[currency || 'BGN'] ?? 1);
    return (amount || 0) * rate;
}

export function calculateSelfEmployedBG(profile: TaxProfile): TaxCalculationResult {
    const confidence = assessCalculationConfidence(profile);
    const breakdown: CalculationBreakdownItem[] = [];
    const isSvobodna = profile.selfEmployedStatus === 'SVOBODNA_PRAKTIKA';
    const statusLabel = isSvobodna ? 'Свободна практика' : 'Едноличен търговец (ЕТ)';
    const currency = profile.selfEmployedCurrency || 'BGN';

    const grossRevenueBGN = toBGN(profile.selfEmployedRevenue || 0, currency);

    // Art. 29 ЗДДФЛ — normative expense deduction (25% standard or actual documented expenses)
    const useStd = profile.selfEmployedUseStandardExpenses !== false;
    const expenseDeductionBGN = useStd
        ? grossRevenueBGN * STD_EXPENSE_PCT
        : Math.min(toBGN(profile.selfEmployedExpenses || 0, currency), grossRevenueBGN);
    const taxBaseBGN = Math.max(0, grossRevenueBGN - expenseDeductionBGN);

    // Personal deductions (Art. 18, 22б, 22в, 22г, 19 ЗДДФЛ) apply to self-employed too.
    // 50% combined cap (Art. 22 ЗДДФЛ) applies on taxBaseBGN.
    const deductions = calculateDeductions(profile, taxBaseBGN);
    const maxPersonalDeduction = taxBaseBGN * 0.50;
    const appliedPersonalDeduction = Math.min(deductions.total, maxPersonalDeduction);
    const taxableAfterDeductionsBGN = Math.max(0, taxBaseBGN - appliedPersonalDeduction);

    // Income tax
    const pitRate = isSvobodna ? PIT_SVOBODNA : PIT_ET;
    const pitBGN = taxableAfterDeductionsBGN * pitRate;

    // Credit advance PIT payments (авансов данък, чл. 67а ЗДДФЛ)
    const advanceTaxPaidBGN = profile.socialInsurance?.advanceTaxPaidBG ?? 0;

    // Social contributions - on declared monthly income clamped to legal thresholds
    const thresholds = getSocialThresholds(profile.taxYear);
    const declaredMonthly = taxBaseBGN / 12;
    const clampedMonthly = Math.min(Math.max(declaredMonthly, thresholds.min), thresholds.max);
    const socialAnnualBase = clampedMonthly * 12;

    const pensionBGN  = socialAnnualBase * SOC_PENSION;
    const healthBGN   = socialAnnualBase * SOC_HEALTH;
    const accidentBGN = socialAnnualBase * SOC_ACCIDENT;
    const socialBGN   = socialAnnualBase * SOC_TOTAL;

    const remainingPit = Math.max(0, pitBGN - advanceTaxPaidBGN);
    const overpaymentBGN = Math.max(0, advanceTaxPaidBGN - pitBGN);
    const finalTaxDue = remainingPit + socialBGN;

    // Breakdown
    breakdown.push({
        section: 'income',
        label: l('Валовий дохід', 'Gross revenue'),
        amount: grossRevenueBGN,
        currency: 'BGN',
        note: currency !== 'BGN' ? l(`Перераховано з ${currency}`, `Converted from ${currency}`) : undefined,
    });
    breakdown.push({
        section: 'selfemployed',
        label: l(
            `${statusLabel}: відрахування витрат (${useStd ? '25% стандарт' : 'фактичні'})`,
            `${statusLabel}: expense deduction (${useStd ? '25% standard' : 'actual'})`,
        ),
        amount: expenseDeductionBGN,
        base: grossRevenueBGN,
        rate: useStd ? STD_EXPENSE_PCT : undefined,
        currency: 'BGN',
    });
    breakdown.push({
        section: 'selfemployed',
        label: l(
            `${statusLabel}: оподатковувана база (після витрат)`,
            `${statusLabel}: taxable base (after expenses)`,
        ),
        amount: taxBaseBGN,
        currency: 'BGN',
    });

    if (appliedPersonalDeduction > 0) {
        breakdown.push({
            section: 'deduction',
            label: l(
                'Особисті вирахування (деца, інвалідність, ипотека та ін.)',
                'Personal deductions (children, disability, mortgage, etc.)',
            ),
            base: taxBaseBGN,
            amount: appliedPersonalDeduction,
            currency: 'BGN',
            note: l(
                `Ліміт 50% від бази = ${(taxBaseBGN * 0.50).toFixed(2)} BGN (Art. 22 ЗДДФЛ).`,
                `50% of base cap = ${(taxBaseBGN * 0.50).toFixed(2)} BGN (Art. 22 ЗДДФЛ).`,
            ),
        });
    }

    breakdown.push({
        section: 'tax',
        label: l(`ПДФО (${(pitRate * 100).toFixed(0)}%)`, `PIT (${(pitRate * 100).toFixed(0)}%)`),
        amount: pitBGN,
        base: taxableAfterDeductionsBGN,
        rate: pitRate,
        currency: 'BGN',
    });
    breakdown.push({
        section: 'social',
        label: l('Внески - пенсійні (ДОО + ДЗПО 19.8%)', 'Contributions - pension (ДОО + ДЗПО 19.8%)'),
        amount: pensionBGN,
        base: socialAnnualBase,
        rate: SOC_PENSION,
        currency: 'BGN',
        note: l(
            `Місячна база: ${clampedMonthly.toFixed(0)} BGN (мін. ${thresholds.min}, макс. ${thresholds.max})`,
            `Monthly base: ${clampedMonthly.toFixed(0)} BGN (min. ${thresholds.min}, max. ${thresholds.max})`,
        ),
    });
    breakdown.push({
        section: 'social',
        label: l('Внески - медичні (НЗО 8%)', 'Contributions - health (НЗО 8%)'),
        amount: healthBGN,
        base: socialAnnualBase,
        rate: SOC_HEALTH,
        currency: 'BGN',
    });
    breakdown.push({
        section: 'social',
        label: l('Внески - нещасний випадок (~0.7%)', 'Contributions - accident (~0.7%)'),
        amount: accidentBGN,
        base: socialAnnualBase,
        rate: SOC_ACCIDENT,
        currency: 'BGN',
    });
    if (advanceTaxPaidBGN > 0) {
        breakdown.push({
            section: 'payment',
            label: l('Авансов данък (чл. 67а ЗДДФЛ) — вже сплачено', 'Advance tax (Art. 67а ЗДДФЛ) — already paid'),
            amount: advanceTaxPaidBGN,
            currency: 'BGN',
        });
    }
    breakdown.push({
        section: 'summary',
        label: l('Залишок до сплати (ПДФО + соціальні)', 'Remaining to pay (PIT + social)'),
        amount: finalTaxDue,
        currency: 'BGN',
        note: l(
            `ПДФО залишок ${remainingPit.toFixed(2)} BGN + соціальні ${socialBGN.toFixed(2)} BGN${overpaymentBGN > 0 ? ` | Переплата ПДФО: ${overpaymentBGN.toFixed(2)} BGN` : ''}`,
            `PIT remaining ${remainingPit.toFixed(2)} BGN + social ${socialBGN.toFixed(2)} BGN${overpaymentBGN > 0 ? ` | PIT overpayment: ${overpaymentBGN.toFixed(2)} BGN` : ''}`,
        ),
    });

    return {
        totalIncomeBGN: grossRevenueBGN,
        socialSecurityBGN: socialBGN,
        healthInsuranceBGN: healthBGN,
        totalTaxableIncomeBGN: taxableAfterDeductionsBGN,
        estimatedTaxBGN: pitBGN,
        taxPaidBGN: advanceTaxPaidBGN,
        remainingTaxBGN: remainingPit,
        overpayment: overpaymentBGN,
        currencyBreakdown: { [currency]: grossRevenueBGN },
        deductions: {
            children: deductions.children,
            disability: deductions.disability,
            mortgage: deductions.mortgage,
            education: deductions.education,
            voluntary: deductions.voluntary,
            donations: deductions.donations,
            renovation: deductions.renovation,
            total: expenseDeductionBGN + appliedPersonalDeduction,
        },
        dividendTax: 0,
        rentTax: 0,
        interestTax: 0,
        propertySaleTax: 0,
        earlyFilingDiscount: 0,
        finalTaxDue,
        calculationConfidence: confidence,
        breakdown,
    };
}
