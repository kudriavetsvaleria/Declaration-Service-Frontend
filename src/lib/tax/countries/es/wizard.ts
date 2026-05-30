import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';
import {
    hasUkraineContext,
    shouldAskFamilyStatus,
    shouldAskSocialInsurance
} from '../shared/wizard-rules';

export function getWizardGroupsES(): WizardGroup[] {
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
                'selfemployed_gate',
                'selfemployed_financials',
                'income_list',
                'assets_ukraine',
                'social_insurance'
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
                'deductions_donations'
            ]
        },
        {
            id: 'summary',
            title: 'Summary',
            steps: ['summary']
        }
    ];
}

export function isStepRelevantES(stepId: string, profile: TaxProfile): boolean {
    switch (stepId) {
        case 'work_mismatch_details':
            return !!profile.hasWorkLocationMismatch;

        case 'income_list': {
            const isSE = profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE';
            return !isSE;
        }

        case 'assets_ukraine':
            return hasUkraineContext(profile);

        case 'social_insurance':
            return shouldAskSocialInsurance(profile);

        case 'family_status':
            return shouldAskFamilyStatus();

        case 'selfemployed_gate':
            return true;

        case 'selfemployed_financials':
            return !!(profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE');

        case 'deductions_fop':
            return false;

        default:
            return true;
    }
}
