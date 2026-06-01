/**
 * Bulgaria self-employment calculations.
 * Handles: Свободна практика (SVOBODNA_PRAKTIKA) and ЕТ (ET_BG).
 *
 * Regular employee income stays in the shared BG engine (src/lib/tax/calculations.ts).
 */
import { assessCalculationConfidence } from '../../confidence';
import { CalculationBreakdownItem, TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { rateStore } from '../../services/rateStore';

const PIT_SVOBODNA = 0.10; // 10% for свободна практика
const PIT_ET       = 0.15; // 15% for ЕТ (commercial activity rate)

// Standard Art. 29 ЗДДФЛ expense deduction
const STD_EXPENSE_PCT = 0.25; // 25% of gross revenue

// Self-employed total social contribution rates (both sides paid by individual)
const SOC_PENSION  = 0.198 + 0.022; // ДОО 19.8% + ДЗПО 2.2% = 22%
const SOC_HEALTH   = 0.08;           // НЗО 8%
const SOC_ACCIDENT = 0.007;          // ТЗПБ ~0.7% (average)
const SOC_TOTAL    = SOC_PENSION + SOC_HEALTH + SOC_ACCIDENT; // ≈ 30.7%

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

// Art. 22 §1 ЗДДФЛ: 15% of income for public-benefit orgs, 5% for others, 65% combined cap
function calculateDonationsBG(profile: TaxProfile, taxBase: number): number {
    const base = Math.max(0, taxBase);
    const publicTotal = profile.deductions.donations
        .filter(d => d.isPublicBenefit)
        .reduce((s, d) => s + Math.max(0, d.amount || 0), 0);
    const standardTotal = profile.deductions.donations
        .filter(d => !d.isPublicBenefit)
        .reduce((s, d) => s + Math.max(0, d.amount || 0), 0);
    return Math.min(
        Math.min(publicTotal, base * 0.15) + Math.min(standardTotal, base * 0.05),
        base * 0.65
    );
}

export function calculateSelfEmployedBG(profile: TaxProfile): TaxCalculationResult {
    const confidence = assessCalculationConfidence(profile);
    const breakdown: CalculationBreakdownItem[] = [];
    const isSvobodna = profile.selfEmployedStatus === 'SVOBODNA_PRAKTIKA';
    const statusLabel = isSvobodna ? 'Свободна практика' : 'Едноличен търговец (ЕТ)';
    const currency = profile.selfEmployedCurrency || 'BGN';

    const grossRevenueBGN = toBGN(profile.selfEmployedRevenue || 0, currency);

    // Expense deduction
    const useStd = profile.selfEmployedUseStandardExpenses !== false;
    const expenseDeductionBGN = useStd
        ? grossRevenueBGN * STD_EXPENSE_PCT
        : Math.min(toBGN(profile.selfEmployedExpenses || 0, currency), grossRevenueBGN);
    const taxBaseBGN = Math.max(0, grossRevenueBGN - expenseDeductionBGN);

    // Donation deduction (Art. 22 ЗДДФЛ) applies after standard expense deduction
    const donationsDeductionBGN = calculateDonationsBG(profile, taxBaseBGN);
    const taxableAfterDonationsBGN = Math.max(0, taxBaseBGN - donationsDeductionBGN);

    // Income tax
    const pitRate = isSvobodna ? PIT_SVOBODNA : PIT_ET;
    const pitBGN = taxableAfterDonationsBGN * pitRate;

    // Social contributions - on declared monthly income clamped to legal thresholds
    const thresholds = getSocialThresholds(profile.taxYear);
    const declaredMonthly = taxBaseBGN / 12;
    const clampedMonthly = Math.min(Math.max(declaredMonthly, thresholds.min), thresholds.max);
    const socialAnnualBase = clampedMonthly * 12;

    const pensionBGN  = socialAnnualBase * SOC_PENSION;
    const healthBGN   = socialAnnualBase * SOC_HEALTH;
    const accidentBGN = socialAnnualBase * SOC_ACCIDENT;
    const socialBGN   = socialAnnualBase * SOC_TOTAL;

    const finalTaxDue = pitBGN + socialBGN;

    // Breakdown
    breakdown.push({
        section: 'income',
        label: 'Валовий дохід',
        amount: grossRevenueBGN,
        currency: 'BGN',
        note: currency !== 'BGN' ? `Перераховано з ${currency}` : undefined,
    });
    breakdown.push({
        section: 'selfemployed',
        label: `${statusLabel}: відрахування витрат (${useStd ? '25% стандарт' : 'фактичні'})`,
        amount: expenseDeductionBGN,
        base: grossRevenueBGN,
        rate: useStd ? STD_EXPENSE_PCT : undefined,
        currency: 'BGN',
    });
    breakdown.push({
        section: 'selfemployed',
        label: `${statusLabel}: оподатковувана база`,
        amount: taxBaseBGN,
        currency: 'BGN',
    });
    breakdown.push({
        section: 'tax',
        label: `ПДФО (${(pitRate * 100).toFixed(0)}%)`,
        amount: pitBGN,
        base: taxBaseBGN,
        rate: pitRate,
        currency: 'BGN',
    });
    breakdown.push({
        section: 'social',
        label: 'Внески - пенсійні (ДОО + ДЗПО 22%)',
        amount: pensionBGN,
        base: socialAnnualBase,
        rate: SOC_PENSION,
        currency: 'BGN',
        note: `Місячна база: ${clampedMonthly.toFixed(0)} BGN (мін. ${thresholds.min}, макс. ${thresholds.max})`,
    });
    breakdown.push({
        section: 'social',
        label: 'Внески - медичні (НЗО 8%)',
        amount: healthBGN,
        base: socialAnnualBase,
        rate: SOC_HEALTH,
        currency: 'BGN',
    });
    breakdown.push({
        section: 'social',
        label: 'Внески - нещасний випадок (~0.7%)',
        amount: accidentBGN,
        base: socialAnnualBase,
        rate: SOC_ACCIDENT,
        currency: 'BGN',
    });
    breakdown.push({
        section: 'summary',
        label: 'Загальне до сплати',
        amount: finalTaxDue,
        currency: 'BGN',
        note: `ПДФО ${pitBGN.toFixed(2)} BGN + соціальні ${socialBGN.toFixed(2)} BGN`,
    });

    return {
        totalIncomeBGN: grossRevenueBGN,
        socialSecurityBGN: socialBGN,
        healthInsuranceBGN: healthBGN,
        totalTaxableIncomeBGN: taxBaseBGN,
        estimatedTaxBGN: pitBGN,
        taxPaidBGN: 0,
        remainingTaxBGN: pitBGN,
        overpayment: 0,
        currencyBreakdown: { [currency]: profile.selfEmployedRevenue || 0 },
        deductions: {
            children: 0, disability: 0, mortgage: 0,
            education: 0, voluntary: 0, donations: donationsDeductionBGN,
            renovation: 0, total: expenseDeductionBGN + donationsDeductionBGN,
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
