import { ObligationResult, ResidenceResult, RiskFlags, TaxFacts, TaxProfile } from '../../types';
import { DE_TAX_CONFIG } from './config';

const LOCAL_DECLARABLE_CATEGORIES = ['BUSINESS', 'FREELANCE', 'RENT', 'ROYALTY', 'PROPERTY_SALE', 'OTHER'];

export function determineObligationsDE(
    profile: TaxProfile,
    facts: TaxFacts,
    residence: ResidenceResult
): ObligationResult {
    const reasons: string[] = [];
    const annexes = new Set<string>();
    const risks: RiskFlags = {
        sourceRuleNeedsVerification: false,
        loanThresholdsExceeded: false,
        foreignAssetDisclosure: false,
        workCountryUndefined: false,
        brokenResidencyLogic: false
    };

    let verdict: 'MUST_FILE' | 'LIKELY_MUST_FILE' | 'LIKELY_NO_FILE' | 'UNCERTAIN' = 'UNCERTAIN';
    let confidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';

    const localCountryCode = 'DE';
    const hasLocalSourceIncome = profile.incomes.some((i) => (i.sourceCountry || '').toUpperCase() === localCountryCode);
    const hasLocalUntaxed = profile.incomes.some((i) =>
        (i.sourceCountry || '').toUpperCase() === localCountryCode && LOCAL_DECLARABLE_CATEGORIES.includes(i.category)
    );
    const totalIncome = profile.incomes.reduce((sum, i) => {
        const amount = i.grossAmount || 0;
        const periodMultiplier = i.period === 'MONTH'
            ? Math.min(12, Math.max(1, i.monthsActive || 12))
            : 1;
        return sum + amount * periodMultiplier;
    }, 0);

    if (residence.status === 'RESIDENT' && facts.hasForeignIncome) {
        reasons.push('German residents are generally taxed on worldwide income.');
        verdict = 'LIKELY_MUST_FILE';
        confidence = 'MEDIUM';
        annexes.add(DE_TAX_CONFIG.forms.annualReturn);
    }

    if (residence.status === 'RESIDENT' && hasLocalUntaxed) {
        reasons.push('Resident with local non-wage income should file an annual return.');
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
        annexes.add(DE_TAX_CONFIG.forms.annualReturn);
    }

    if (residence.status === 'NON_RESIDENT' && hasLocalSourceIncome) {
        reasons.push('Non-resident with German-source income may have a limited tax filing obligation.');
        if (verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'MEDIUM';
        }
        annexes.add(DE_TAX_CONFIG.forms.annualReturn);
    }

    if (residence.status === 'NON_RESIDENT' && !hasLocalSourceIncome) {
        reasons.push('Non-resident without German-source income is usually not required to file in Germany.');
        verdict = 'LIKELY_NO_FILE';
        confidence = 'HIGH';
    }

    const onlyLocalEmploymentWithWithholding = profile.incomes.length > 0 && profile.incomes.every((income) =>
        income.category === 'EMPLOYMENT' &&
        (income.sourceCountry || '').toUpperCase() === localCountryCode &&
        (income.taxWithheld || 0) > 0
    );

    if (residence.status === 'RESIDENT' && onlyLocalEmploymentWithWithholding && !facts.hasForeignIncome && !hasLocalUntaxed) {
        reasons.push('Only local payroll income with withholding may reduce filing requirement, subject to local payroll setup.');
        if (totalIncome <= DE_TAX_CONFIG.thresholds.basicAllowance) {
            verdict = 'LIKELY_NO_FILE';
            confidence = 'MEDIUM';
        } else if (verdict === 'UNCERTAIN') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'LOW';
        }
    }

    // German tax law has no general "loan reporting threshold" comparable to the PL/BG
    // rules — private loans are not income-tax events. Skipping that risk-flag here.

    if (profile.triggers.foreignShares || profile.triggers.foreignProperty) {
        risks.foreignAssetDisclosure = true;
        if (residence.status === 'RESIDENT' && verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'LOW';
            reasons.push('Foreign assets may require additional disclosure for residents.');
        }
    }

    // §46 Abs. 2 Nr. 1 EStG — total Lohnersatzleistungen subject to Progressionsvorbehalt
    // > 410 EUR triggers mandatory filing. Aggregates ALG I, Krankengeld, Elterngeld,
    // Kurzarbeitergeld, Mutterschaftsgeld — any of these on its own can trip the threshold.
    const alg1 = profile.governmentBenefits?.alg1Amount || 0;
    const lohnersatzTotal = alg1
        + (profile.deKrankengeld || 0)
        + (profile.deElterngeld || 0)
        + (profile.deKurzarbeitergeld || 0)
        + (profile.deMutterschaftsgeld || 0);
    if (lohnersatzTotal > 410) {
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
        reasons.push(`Total Lohnersatzleistungen (${lohnersatzTotal.toFixed(0)} EUR — ALG I, Krankengeld, Elterngeld, Kurzarbeitergeld, Mutterschaftsgeld) exceed 410 EUR — mandatory filing under §46 Abs. 2 Nr. 1 EStG (Progressionsvorbehalt).`);
        annexes.add(DE_TAX_CONFIG.forms.annualReturn);
    } else if (lohnersatzTotal > 0) {
        if (verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'MEDIUM';
        }
        reasons.push(`Received Lohnersatzleistungen (${lohnersatzTotal.toFixed(0)} EUR). Amount ≤ 410 EUR but may still require filing if combined income exceeds Grundfreibetrag.`);
        annexes.add(DE_TAX_CONFIG.forms.annualReturn);
    }

    if (verdict === 'UNCERTAIN') {
        reasons.push('Not enough decisive indicators to determine filing obligation automatically.');
    }

    return {
        verdict,
        obligationConfidence: confidence,
        reasons,
        annexes: Array.from(annexes),
        riskFlags: risks
    };
}
