// Poland Wizard Steps Configuration
import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';
import {
    hasChildren,
    hasIncome,
    hasUkraineContext,
    isJointFiling,
    shouldAskFinancialAssistance,
    shouldAskFamilyStatus,
    shouldAskSocialInsurance
} from '../shared/wizard-rules';

/**
 * Get wizard groups for Poland
 */
export function getWizardGroupsPL(): WizardGroup[] {
    return [
        {
            id: 'residence',
            title: 'Residence',
            steps: [
                'residence_country',
                'residence_status',
                'residence_year',
                'residence_dates',
                'work_mismatch_check',
                'work_mismatch_details',
                'residence_vital_interests'
            ]
        },
        {
            id: 'tax_class',
            title: 'Tax Class & Regime',
            steps: [
                'tax_class',
                'tax_regime'
            ]
        },
        {
            id: 'income',
            title: 'Income',
            steps: [
                'selfemployed_gate',
                'selfemployed_financials',
                'income_intro',
                'income_list',
                'assets_ukraine',
                'social_insurance',
                'financial_assistance'
            ]
        },
        {
            id: 'deductions',
            title: 'Deductions & Credits',
            steps: [
                'deductions_credits',
                'family_status',
                'deductions_children',
                'deductions_spouse',
                'deductions_dependents',
                'deductions_disability',
                'deductions_medical',
                'deductions_education',
                'deductions_internet',
                'deductions_donations',
                'deductions_pension',
                'deductions_mortgage'
            ]
        },
        {
            id: 'summary',
            title: 'Summary',
            steps: ['summary']
        }
    ];
}

/**
 * Check if step is relevant for Poland
 */
export function isStepRelevantPL(stepId: string, profile: TaxProfile): boolean {
    switch (stepId) {
        case 'work_mismatch_details':
            return !!profile.hasWorkLocationMismatch;

        case 'income_list':
            return hasIncome(profile);

        case 'assets_ukraine':
            return hasUkraineContext(profile);

        case 'social_insurance':
            return shouldAskSocialInsurance(profile);

        case 'financial_assistance':
            return shouldAskFinancialAssistance(profile);
        
        case 'tax_class':
            return true;
        
        case 'tax_regime':
            return true;
        
        case 'family_status':
            return shouldAskFamilyStatus();
        
        case 'deductions_disability':
            return true;
        
        case 'deductions_spouse':
            return profile.taxClass === 'KLASA_III' || profile.taxClass === 'KLASA_IV' || isJointFiling(profile);
        
        case 'deductions_dependents':
            return true;
        
        case 'deductions_medical':
            return true;
        
        case 'deductions_internet':
            return hasChildren(profile);
        
        case 'deductions_pension':
            return true;

        case 'selfemployed_gate':
            return true;

        case 'selfemployed_financials':
            return !!(profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE');

        // For JDG, income_intro/list are hidden — they enter revenue via selfemployed_financials
        case 'income_intro':
        case 'income_list': {
            const isJdg = profile.selfEmployedStatus === 'JDG';
            if (isJdg) return false;
            return stepId === 'income_intro' ? true : hasIncome(profile);
        }

        case 'deductions_fop':
            return false;

        case 'deductions_children':
        case 'deductions_education':
        case 'deductions_donations':
        case 'deductions_mortgage':
            return true;
        
        default:
            return true;
    }
}
