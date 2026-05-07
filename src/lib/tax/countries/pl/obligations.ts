// Poland Tax Obligations
import { ObligationResult, ResidenceResult, TaxFacts, TaxProfile, RiskFlags } from '../../types';
import { getEffectiveWorkCountry } from '../../facts';
import { PL_TAX_CONFIG } from './config';
import { getCurrentLanguage } from '@/i18n/currentLanguage';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

function determineMainPitForm(profile: TaxProfile, hasForeignIncome: boolean): 'PIT-28' | 'PIT-36' | 'PIT-37' {
    const regime = profile.taxRegime || 'PROGRESSIVE';
    const categories = new Set(profile.incomes.map(i => i.category));
    const hasBusinessLike = categories.has('BUSINESS') || categories.has('FREELANCE') || categories.has('OTHER');
    const hasEmploymentLike = categories.has('EMPLOYMENT') || categories.has('PENSION');

    if (regime === 'LUMP_SUM' && (categories.has('RENT') || hasBusinessLike)) {
        return 'PIT-28';
    }

    if (regime === 'FLAT_RATE' || hasBusinessLike || hasForeignIncome) {
        return 'PIT-36';
    }

    if (hasEmploymentLike) {
        return 'PIT-37';
    }

    return 'PIT-36';
}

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
    const mainPitForm = determineMainPitForm(profile, facts.hasForeignIncome);
    annexes.add(mainPitForm);

    // TR_1: Resident + Income above free amount (30,000 PLN)
    const FREE_AMOUNT = PL_TAX_CONFIG.thresholds.freeAmount;
    const totalIncome = profile.incomes.reduce((sum, i) => {
        const rate = (PL_TAX_CONFIG.exchangeRates as Record<string, number>)[i.currency || 'PLN'] || 1;
        const periodMultiplier = i.period === 'MONTH'
            ? Math.min(12, Math.max(1, i.monthsActive || 12))
            : 1;
        return sum + (i.grossAmount || 0) * periodMultiplier * rate;
    }, 0);

    if (residence.status === 'RESIDENT' && totalIncome > FREE_AMOUNT) {
        reasons.push(l(
            `Резидент з доходом (${totalIncome.toFixed(2)} PLN) вище суми вільної від оподаткування (${FREE_AMOUNT} PLN).`,
            `Resident with income (${totalIncome.toFixed(2)} PLN) above free amount (${FREE_AMOUNT} PLN).`
        ));
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
    }

    // TR_1b: Non-resident with taxable PL-source income
    const hasPolishSourceIncome = profile.incomes.some(i => (i.sourceCountry || '').toUpperCase() === 'PL');
    if (residence.status === 'NON_RESIDENT' && hasPolishSourceIncome) {
        reasons.push(l(
            'Нерезидент з доходами з польських джерел може бути зобовʼязаний подати декларацію в Польщі.',
            'Non-resident with Polish-source income may need to file in Poland.'
        ));
        if (verdict !== 'MUST_FILE') verdict = 'LIKELY_MUST_FILE';
        confidence = 'MEDIUM';
    }

    // TR_2: Multiple sources of income
    if (profile.incomes.length > 1) {
        if (residence.status === 'RESIDENT') {
            reasons.push(l(
                'Кілька джерел доходу вимагають подання декларації.',
                'Multiple sources of income require filing.'
            ));
            verdict = 'MUST_FILE';
            confidence = 'HIGH';
        }
    }

    // TR_3: Local Untaxed (Freelance/Business/Rent)
    const hasLocalUntaxed = profile.incomes.some(i =>
        (i.sourceCountry || '').toUpperCase() === 'PL' &&
        ['FREELANCE', 'BUSINESS', 'RENT', 'OTHER'].includes(i.category)
    );

    if (residence.status === 'RESIDENT' && hasLocalUntaxed) {
        reasons.push(l(
            'Місцевий дохід не від трудових відносин (фріланс/бізнес/оренда) підлягає декларуванню.',
            'Local non-employment income (Freelance/Business/Rent) must be declared.'
        ));
        verdict = 'MUST_FILE';
        confidence = 'HIGH';

        // Map Annexes
        profile.incomes.forEach(i => {
            if (i.category === 'EMPLOYMENT') annexes.add('PIT-11');
            if (i.category === 'FREELANCE') annexes.add('PIT-8C');
            if (i.category === 'BUSINESS') annexes.add('PIT-36');
            if (i.category === 'RENT') annexes.add('PIT-28');
        });
    }

    // TR_3b: Joint filing mode usually requires return submission.
    if (residence.status === 'RESIDENT' && profile.filingMode === 'JOINT_SPOUSE') {
        reasons.push(l(
            'Обрано спільне подання з подружжям; річна декларація є обовʼязковою.',
            'Joint filing selected; annual return is required.'
        ));
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
    }

    // Compatibility checks between filing mode and tax regime.
    if ((profile.taxRegime === 'LUMP_SUM' || profile.taxRegime === 'FLAT_RATE') &&
        (profile.filingMode === 'JOINT_SPOUSE' || profile.filingMode === 'SINGLE_PARENT')) {
        risks.brokenResidencyLogic = true;
        reasons.push(l(
            'Обраний режим подання може бути несумісним з поточним режимом оподаткування. Перевірте форму PIT та правила.',
            'Selected filing mode may be incompatible with current tax regime. Review PIT form/rules.'
        ));
        if (verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'LOW';
        }
    }

    // TR_4: Foreign Income
    if (residence.status === 'RESIDENT' && facts.hasForeignIncome) {
        reasons.push(l(
            'Резиденти зобовʼязані декларувати доходи з усього світу.',
            'Residents must declare worldwide income.'
        ));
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
            reasons.push(l(
                'Суми позик перевищують пороги для декларування.',
                'Loans exceed reporting thresholds.'
            ));
            if (verdict !== 'MUST_FILE') verdict = 'LIKELY_MUST_FILE';
            confidence = 'MEDIUM';
        }
    }

    // TR_6: Assets
    if (profile.triggers.foreignShares || profile.triggers.foreignProperty) {
        if (residence.status === 'RESIDENT') {
            risks.foreignAssetDisclosure = true;
            reasons.push(l(
                'Наявність іноземних акцій/нерухомості може вимагати розкриття інформації.',
                'Ownership of foreign shares/property may require disclosure.'
            ));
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
            profile.employers.every(e => ((e.country || '').toUpperCase() === 'PL' || e.isPlEmployer) && e.didEqualization);
        if (allEqualized) {
            verdict = 'LIKELY_NO_FILE';
            confidence = 'HIGH';
            reasons.push(l(
                'Лише місцевий дохід від трудових відносин з утриманим податком, дохід нижче суми вільної від оподаткування.',
                'Only local employment income with tax withheld, income below free amount.'
            ));
        }
    }

    // Default fallback
    if (verdict === 'UNCERTAIN') {
        reasons.push(l(
            'Недостатньо підстав для однозначного висновку.',
            'Insufficient triggers met for definitive result.'
        ));
    }

    return {
        verdict,
        obligationConfidence: confidence,
        reasons,
        annexes: Array.from(annexes),
        riskFlags: risks
    };
}
