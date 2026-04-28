import { CountryTaxSystem } from '../../core/country-interface';
import { TaxProfile, TaxFacts, ResidenceResult } from '../../types';
import { ES_TAX_CONFIG } from './config';
import { determineResidenceES } from './residence';
import { determineObligationsES } from './obligations';
import { getWizardGroupsES, isStepRelevantES } from './wizard';
import { calculateTaxES, calculateDeductionsES } from './calculations';

export const ES_TAX_SYSTEM: CountryTaxSystem = {
    countryCode: 'ES',
    countryName: ES_TAX_CONFIG.countryName,
    currency: ES_TAX_CONFIG.currency,

    calculateTax: (profile: TaxProfile) => calculateTaxES(profile),
    determineResidence: (profile: TaxProfile, facts: TaxFacts) => determineResidenceES(profile, facts),
    determineObligations: (profile: TaxProfile, facts: TaxFacts, residence: ResidenceResult) =>
        determineObligationsES(profile, facts, residence),
    calculateDeductions: (profile: TaxProfile, taxableIncome: number) => calculateDeductionsES(profile, taxableIncome),

    getWizardGroups: () => getWizardGroupsES(),
    isStepRelevant: (stepId: string, profile: TaxProfile) => isStepRelevantES(stepId, profile),
};
