import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';
import {
    hasIncome,
    shouldAskFamilyStatus,
    shouldAskFinancialAssistance,
    shouldAskSocialInsurance
} from '../shared/wizard-rules';

export function getWizardGroupsUA(): WizardGroup[] {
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
                'deductions_fop',       // Step 1: FOP yes/no — gates the entire income flow
                'fop_group',            // Step 2a: FOP group + VAT (only if FOP=YES)
                'fop_financials',       // Step 2b: revenue / expenses / USC (only if FOP=YES)
                'income_intro',         // Step 2c: income category selection (only if FOP=NO)
                'income_list',          // Step 2d: income amounts (only if FOP=NO)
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
                'deductions_education',
                'deductions_voluntary',
                'deductions_donations',
                'deductions_medical',
                'deductions_pension'
            ]
        },
        {
            id: 'summary',
            title: 'Summary',
            steps: ['summary']
        }
    ];
}

export function isStepRelevantUA(stepId: string, profile: TaxProfile): boolean {
    const isFop = profile.entrepreneurStatus === 'FOP';

    switch (stepId) {
        case 'work_mismatch_details':
            return !!profile.hasWorkLocationMismatch;

        // ── FOP branch (YES) ──────────────────────────────────────────────────
        case 'fop_group':
        case 'fop_financials':
            return isFop;

        // ── Regular income branch (NO) ────────────────────────────────────────
        case 'income_intro':
            // Hidden by default — only shown when user is NOT a FOP
            return !isFop;

        case 'income_list':
            // Hidden by default — only shown when user is NOT a FOP and has income
            if (isFop) return false;
            return hasIncome(profile);

        // ─────────────────────────────────────────────────────────────────────
        case 'assets_ukraine':
            return true;

        case 'social_insurance':
            return shouldAskSocialInsurance(profile);

        case 'financial_assistance':
            return shouldAskFinancialAssistance(profile);

        case 'family_status':
            return shouldAskFamilyStatus();

        default:
            return true;
    }
}
