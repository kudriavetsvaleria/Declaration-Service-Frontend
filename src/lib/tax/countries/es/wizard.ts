import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';
import {
    shouldAskFamilyStatus,
    shouldAskFinancialAssistance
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
                'residence_vital_interests',
                'residence_dates'
            ]
        },
        {
            id: 'income',
            title: 'Income',
            steps: [
                'selfemployed_gate',
                'selfemployed_financials',
                'income_list',
                'government_benefits',
                'financial_assistance',  // shown for TEMPORARY_PROTECTION holders
            ]
        },
        {
            id: 'deductions',
            title: 'Deductions & Credits',
            steps: [
                'family_status',
                'deductions_children',
                'deductions_disability',
                'deductions_mortgage',
                'deductions_voluntary',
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
        case 'residence_vital_interests':
            return profile.residenceStatus?.type !== 'PERMANENT_RESIDENCE';

        case 'income_list': {
            const isSE = profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE';
            return !isSE;
        }

        case 'family_status':
            return shouldAskFamilyStatus();

        case 'selfemployed_gate':
            return true;

        case 'selfemployed_financials':
            return !!(profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE');

        case 'government_benefits':
            return true;

        // Shown when user has TEMPORARY_PROTECTION status or Ukrainian context
        case 'financial_assistance':
            return shouldAskFinancialAssistance(profile);

        case 'deductions_fop':
            return false;

        default:
            return true;
    }
}
