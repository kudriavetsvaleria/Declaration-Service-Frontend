import { ObligationResult, ResidenceResult, RiskFlags, TaxFacts, TaxProfile } from '../../types';
import { FR_TAX_CONFIG } from './config';

const LOCAL_DECLARABLE_CATEGORIES = ['BUSINESS', 'FREELANCE', 'RENT', 'ROYALTY', 'PROPERTY_SALE', 'OTHER'];

export function determineObligationsFR(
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

    const localCountryCode = 'FR';
    const hasLocalSourceIncome = profile.incomes.some((i) => (i.sourceCountry || '').toUpperCase() === localCountryCode);
    const hasLocalUntaxed = profile.incomes.some((i) =>
        (i.sourceCountry || '').toUpperCase() === localCountryCode && LOCAL_DECLARABLE_CATEGORIES.includes(i.category)
    );

    if (residence.status === 'RESIDENT' && (facts.hasForeignIncome || profile.incomes.length > 0)) {
        reasons.push('French residents are generally expected to report annual worldwide income.');
        verdict = 'LIKELY_MUST_FILE';
        confidence = 'MEDIUM';
        annexes.add(FR_TAX_CONFIG.forms.annualReturn);
    }

    if (residence.status === 'RESIDENT' && hasLocalUntaxed) {
        reasons.push('Resident with local non-wage income should file annual return.');
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
        annexes.add(FR_TAX_CONFIG.forms.annualReturn);
    }

    if (residence.status === 'NON_RESIDENT' && hasLocalSourceIncome) {
        reasons.push('Non-resident with France-source income is usually subject to filing/withholding checks.');
        if (verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'MEDIUM';
        }
        annexes.add(FR_TAX_CONFIG.forms.annualReturn);
    }

    if (residence.status === 'NON_RESIDENT' && !hasLocalSourceIncome) {
        reasons.push('Non-resident without France-source income usually has no French filing obligation.');
        verdict = 'LIKELY_NO_FILE';
        confidence = 'HIGH';
    }

    const loanThreshold = FR_TAX_CONFIG.thresholds.loansDeclarable;
    const { givenTotal, receivedTotal, outstandingTotal } = profile.triggers.loans;
    if (givenTotal > loanThreshold || receivedTotal > loanThreshold || outstandingTotal > loanThreshold * 4) {
        risks.loanThresholdsExceeded = true;
        if (residence.status === 'RESIDENT' && verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'LOW';
            reasons.push('Large loan transactions can trigger additional reporting checks.');
        }
    }

    if (profile.triggers.foreignShares || profile.triggers.foreignProperty) {
        risks.foreignAssetDisclosure = true;
        if (residence.status === 'RESIDENT' && verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'LOW';
            reasons.push('Foreign assets may require additional declaration by residents.');
        }
    }

    // ARE (France Travail unemployment benefit) is taxable income — triggers filing obligation
    const areAmount = profile.governmentBenefits?.areAmount || 0;
    if (areAmount > 0 && residence.status === 'RESIDENT') {
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
        reasons.push(`Received ARE unemployment benefit (${areAmount.toFixed(0)} EUR) — taxable income subject to income tax, filing mandatory.`);
        annexes.add(FR_TAX_CONFIG.forms.annualReturn);
    }

    // France-Ukraine tax treaty: signed but NOT ratified by France — legally not in force.
    // Ukrainian residents in France may face double taxation with no treaty-based relief.
    const hasUkraineSourceIncome = profile.incomes.some(i => (i.sourceCountry || '').toUpperCase() === 'UA');
    if (hasUkraineSourceIncome && residence.status === 'RESIDENT') {
        risks.sourceRuleNeedsVerification = true;
        reasons.push(
            'Warning: the France-Ukraine tax treaty has been signed but is NOT yet ratified by France and carries no legal force. ' +
            'Ukrainian-source income may be taxed in both countries without treaty relief. ' +
            'Consult a tax professional (conseiller fiscal) regarding available unilateral exemptions under French domestic law.'
        );
        if (verdict === 'LIKELY_NO_FILE') verdict = 'UNCERTAIN';
        confidence = 'LOW';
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
