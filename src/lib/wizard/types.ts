
export type StepId =
    | 'residence_country'
    | 'residence_status'
    | 'residence_year'
    | 'residence_dates'
    | 'work_mismatch_check'
    | 'work_mismatch_details'
    | 'residence_vital_interests'
    | 'tax_class'
    | 'tax_regime'
    | 'income_intro'
    | 'income_list'
    | 'income_inheritance'
    | 'assets_ukraine'
    | 'social_insurance'
    | 'financial_assistance'
    | 'government_benefits'
    | 'selfemployed_gate'
    | 'selfemployed_financials'
    | 'deductions_intro'
    | 'deductions_credits'
    | 'deductions_fop'
    | 'fop_group'
    | 'fop_financials'
    | 'family_status'
    | 'deductions_frais_professionnels'
    | 'deductions_garde_enfants'
    | 'deductions_emploi_domicile'
    | 'deductions_children'
    | 'deductions_disability'
    | 'deductions_mortgage'
    | 'deductions_education'
    | 'deductions_voluntary'
    | 'deductions_donations'
    | 'deductions_renovation'
    | 'deductions_early_filing'
    | 'deductions_spouse'
    | 'deductions_dependents'
    | 'deductions_medical'
    | 'deductions_internet'
    | 'deductions_pension'
    // Germany-specific steps
    | 'de_commute'
    | 'de_home_office'
    | 'de_church_tax'
    | 'de_spouse_income'
    | 'de_childcare'
    | 'de_household_services'
    | 'summary';

export interface WizardStepConfig {
    id: StepId;
    title: string;
    shortTitle?: string;
    description?: string;
    parentId?: string;
}

export interface WizardState {
    currentStepId: StepId;
    history: StepId[];
}

export type StepStatus = 'completed' | 'current' | 'next' | 'locked' | 'conflict' | 'skipped';

export interface WizardNodeDisplay {
    id: StepId;
    title: string;
    status: StepStatus;
    depth: number;
}

import { TaxProfile } from '../tax/types';

export interface StepProps {
    profile: TaxProfile;
    setProfile: React.Dispatch<React.SetStateAction<TaxProfile>>;
    onNext: () => void;
    onBack: () => void;
    onJump?: (stepId: StepId) => void;
    stepId?: StepId;
    visitedSteps?: StepId[];
}
