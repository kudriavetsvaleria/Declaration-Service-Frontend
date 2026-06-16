import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';
import {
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
                'social_insurance',
                'financial_assistance'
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
    const isSelfEmployed = profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE';

    switch (stepId) {
        case 'residence_vital_interests':
            return profile.residenceStatus?.type !== 'PERMANENT_RESIDENCE';

        // Self-employment gate is always shown in BG
        case 'selfemployed_gate':
            return true;

        // Financials only if self-employed
        case 'selfemployed_financials':
            return !!isSelfEmployed;

        // income_list is always shown:
        // • not self-employed → full income entry (employment, freelance, rent, dividends, etc.)
        // • self-employed     → passive income only (rent, dividends, interest, property sale)
        //   Self-employment revenue is entered in selfemployed_financials, not here.
        case 'income_list':
            return true;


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

