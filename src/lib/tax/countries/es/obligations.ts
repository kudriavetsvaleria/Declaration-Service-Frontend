import { ObligationResult, ResidenceResult, RiskFlags, TaxFacts, TaxProfile } from '../../types';

const LOCAL_DECLARABLE_CATEGORIES = ['BUSINESS', 'FREELANCE', 'RENT', 'ROYALTY', 'PROPERTY_SALE', 'OTHER'];

export function determineObligationsES(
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

    const localCountryCode = 'ES';
    const hasLocalSourceIncome = profile.incomes.some((i) => (i.sourceCountry || '').toUpperCase() === localCountryCode);
    const hasLocalUntaxed = profile.incomes.some((i) =>
        (i.sourceCountry || '').toUpperCase() === localCountryCode && LOCAL_DECLARABLE_CATEGORIES.includes(i.category)
    );
    const hasMultiplePayers = profile.incomes.filter((i) => i.category === 'EMPLOYMENT').length > 1;

    if (residence.status === 'RESIDENT' && facts.hasForeignIncome) {
        reasons.push('Spanish residents are generally taxed on worldwide income.');
        verdict = 'LIKELY_MUST_FILE';
        confidence = 'MEDIUM';
        annexes.add('Modelo 100');
    }

    if (residence.status === 'RESIDENT' && hasLocalUntaxed) {
        reasons.push('Resident with local non-wage income should file annual return.');
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
        annexes.add('Modelo 100');
    }

    if (residence.status === 'RESIDENT' && hasMultiplePayers) {
        reasons.push('Multiple income payers can create filing obligation under Spanish PIT rules.');
        if (verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'MEDIUM';
        }
        annexes.add('Modelo 100');
    }

    if (residence.status === 'NON_RESIDENT' && hasLocalSourceIncome) {
        reasons.push('Non-resident with Spain-source income is generally taxable under NRIT.');
        if (verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'MEDIUM';
        }
        annexes.add('Modelo 210');
    }

    if (residence.status === 'NON_RESIDENT' && !hasLocalSourceIncome) {
        reasons.push('Non-resident without Spain-source income usually has no filing obligation in Spain.');
        verdict = 'LIKELY_NO_FILE';
        confidence = 'HIGH';
    }

    if ((profile.triggers.foreignShares || profile.triggers.foreignProperty) && residence.status === 'RESIDENT') {
        risks.foreignAssetDisclosure = true;
        if (verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'LOW';
        }
        reasons.push('Foreign asset holdings may require additional resident disclosures.');
    }

    // SEPE desempleo is taxable income — always triggers Modelo 100 filing obligation
    const sepeAmount = profile.governmentBenefits?.sepeAmount || 0;
    if (sepeAmount > 0) {
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
        reasons.push(`Received SEPE unemployment benefit (${sepeAmount.toFixed(0)} EUR) — taxable IRPF income, Modelo 100 filing is mandatory.`);
        annexes.add('Modelo 100');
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
