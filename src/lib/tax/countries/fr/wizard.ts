import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';
import {
    shouldAskFamilyStatus,
    shouldAskFinancialAssistance
} from '../shared/wizard-rules';

export function getWizardGroupsFR(): WizardGroup[] {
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
                'financial_assistance',
            ]
        },
        {
            id: 'deductions',
            title: 'Deductions & Credits',
            steps: [
                'family_status',
                'deductions_children',
                'deductions_disability',
                'deductions_frais_professionnels', // Art. 83 CGI — abattement 10% vs frais réels
                'deductions_voluntary',
                'deductions_donations',
                'deductions_garde_enfants',        // Art. 200 quater B CGI — garde d'enfants
                'deductions_emploi_domicile',      // Art. 199 sexdecies CGI — emploi à domicile
                // deductions_mortgage intentionally omitted:
                // mortgage interest deduction was abolished in France in 2011
            ]
        },
        {
            id: 'summary',
            title: 'Summary',
            steps: ['summary']
        }
    ];
}

export function isStepRelevantFR(stepId: string, profile: TaxProfile): boolean {
    switch (stepId) {
        case 'residence_vital_interests':
            return profile.residenceStatus?.type !== 'PERMANENT_RESIDENCE';

        case 'income_list':
            // Only hide for micro-entrepreneur (they use selfemployed_financials exclusively).
            // TNS (régime réel) can have both employment income AND self-employed income simultaneously.
            return profile.selfEmployedStatus !== 'MICRO_ENTREPRENEUR';

        case 'family_status':
            return shouldAskFamilyStatus();

        case 'selfemployed_gate':
            return true;

        case 'selfemployed_financials':
            return !!(profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE');

        case 'government_benefits':
            return true;

        case 'financial_assistance':
            return shouldAskFinancialAssistance(profile);

        case 'deductions_fop':
        case 'deductions_mortgage':
            // Mortgage interest deduction was abolished in France (valid only until 2011).
            // deductions_fop is Ukraine-specific.
            return false;

        case 'deductions_frais_professionnels':
            // Only relevant when there is employment income
            return profile.incomes.some(i => i.category === 'EMPLOYMENT');

        case 'deductions_garde_enfants':
            // Show only if there are children under 6 in the profile
            return profile.deductions.children.some(c => {
                if (!c.birthDate) return true; // unknown age — show anyway
                const age = profile.taxYear - new Date(c.birthDate).getFullYear();
                return age < 6;
            });

        case 'deductions_emploi_domicile':
            return true; // emploi à domicile is available to all FR residents

        default:
            return true;
    }
}
