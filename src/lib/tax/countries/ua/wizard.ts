import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';

export function getWizardGroupsUA(): WizardGroup[] {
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
                'deductions_fop',       // Step 1: FOP yes/no - gates the entire income flow
                'fop_group',            // Step 2a: FOP group + VAT (only if FOP=YES)
                'fop_financials',       // Step 2b: revenue / expenses / USC (only if FOP=YES)
                'income_list',          // Step 2c: income sources + amounts (only if FOP=NO)
                'social_insurance',
                'financial_assistance'
            ]
        },
        {
            id: 'deductions',
            title: 'Deductions & Credits',
            steps: [
                'deductions_disability',
                'deductions_education',
                'deductions_voluntary',
                'deductions_donations',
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
        case 'residence_vital_interests':
            return profile.residenceStatus?.type !== 'PERMANENT_RESIDENCE';

        // ── FOP branch (YES) ──────────────────────────────────────────────────
        case 'fop_group':
        case 'fop_financials':
            return isFop;

        // ── Regular income branch (NO) ────────────────────────────────────────
        case 'income_list':
            // Always shown when user is NOT a FOP (user adds income here directly)
            return !isFop;

        // ─────────────────────────────────────────────────────────────────────
            return true;

        case 'social_insurance':
            // UA employees haven't paid USC themselves since 2016 (employer pays 22%).
            // FOP USC is captured separately in fop_financials via fopUscActual.
            return false;

        case 'financial_assistance':
            return false;

        case 'deductions_disability':
            // PSP (ст. 169 ПКУ) applies only to employment income — hide for FOP and when no EMPLOYMENT income
            if (isFop) return false;
            return profile.incomes.some(i => i.category === 'EMPLOYMENT');

        default:
            return true;
    }
}
