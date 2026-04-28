import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';
import {
    hasIncome,
    hasUkraineContext,
    shouldAskFinancialAssistance,
    shouldAskFamilyStatus,
    shouldAskSocialInsurance
} from '../shared/wizard-rules';

export function getWizardGroupsBG(): WizardGroup[] {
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
            id: 'income',
            title: 'Income',
            steps: [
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
                'deductions_disability',
                'deductions_mortgage',
                'deductions_education',
                'deductions_voluntary',
                'deductions_donations',
                'deductions_renovation'
            ]
        },
        {
            id: 'summary',
            title: 'Summary',
            steps: ['summary']
        }
    ];
}

export function isStepRelevantBG(stepId: string, profile: TaxProfile): boolean {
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
        
        case 'family_status':
            return shouldAskFamilyStatus();

        case 'deductions_fop':
            return false;

        default:
            return true;
    }
}

