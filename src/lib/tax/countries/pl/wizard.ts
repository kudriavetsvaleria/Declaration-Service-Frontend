// Poland Wizard Steps Configuration
import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';
import {
    hasChildren,
    isJointFiling,
    shouldAskFinancialAssistance,
    shouldAskFamilyStatus,
    shouldAskSocialInsurance
} from '../shared/wizard-rules';

/**
 * Get wizard groups for Poland.
 *
 * Note: Poland does NOT have Steuerklasse (tax classes I–V). That is the
 * German model. PL uses `filingMode` (INDIVIDUAL / JOINT_SPOUSE / SINGLE_PARENT)
 * collected on the `family_status` step. The legacy `tax_class` step has been
 * removed to stop confusing users with three overlapping family questions.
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
                'residence_vital_interests',
                'residence_dates'
            ]
        },
        {
            id: 'tax_class',
            title: 'Tax Regime',
            steps: [
                'tax_regime'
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
                'deductions_spouse',
                'deductions_dependents',
                'deductions_disability',
                'deductions_medical',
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
    const isSingleParent = profile.filingMode === 'SINGLE_PARENT';
    const isJoint = profile.filingMode === 'JOINT_SPOUSE' || isJointFiling(profile);
    const isIndividual = !profile.filingMode || profile.filingMode === 'INDIVIDUAL';

    switch (stepId) {
        case 'residence_vital_interests':
            return profile.residenceStatus?.type !== 'PERMANENT_RESIDENCE';

        case 'income_list':
            // Hide income_list only for JDG entrepreneurs — they declare revenue
            // via selfemployed_financials instead. Non-entrepreneurs (NONE) and
            // employees must always be able to add wage/freelance/rental income.
            return profile.selfEmployedStatus !== 'JDG';

        case 'social_insurance':
            return shouldAskSocialInsurance(profile);

        case 'financial_assistance':
            return shouldAskFinancialAssistance(profile);

        // tax_class step is no longer used for Poland — see comment on
        // getWizardGroupsPL above. Kept here returning `false` defensively
        // in case a stale draft still has it as currentStepId.
        case 'tax_class':
            return false;

        case 'tax_regime':
            return true;

        case 'family_status':
            return shouldAskFamilyStatus();

        case 'deductions_disability':
            return true;

        case 'deductions_spouse':
            // Spouse deduction only makes sense for joint filing.
            return isJoint;

        case 'deductions_dependents':
            // Individual filers without spouse/children have no dependents.
            return !isIndividual;

        case 'deductions_medical':
            // Ulga rehabilitacyjna (Art. 26 §1 pt 6 UPDOF) — only for disabled persons
            return profile.deductions?.hasDisability === true;

        case 'deductions_internet':
            return hasChildren(profile);

        case 'deductions_pension':
            return true;

        case 'selfemployed_gate':
            return true;

        case 'selfemployed_financials':
            return !!(profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE');

        case 'deductions_fop':
            return false;

        case 'deductions_children':
            // All PL filers may have children eligible for ulga na dzieci,
            // regardless of filing mode (Art. 27f UPDOF).
            return true;

        case 'deductions_education':
        case 'deductions_donations':
            return true;

        case 'deductions_mortgage':
            // Polish ulga odsetkowa was abolished — applies only to loans taken
            // before 2007. Not relevant for the vast majority of users.
            return false;

        default:
            return true;
    }
}
