import { TaxProfile } from '../tax/types';
import { StepId, WizardStepConfig, StepStatus, WizardNodeDisplay } from './types';
import { getCountryTaxSystem } from '../tax/core/country-registry';

function isPolandProfile(profile: TaxProfile): boolean {
    return (profile.residencePeriods[0]?.country || '').toUpperCase() === 'PL';
}

function isPlFilingModeCompatible(profile: TaxProfile): boolean {
    if (!isPolandProfile(profile)) return true;
    const regime = profile.taxRegime || 'PROGRESSIVE';
    const mode = profile.filingMode || 'INDIVIDUAL';
    if (regime === 'LUMP_SUM' || regime === 'FLAT_RATE') {
        return mode === 'INDIVIDUAL';
    }
    return true;
}

function isPlCategoryAllowedByRegime(profile: TaxProfile, category: string): boolean {
    if (!isPolandProfile(profile)) return true;
    const regime = profile.taxRegime || 'PROGRESSIVE';
    // The chosen tax regime (LUMP_SUM ryczałt / FLAT_RATE liniowy) applies to
    // business/self-employment income only. Employment, pension, royalty,
    // dividends/interest/rent/property — taxed under their own rules and may
    // coexist with any business regime.
    const alwaysAllowed = ['EMPLOYMENT', 'PENSION', 'ROYALTY', 'RENT', 'DIVIDEND', 'INTEREST', 'PROPERTY_SALE', 'OTHER'];
    if (alwaysAllowed.includes(category)) return true;
    if (regime === 'LUMP_SUM' || regime === 'FLAT_RATE') {
        return ['BUSINESS', 'FREELANCE'].includes(category);
    }
    return true;
}

/**
 * Ryczałt (LUMP_SUM) and liniowy (FLAT_RATE) are entrepreneur-only regimes
 * in Poland — they are available only to JDG sole proprietors. A user who
 * declares they are not an entrepreneur (selfEmployedStatus = NONE / undefined)
 * cannot legally choose them.
 */
function isPlRegimeCompatibleWithStatus(profile: TaxProfile): boolean {
    if (!isPolandProfile(profile)) return true;
    const regime = profile.taxRegime || 'PROGRESSIVE';
    if (regime !== 'LUMP_SUM' && regime !== 'FLAT_RATE') return true;
    return profile.selfEmployedStatus === 'JDG';
}

// Get wizard groups based on country
export function getWizardGroups(profile: TaxProfile) {
    // If no country selected, return only the country selection step
    if (profile.residencePeriods.length === 0 || !profile.residencePeriods[0]?.country) {
        return [{
            id: 'residence',
            title: 'Residence',
            steps: ['residence_country'] as StepId[]
        }];
    }
    
    const countryCode = profile.residencePeriods[0].country;
    try {
        const taxSystem = getCountryTaxSystem(countryCode);
        return taxSystem.getWizardGroups();
    } catch {
        // Module not yet loaded (async preload in progress) — return static fallback
        return WIZARD_GROUPS;
    }
}

// Fallback static structure for backward compatibility
export const WIZARD_GROUPS = [
    {
        id: 'residence',
        title: 'Residence',
        steps: ['residence_country', 'residence_status', 'residence_year', 'residence_dates', 'work_mismatch_check', 'work_mismatch_details', 'residence_vital_interests'] as StepId[]
    },
    {
        id: 'income',
        title: 'Income',
        steps: ['income_list', 'assets_ukraine', 'social_insurance', 'financial_assistance'] as StepId[]
    },
    {
        id: 'deductions',
        title: 'Deductions & Credits',
        steps: [
            'deductions_credits',
            'deductions_fop',
            'deductions_children',
            'deductions_disability',
            'deductions_mortgage',
            'deductions_education',
            'deductions_voluntary',
            'deductions_donations',
            'deductions_renovation'
        ] as StepId[]
    },
    {
        id: 'summary',
        title: 'Summary',
        steps: ['summary'] as StepId[]
    }
];

export const STEP_CONFIG: Record<StepId, WizardStepConfig> = {
    'residence_country': { id: 'residence_country', title: 'Tax Residence Country' },
    'residence_status': { id: 'residence_status', title: 'Residence Status' },
    'residence_year': { id: 'residence_year', title: 'Tax Year' },
    'residence_dates': { id: 'residence_dates', title: 'Periods of Stay' },
    'work_mismatch_check': { id: 'work_mismatch_check', title: 'Work Location' },
    'work_mismatch_details': { id: 'work_mismatch_details', title: 'Work Abroad Details' },
    'residence_vital_interests': { id: 'residence_vital_interests', title: 'Vital Interests' },
    'tax_class': { id: 'tax_class', title: 'Tax Class' },
    'tax_regime': { id: 'tax_regime', title: 'Tax Regime' },
    'income_intro': { id: 'income_intro', title: 'Income Overview' },
    'income_list': { id: 'income_list', title: 'Income Sources' },
    'income_inheritance': { id: 'income_inheritance', title: 'Inheritance & Gifts' },
    'assets_ukraine': { id: 'assets_ukraine', title: 'Foreign Assets Context' },
    'social_insurance': { id: 'social_insurance', title: 'Social Insurance' },
    'financial_assistance': { id: 'financial_assistance', title: 'Benefits and Assistance' },
    'government_benefits': { id: 'government_benefits', title: 'Government Benefits' },
    'deductions_intro': { id: 'deductions_intro', title: 'Deductions Overview' },
    'deductions_credits': { id: 'deductions_credits', title: 'Credits and Assets' },
    'deductions_fop': { id: 'deductions_fop', title: 'ФОП' },
    'fop_group': { id: 'fop_group', title: 'Група ФОП' },
    'fop_financials': { id: 'fop_financials', title: 'Доходи ФОП' },
    'family_status': { id: 'family_status', title: 'Family Status' },
    'deductions_frais_professionnels': { id: 'deductions_frais_professionnels', title: 'Frais Réels' },
    'deductions_garde_enfants': { id: 'deductions_garde_enfants', title: 'Child Care Expenses' },
    'deductions_emploi_domicile': { id: 'deductions_emploi_domicile', title: 'Home Services' },
    'deductions_children': { id: 'deductions_children', title: 'Children Deductions' },
    'deductions_disability': { id: 'deductions_disability', title: 'Disability Deduction' },
    'deductions_mortgage': { id: 'deductions_mortgage', title: 'Mortgage Interest' },
    'deductions_education': { id: 'deductions_education', title: 'Education Expenses' },
    'deductions_voluntary': { id: 'deductions_voluntary', title: 'Voluntary Contributions' },
    'deductions_donations': { id: 'deductions_donations', title: 'Charitable Donations' },
    'deductions_renovation': { id: 'deductions_renovation', title: 'Home Renovation' },
    'selfemployed_gate': { id: 'selfemployed_gate', title: 'Самозайнятість' },
    'selfemployed_financials': { id: 'selfemployed_financials', title: 'Доходи самозайнятого' },
    'deductions_early_filing': { id: 'deductions_early_filing', title: 'Early Filing Discount' },
    'deductions_spouse': { id: 'deductions_spouse', title: 'Spouse Deduction' },
    'deductions_dependents': { id: 'deductions_dependents', title: 'Dependents Deduction' },
    'deductions_medical': { id: 'deductions_medical', title: 'Medical Expenses' },
    'deductions_internet': { id: 'deductions_internet', title: 'Internet Deduction' },
    'deductions_pension': { id: 'deductions_pension', title: 'Pension Contributions' },
    'summary': { id: 'summary', title: 'Final Review' },
    'de_commute': { id: 'de_commute', title: 'Commute' },
    'de_home_office': { id: 'de_home_office', title: 'Home Office' },
    'de_church_tax': { id: 'de_church_tax', title: 'Church Tax' },
    'de_spouse_income': { id: 'de_spouse_income', title: 'Spouse Income' },
    'de_childcare': { id: 'de_childcare', title: 'Childcare' },
    'de_household_services': { id: 'de_household_services', title: 'Household Services' },
};

// LOGIC: Validate if a step is complete/valid
export function isStepValid(stepId: StepId, profile: TaxProfile): boolean {
    switch (stepId) {
        case 'residence_country':
            // Country must be selected (or pending - applied on "Далі" in WizardShell)
            return (profile.residencePeriods.length > 0 && !!profile.residencePeriods[0]?.country)
                || !!profile.pendingResidenceCountry;
        case 'income_list':
            if (profile.residencePeriods.length === 0 || !profile.residencePeriods[0]?.country) return false;
            if (!isPlFilingModeCompatible(profile)) return false;
            if (!isPlRegimeCompatibleWithStatus(profile)) return false;
            if (!profile.incomes.every(i => isPlCategoryAllowedByRegime(profile, i.category))) return false;
            // Self-employed / FOP users declare income via dedicated fields, not income_list.
            // Consider the step "valid" (passable) if self-employed revenue is provided.
            if (
                (profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE' && (profile.selfEmployedRevenue ?? 0) > 0) ||
                (profile.entrepreneurStatus === 'FOP' && (profile.fopAnnualRevenue ?? 0) > 0)
            ) return true;
            return profile.incomes.length > 0 && profile.incomes.some(i => !!i.grossAmount && i.grossAmount > 0);

        case 'tax_regime':
            // Cannot move on with an entrepreneur-only regime if user is not JDG.
            // selfemployed_gate comes AFTER tax_regime in the PL flow, so user
            // can still set JDG on the next screen — but if they pick ryczałt
            // here we must not accept until they confirm JDG.
            return isPlRegimeCompatibleWithStatus(profile);

        case 'selfemployed_gate':
            // After selfemployed_gate the regime/status pair must be coherent.
            return isPlRegimeCompatibleWithStatus(profile);

        case 'family_status':
            // SINGLE_PARENT without children does not unlock any allowance.
            if (profile.filingMode === 'SINGLE_PARENT') {
                const kids = profile.deductions?.children?.length ?? 0;
                if (kids === 0) return false;
            }
            return true;

        default:
            // For other steps, check if country is selected first (required prerequisite)
            if (profile.residencePeriods.length === 0 || !profile.residencePeriods[0]?.country) {
                return false;
            }
            return true;
    }
}

// LOGIC: Determine if a step should be accessible/visible based on profile.
export function isStepRelevant(stepId: StepId, profile: TaxProfile): boolean {
    // CRITICAL: If country is not selected, only show the country selection step
    if (stepId !== 'residence_country' && (profile.residencePeriods.length === 0 || !profile.residencePeriods[0]?.country)) {
        return false;
    }
    
    // Use country-specific logic if available
    const countryCode = profile.residencePeriods[0]?.country || 'BG';
    try {
        const taxSystem = getCountryTaxSystem(countryCode);
        return taxSystem.isStepRelevant(stepId, profile);
    } catch {
        // Fallback to default logic
        switch (stepId) {
            case 'work_mismatch_details':
                return !!profile.hasWorkLocationMismatch;
            
            // Conditional deduction steps - only show if relevant
            case 'deductions_children':
                return true;
            case 'deductions_disability':
                return true;
            case 'deductions_mortgage':
                return true;
            case 'deductions_education':
                return true;
            case 'deductions_voluntary':
                return true;
            case 'deductions_donations':
                return true;
            case 'deductions_renovation':
                return true;
            case 'deductions_early_filing':
                return false;
            
            default:
                return true;
        }
    }
}

// LOGIC: Get the next step dynamically
export function getNextStep(currentStep: StepId, profile: TaxProfile): StepId | null {
    // If current step is not valid, don't allow progression
    if (!isStepValid(currentStep, profile)) {
        return null;
    }
    
    const groups = getWizardGroups(profile);
    const allSteps = groups.flatMap(g => g.steps) as StepId[];
    const currentIndex = allSteps.indexOf(currentStep);

    for (let i = currentIndex + 1; i < allSteps.length; i++) {
        const step = allSteps[i];
        if (isStepRelevant(step, profile)) {
            return step;
        }
    }
    return null;
}

// LOGIC: Get previous step dynamically
export function getPreviousStep(currentStep: StepId, profile: TaxProfile): StepId | null {
    const groups = getWizardGroups(profile);
    const allSteps = groups.flatMap(g => g.steps) as StepId[];
    const currentIndex = allSteps.indexOf(currentStep);

    for (let i = currentIndex - 1; i >= 0; i--) {
        const step = allSteps[i];
        if (isStepRelevant(step, profile)) {
            return step;
        }
    }
    return null;
}

// LOGIC: Calculate Tree Status for UI
export function getTreeNodes(currentStep: StepId, profile: TaxProfile, visitedSteps: StepId[] = []): WizardNodeDisplay[] {
    const nodes: WizardNodeDisplay[] = [];
    const groups = getWizardGroups(profile);
    const allSteps = groups.flatMap(g => g.steps) as StepId[];
    const currentIndex = allSteps.indexOf(currentStep);
    const visitedSet = new Set<StepId>(visitedSteps);
    visitedSet.add(currentStep);
    const immediateNext = getNextStep(currentStep, profile);

    allSteps.forEach((stepId, index) => {
        const relevant = isStepRelevant(stepId, profile);
        const visited = visitedSet.has(stepId);

        // Hide irrelevant steps entirely - even if previously visited.
        if (!relevant) return;

        const isAhead = visited && currentIndex >= 0 && index > currentIndex;
        // Red conflict: visited, relevant, but now invalid (e.g. missing required field)
        const hasConflict = visited && !isStepValid(stepId, profile);
        // Gray skipped: visited, valid, but sits ahead of current position (navigated back)
        const isSkipped = isAhead && !hasConflict;

        let status: StepStatus = 'locked';
        if (stepId === currentStep) {
            status = 'current';
        } else if (hasConflict) {
            status = 'conflict';
        } else if (isSkipped) {
            status = 'skipped';
        } else if (visited) {
            status = 'completed';
        } else if (relevant && immediateNext === stepId) {
            status = 'next';
        }

        nodes.push({
            id: stepId,
            title: STEP_CONFIG[stepId]?.title || stepId,
            status,
            depth: 0
        });
    });

    return nodes;
}
