
export type StepId =
    | 'residence_country'
    | 'residence_status'
    | 'residence_year'
    | 'residence_dates'
    | 'work_mismatch_check'
    | 'work_mismatch_details'
    | 'residence_vital_interests'
    | 'income_intro'
    | 'income_list'
    | 'assets_ukraine'
    | 'social_insurance'
    | 'financial_assistance'
    | 'deductions_health_insurance'
    | 'deductions_loans'
    | 'deductions_foreign_assets'
    | 'deductions_children'
    | 'deductions_disability'
    | 'deductions_mortgage'
    | 'deductions_education'
    | 'deductions_voluntary'
    | 'deductions_donations'
    | 'deductions_renovation'
    | 'deductions_early_filing'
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

export type StepStatus = 'completed' | 'current' | 'next' | 'locked';

export interface WizardNodeDisplay {
    id: StepId;
    title: string;
    status: StepStatus;
    depth: number;
}

import { TaxProfile } from '../tax/types';
import { Currency } from '../tax/money';

export interface StepProps {
    profile: TaxProfile;
    setProfile: React.Dispatch<React.SetStateAction<TaxProfile>>;
    onNext: () => void;
    onBack: () => void;
    onJump?: (stepId: StepId) => void;
    stepId?: StepId;
    displayCurrency?: Currency;
    setDisplayCurrency?: (currency: Currency) => void;
}
