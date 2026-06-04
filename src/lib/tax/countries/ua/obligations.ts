import { ObligationResult, ResidenceResult, RiskFlags, TaxFacts, TaxProfile } from '../../types';
import { UA_TAX_CONFIG } from './config';

const NON_AGENT_LIKE_CATEGORIES = ['FREELANCE', 'BUSINESS', 'RENT', 'ROYALTY', 'PROPERTY_SALE', 'OTHER'];

function hasLocalSourceIncome(profile: TaxProfile): boolean {
    return profile.incomes.some((income) => (income.sourceCountry || '').toUpperCase() === 'UA');
}

function hasForeignIncome(profile: TaxProfile): boolean {
    return profile.incomes.some((income) => (income.sourceCountry || '').toUpperCase() !== 'UA');
}

export function determineObligationsUA(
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

    const hasUaSource = hasLocalSourceIncome(profile);
    const hasNonAgentLikeIncome = profile.incomes.some((i) => NON_AGENT_LIKE_CATEGORIES.includes(i.category));
    const hasInvestmentIncome = profile.incomes.some((i) => ['DIVIDEND', 'INTEREST', 'PROPERTY_SALE'].includes(i.category));
    const hasForeign = hasForeignIncome(profile) || facts.hasForeignIncome;

    // Спадщина/подарунки від не першого ступеня → обов'язкова декларація (ст. 174.3 ПКУ)
    const hasTaxableInheritance = (profile.ukraineInheritance?.items ?? [])
        .some((i) => i.relationshipType !== 'FIRST_DEGREE');

    if (residence.status === 'RESIDENT' && hasForeign) {
        reasons.push('Ukraine residents are generally taxed on worldwide income; foreign income typically triggers annual declaration.');
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
        annexes.add(UA_TAX_CONFIG.forms.annualReturn);
    }

    if (hasTaxableInheritance) {
        reasons.push('Отримання спадщини або подарунку від осіб, що не є першим ступенем споріднення, вимагає подачі декларації та сплати ПДФО і ВЗ (ст. 174 ПКУ).');
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
        annexes.add(UA_TAX_CONFIG.forms.annualReturn);
    }

    if (residence.status === 'RESIDENT' && (hasNonAgentLikeIncome || hasInvestmentIncome)) {
        reasons.push('Income outside pure payroll withholding (business/rent/investments) usually requires annual declaration in Ukraine.');
        verdict = 'MUST_FILE';
        confidence = 'HIGH';
        annexes.add(UA_TAX_CONFIG.forms.annualReturn);
    }

    if (residence.status === 'NON_RESIDENT' && hasUaSource) {
        reasons.push('Non-resident with Ukrainian-source income can have a filing obligation in Ukraine.');
        if (verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'MEDIUM';
        }
        annexes.add(UA_TAX_CONFIG.forms.annualReturn);
    }

    if (residence.status === 'NON_RESIDENT' && !hasUaSource) {
        reasons.push('Non-resident without Ukrainian-source income is typically not required to file in Ukraine.');
        verdict = 'LIKELY_NO_FILE';
        confidence = 'HIGH';
    }

    const onlyUaEmploymentWithholding = profile.incomes.length > 0 && profile.incomes.every((income) =>
        income.category === 'EMPLOYMENT' &&
        (income.sourceCountry || '').toUpperCase() === 'UA' &&
        (income.taxWithheld || 0) > 0
    );

    const hasTaxCreditIntent =
        profile.deductions.education.hasEducationExpenses ||
        profile.deductions.donations.length > 0 ||
        profile.deductions.voluntaryContributions.pension > 0 ||
        profile.deductions.voluntaryContributions.health > 0;

    if (residence.status === 'RESIDENT' && onlyUaEmploymentWithholding && !hasForeign && !hasNonAgentLikeIncome) {
        reasons.push('Only Ukrainian payroll income with withholding can mean no mandatory filing, unless claiming tax credit.');
        if (hasTaxCreditIntent) {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'MEDIUM';
            reasons.push('Tax credit claims are typically made via annual declaration filing.');
            annexes.add(UA_TAX_CONFIG.forms.annualReturn);
        } else if (verdict === 'UNCERTAIN') {
            verdict = 'LIKELY_NO_FILE';
            confidence = 'MEDIUM';
        }
    }

    const loanThreshold = UA_TAX_CONFIG.thresholds.loansDeclarable;
    const { givenTotal, receivedTotal, outstandingTotal } = profile.triggers.loans;
    if (givenTotal > loanThreshold || receivedTotal > loanThreshold || outstandingTotal > loanThreshold * 3) {
        risks.loanThresholdsExceeded = true;
        if (residence.status !== 'NON_RESIDENT' && verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'LOW';
            reasons.push('Large loan operations can require additional reporting and source-of-funds review.');
        }
    }

    if (profile.triggers.foreignShares || profile.triggers.foreignProperty) {
        risks.foreignAssetDisclosure = true;
        if (residence.status === 'RESIDENT' && verdict !== 'MUST_FILE') {
            verdict = 'LIKELY_MUST_FILE';
            confidence = 'LOW';
            reasons.push('Foreign assets may need disclosure in annual declaration for Ukrainian residents.');
        }
    }

    if (profile.hasWorkLocationMismatch && profile.workPeriods.some((p) => !(p.country || '').trim())) {
        risks.workCountryUndefined = true;
        risks.sourceRuleNeedsVerification = true;
        reasons.push('Work-country mismatch has incomplete country data; source taxation needs manual review.');
    }

    if (verdict === 'UNCERTAIN') {
        reasons.push('Insufficient decisive indicators for a deterministic filing verdict.');
    }

    return {
        verdict,
        obligationConfidence: confidence,
        reasons,
        annexes: Array.from(annexes),
        riskFlags: risks
    };
}
