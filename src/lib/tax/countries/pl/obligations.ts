// Poland Tax Obligations
import { ObligationResult, ResidenceResult, TaxFacts, TaxProfile, RiskFlags } from '../../types';
import { getEffectiveWorkCountry } from '../../facts';
import { PL_TAX_CONFIG } from './config';

/**
 * Determine tax filing obligations for Poland
 */
export function determineObligationsPL(
    profile: TaxProfile,
    facts: TaxFacts,
    residence: ResidenceResult
): ObligationResult {
    const reasons: string[] = [];
    const annexes: Set<string> = new Set();
    const risks: RiskFlags = {
        sourceRuleNeedsVerification: false,
        loanThresholdsExceeded: false,
        foreignAssetDisclosure: false,
        workCountryUndefined: false,
        brokenResidencyLogic: false
    };

    let verdict: 'MUST_FILE' | 'LIKELY_MUST_FILE' | 'LIKELY_NO_FILE' | 'UNCERTAIN' = 'UNCERTAIN';
    let confidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';

    // 1. Evaluate Income & Triggers

    // TR_1: Resident + Income above free amount (30,000 PLN)
    const FREE_AMOUNT = PL_TAX_CONFIG.thresholds.freeAmount;
    const totalIncome = profile.incomes.reduce((sum, i) => {
        const rate = PL_TAX_CONFIG.exchangeRates[i.currency || 'EUR'] || 4.30;
        return sum + (i.grossAmount || 0) * rate;
    }, 0);

    if (residence.status === 'RESIDENT' && totalIncome > FREE_AMOUNT) {
        reasons.push(`Resident with income (${totalIncome.toFixed(2)} PLN) above free amount (${FREE_AMOUNT} PLN).`);
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
    }

    // TR_2: Multiple sources of income
    if (profile.incomes.length > 1) {
        if (residence.status === 'RESIDENT') {
            reasons.push('Multiple sources of income require filing.');
            verdict = 'MUST_FILE';
            confidence = 'HIGH';
        }
    }

    // TR_3: Local Untaxed (Freelance/Business/Rent)
    const hasLocalUntaxed = profile.incomes.some(
        i => (i.sourceCountry === 'PL' || i.sourceCountry === 'Poland') &&
            ['FREELANCE', 'BUSINESS', 'RENT', 'OTHER'].includes(i.category)
    );

    if (residence.status === 'RESIDENT' && hasLocalUntaxed) {
        reasons.push('Local non-employment income (Freelance/Business/Rent) must be declared.');
        verdict = 'MUST_FILE';
        confidence = 'HIGH';

        // Map Annexes
        profile.incomes.forEach(i => {
            if (i.category === 'EMPLOYMENT') annexes.add('PIT-11');
            if (i.category === 'FREELANCE') annexes.add('PIT-8C');
            if (i.category === 'BUSINESS') annexes.add('PIT-40');
            if (i.category === 'RENT') annexes.add('PIT-38');
        });
    }

    // TR_4: Foreign Income
    if (residence.status === 'RESIDENT' && facts.hasForeignIncome) {
        reasons.push('Residents must declare worldwide income.');
        verdict = 'LIKELY_MUST_FILE';
        confidence = 'MEDIUM';

        profile.incomes.forEach(income => {
            if (income.sourceCountry !== 'PL') {
                const workCountry = income.workCountry || getEffectiveWorkCountry(profile, income.date || '2024-01-01');
                if (!workCountry) {
                    risks.workCountryUndefined = true;
                } else if (workCountry !== income.sourceCountry) {
                    risks.sourceRuleNeedsVerification = true;
                }
            }
        });
    }

    // TR_5: Loans
    const { givenTotal, receivedTotal, outstandingTotal } = profile.triggers.loans;
    const loanThreshold = PL_TAX_CONFIG.thresholds.loansDeclarable;
    if (givenTotal > loanThreshold || receivedTotal > loanThreshold || outstandingTotal > loanThreshold * 4) {
        risks.loanThresholdsExceeded = true;
        if (residence.status === 'RESIDENT') {
            reasons.push('Loans exceed reporting thresholds.');
            if (verdict !== 'MUST_FILE') verdict = 'LIKELY_MUST_FILE';
            confidence = 'MEDIUM';
        }
    }

    // TR_6: Assets
    if (profile.triggers.foreignShares || profile.triggers.foreignProperty) {
        if (residence.status === 'RESIDENT') {
            risks.foreignAssetDisclosure = true;
            reasons.push('Ownership of foreign shares/property may require disclosure.');
            if (verdict !== 'MUST_FILE') verdict = 'LIKELY_MUST_FILE';
            confidence = 'LOW';
        }
    }

    // TR_7: Only employment with tax withheld
    if (profile.incomes.length === 1 && 
        profile.incomes[0].category === 'EMPLOYMENT' &&
        profile.incomes[0].sourceCountry === 'PL' &&
        profile.incomes[0].taxWithheld > 0 &&
        totalIncome <= FREE_AMOUNT) {
        const allEqualized = profile.employers.length > 0 && 
            profile.employers.every(e => e.isBgEmployer && e.didEqualization); // TODO: Change to PL
        if (allEqualized) {
            verdict = 'LIKELY_NO_FILE';
            confidence = 'HIGH';
            reasons.push('Only local employment income with tax withheld, income below free amount.');
        }
    }

    // Default fallback
    if (verdict === 'UNCERTAIN') {
        reasons.push('Insufficient triggers met for definitive result.');
    }

    return {
        verdict,
        obligationConfidence: confidence,
        reasons,
        annexes: Array.from(annexes),
        riskFlags: risks
    };
}
