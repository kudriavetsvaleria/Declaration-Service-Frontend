import { TaxProfile } from '../tax/types';
import { StepId, WizardStepConfig, StepStatus, WizardNodeDisplay } from './types';

// Define the static structure/order of steps for the TREE view.
export const WIZARD_GROUPS = [
    {
        id: 'residence',
        title: 'Residence',
        steps: ['residence_country', 'residence_status', 'residence_year', 'residence_dates', 'work_mismatch_check', 'work_mismatch_details', 'residence_vital_interests'] as StepId[]
    },
    {
        id: 'income',
        title: 'Income',
        steps: ['income_intro', 'income_list', 'assets_ukraine', 'social_insurance', 'financial_assistance'] as StepId[]
    },
    {
        id: 'deductions',
        title: 'Deductions & Credits',
        steps: [
            'deductions_health_insurance',
            'deductions_loans',
            'deductions_foreign_assets',
            'deductions_children',
            'deductions_disability',
            'deductions_mortgage',
            'deductions_education',
            'deductions_voluntary',
            'deductions_donations',
            'deductions_renovation',
            'deductions_early_filing'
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
    'income_intro': { id: 'income_intro', title: 'Income Sources' },
    'income_list': { id: 'income_list', title: 'Manage Income' },
    'assets_ukraine': { id: 'assets_ukraine', title: 'Assets in Ukraine' },
    'social_insurance': { id: 'social_insurance', title: 'Social Insurance' },
    'financial_assistance': { id: 'financial_assistance', title: 'Financial Assistance' },
    'deductions_health_insurance': { id: 'deductions_health_insurance', title: 'Health Insurance' },
    'deductions_loans': { id: 'deductions_loans', title: 'Loans' },
    'deductions_foreign_assets': { id: 'deductions_foreign_assets', title: 'Foreign Assets' },
    'deductions_children': { id: 'deductions_children', title: 'Children Deductions' },
    'deductions_disability': { id: 'deductions_disability', title: 'Disability Deduction' },
    'deductions_mortgage': { id: 'deductions_mortgage', title: 'Mortgage Interest' },
    'deductions_education': { id: 'deductions_education', title: 'Education Expenses' },
    'deductions_voluntary': { id: 'deductions_voluntary', title: 'Voluntary Contributions' },
    'deductions_donations': { id: 'deductions_donations', title: 'Charitable Donations' },
    'deductions_renovation': { id: 'deductions_renovation', title: 'Home Renovation' },
    'deductions_early_filing': { id: 'deductions_early_filing', title: 'Early Filing Discount' },
    'summary': { id: 'summary', title: 'Final Review' }
};

// LOGIC: Determine if a step should be accessible/visible based on profile.
export function isStepRelevant(stepId: StepId, profile: TaxProfile): boolean {
    switch (stepId) {
        case 'work_mismatch_details':
            return !!profile.hasWorkLocationMismatch;
        
        // Conditional deduction steps - only show if relevant
        case 'deductions_children':
            // Always show - user can skip if no children
            return true;
        case 'deductions_disability':
            // Always show - user can skip if no disability
            return true;
        case 'deductions_mortgage':
            // Always show - user can skip if no mortgage
            return true;
        case 'deductions_education':
            // Always show - user can skip if no education expenses
            return true;
        case 'deductions_voluntary':
            // Always show - user can skip if no voluntary contributions
            return true;
        case 'deductions_donations':
            // Always show - user can skip if no donations
            return true;
        case 'deductions_renovation':
            // Always show - user can skip if no renovation
            return true;
        case 'deductions_early_filing':
            // Always show - user can choose to file early or not
            return true;
        
        default:
            return true;
    }
}

// LOGIC: Get the next step dynamically
export function getNextStep(currentStep: StepId, profile: TaxProfile): StepId | null {
    const allSteps = WIZARD_GROUPS.flatMap(g => g.steps);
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
    const allSteps = WIZARD_GROUPS.flatMap(g => g.steps);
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
export function getTreeNodes(currentStep: StepId, profile: TaxProfile): WizardNodeDisplay[] {
    const nodes: WizardNodeDisplay[] = [];
    const allSteps = WIZARD_GROUPS.flatMap(g => g.steps);
    const currentIndex = allSteps.indexOf(currentStep);

    allSteps.forEach((stepId: StepId, index: number) => {
        if (!isStepRelevant(stepId, profile)) return;

        let status: StepStatus = 'locked';
        if (stepId === currentStep) {
            status = 'current';
        } else if (index < currentIndex) {
            status = 'completed';
        } else if (index === currentIndex + 1 || getNextStep(currentStep, profile) === stepId) {
            const immediateNext = getNextStep(currentStep, profile);
            if (immediateNext === stepId) {
                status = 'next';
            } else {
                status = 'locked';
            }
        }

        nodes.push({
            id: stepId,
            title: STEP_CONFIG[stepId].title,
            status,
            depth: 0
        });
    });

    return nodes;
}
