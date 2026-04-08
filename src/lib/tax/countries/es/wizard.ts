import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';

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
                'deductions_intro',
                'deductions_children',
                'deductions_disability',
                'deductions_mortgage',
                'deductions_education',
                'deductions_voluntary',
                'deductions_donations',
                'deductions_renovation',
                'deductions_early_filing'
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
        case 'assets_ukraine':
            return !!(
                profile.ukraineAssets?.hasProperty ||
                profile.ukraineAssets?.hasBankAccounts ||
                profile.ukraineAssets?.hasBusiness ||
                profile.ukraineAssets?.soldAssets ||
                profile.incomes.some((income) => income.sourceCountry?.toUpperCase() === 'UA' || income.isFromUkraine)
            );
        default:
            return true;
    }
}
