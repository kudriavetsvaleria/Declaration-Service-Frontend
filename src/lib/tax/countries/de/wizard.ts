import { WizardGroup } from '../../core/country-interface';
import { TaxProfile } from '../../types';
import {
	shouldAskFamilyStatus,
	shouldAskFinancialAssistance,
	shouldAskSocialInsurance
} from '../shared/wizard-rules';

export function getWizardGroupsDE(): WizardGroup[] {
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
				'government_benefits',
				'financial_assistance',  // shown for TEMPORARY_PROTECTION holders
			]
		},
		{
			id: 'deductions',
			title: 'Deductions & Credits',
			steps: [
				'family_status',
				'de_spouse_income',
				'deductions_children',
				'de_childcare',
				'de_commute',
				'de_home_office',
				'de_household_services',
				'de_church_tax',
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

export function isStepRelevantDE(stepId: string, profile: TaxProfile): boolean {
	switch (stepId) {
		case 'residence_vital_interests':
			return profile.residenceStatus?.type !== 'PERMANENT_RESIDENCE';

		case 'income_list': {
			const isSE = profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE';
			return !isSE;
		}

		case 'social_insurance':
			return shouldAskSocialInsurance(profile);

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

		case 'deductions_children':
			return true;

		case 'deductions_disability':
		case 'deductions_education':
		case 'deductions_donations':
		case 'deductions_medical':
		case 'deductions_pension':
			return true;

		// DE-specific: spouse income only when filing jointly
		case 'de_spouse_income':
			return profile.filingMode === 'JOINT_SPOUSE';

		// Commute / home-office / church tax: only meaningful when there's employment income
		case 'de_commute':
		case 'de_home_office':
			return profile.incomes.some(i => i.category === 'EMPLOYMENT');

		case 'de_church_tax':
			return true;

		// Childcare — only if at least one child under 14 (or disabled).
		case 'de_childcare':
			return (profile.deductions.children || []).some(c => {
				if (c.isDisabled) return true;
				if (!c.birthDate) return false;
				const age = new Date(`${profile.taxYear}-12-31`).getFullYear() - new Date(c.birthDate).getFullYear();
				return age < 14;
			});

		// §35a — always shown; everyone may have household services.
		case 'de_household_services':
			return true;

		default:
			return true;
	}
}
