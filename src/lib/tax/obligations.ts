import { ObligationResult, ResidenceResult, TaxFacts, TaxProfile, RiskFlags } from './types';
import { getEffectiveWorkCountry } from './facts';
import { BG_TAX_CONFIG } from './countries/bg/config';
import { getCurrentLanguage } from '@/i18n/currentLanguage';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

export function determineObligations(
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

    // TR_1: Resident + Foreign Income
    if (residence.status === 'RESIDENT' && facts.hasForeignIncome) {
        reasons.push(l('Резиденти зобов\'язані декларувати дохід з усього світу.', 'Residents must declare worldwide income.'));

        // Check Source Rules for each foreign income
        profile.incomes.forEach(income => {
            if ((income.sourceCountry || '').toUpperCase() !== 'BG') {
                const workCountry = income.workCountry || getEffectiveWorkCountry(profile, income.date || '2024-01-01');
                if (!workCountry) {
                    risks.workCountryUndefined = true;
                } else if (workCountry !== income.sourceCountry) {
                    risks.sourceRuleNeedsVerification = true;
                }
            }
        });

        verdict = 'LIKELY_MUST_FILE';
        confidence = 'MEDIUM'; // Needs legal check usually
    }

    // TR_2: Local Untaxed (Freelance/Rent)
    const hasLocalUntaxed = profile.incomes.some(
        i => (i.sourceCountry || '').toUpperCase() === 'BG' &&
            ['FREELANCE', 'RENT', 'OTHER'].includes(i.category)
    );

    if (residence.status === 'RESIDENT' && hasLocalUntaxed) {
        reasons.push(l('Місцевий нетрудовий дохід (фріланс/оренда) підлягає декларуванню.', 'Local non-employment income (Freelance/Rent) must be declared.'));
        verdict = 'MUST_FILE';
        confidence = 'HIGH';

        // Map Annexes
        profile.incomes.forEach(i => {
            // Simplified mapping
            if (i.category === 'FREELANCE') annexes.add('Annex 3'); // Actually depends on activity, simplified here
            if (i.category === 'RENT') annexes.add('Annex 4');
        });
    }

    // TR_3: Loans
    const { givenTotal, receivedTotal, outstandingTotal } = profile.triggers.loans;
    const loanThreshold = BG_TAX_CONFIG.thresholds.loansDeclarable;
    if (givenTotal > loanThreshold || receivedTotal > loanThreshold || outstandingTotal > loanThreshold * 4) {
        risks.loanThresholdsExceeded = true; // Needs verification
        annexes.add('Annex 11');
        if (residence.status === 'RESIDENT') {
            reasons.push(l('Суми позик перевищують пороги декларування.', 'Loans exceed reporting thresholds.'));
            if (verdict !== 'MUST_FILE') verdict = 'LIKELY_MUST_FILE';
            confidence = 'MEDIUM';
        }
    }

    // TR_4: Assets
    if (profile.triggers.foreignShares || profile.triggers.foreignProperty) {
        if (residence.status === 'RESIDENT') {
            risks.foreignAssetDisclosure = true;
            annexes.add('Annex 8');
            reasons.push(l('Наявність іноземних акцій/нерухомості може вимагати декларування.', 'Ownership of foreign shares/property may require disclosure.'));
            if (verdict !== 'MUST_FILE') verdict = 'LIKELY_MUST_FILE';
            confidence = 'LOW'; // Complex rules
        }
    }

    // Employment Mappings
    if (profile.incomes.some(i => i.category === 'EMPLOYMENT')) {
        annexes.add('Annex 1');
        // If only local employment with equalization, might be NO_FILE
        // But checking if ONLY local employment is key
        if (residence.status === 'RESIDENT' && !facts.hasForeignIncome && !hasLocalUntaxed && annexes.size === 1) {
            // Check equalization logic (not fully implemented yet, assuming yes means no file needed)
            // Simplified:
            const allEqualized = profile.employers.length > 0 && profile.employers.every(e => e.isBgEmployer && e.didEqualization);
            if (allEqualized) {
                verdict = 'LIKELY_NO_FILE';
                confidence = 'HIGH';
                reasons.push(l('Лише місцевий трудовий дохід із щорічним вирівнюванням податку роботодавцем.', 'Only local employment income with year-end tax equalization performed.'));
            }
        }
    }

    // Default fallback
    if (verdict === 'UNCERTAIN') {
        reasons.push(l('Недостатньо підстав для однозначного висновку.', 'Insufficient triggers met for definitive result.'));
    }

    return {
        verdict,
        obligationConfidence: confidence,
        reasons,
        annexes: Array.from(annexes),
        riskFlags: risks
    };
}
