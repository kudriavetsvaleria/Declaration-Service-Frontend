// Poland Wizard Steps Configuration
import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';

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
                'deductions_spouse',
                'deductions_dependents',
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
        
        case 'tax_class':
            // Always show - required for Poland
            return true;
        
        case 'tax_regime':
            // Always show - required for Poland
            return true;
        
        case 'deductions_spouse':
            // Show if married (tax class III or IV)
            return profile.taxClass === 'KLASA_III' || profile.taxClass === 'KLASA_IV' || profile.filingMode === 'JOINT_SPOUSE';
        
        case 'deductions_dependents':
            // Always show - user can skip if no dependents
            return true;
        
        case 'deductions_medical':
            // Always show - user can skip if no medical expenses
            return true;
        
        case 'deductions_internet':
            // Show if has children
            return profile.deductions.children.length > 0;
        
        case 'deductions_pension':
            // Always show - user can skip if no pension contributions
            return true;
        
        // Standard deduction steps
        case 'deductions_children':
        case 'deductions_disability':
        case 'deductions_mortgage':
        case 'deductions_education':
        case 'deductions_donations':
            return true;
        
        default:
            return true;
    }
}
