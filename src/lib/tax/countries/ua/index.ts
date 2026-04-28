import { CountryTaxSystem } from '../../core/country-interface';
import { TaxFacts, TaxProfile, ResidenceResult } from '../../types';
import { UA_TAX_CONFIG } from './config';
import { determineResidenceUA } from './residence';
import { determineObligationsUA } from './obligations';
import { getWizardGroupsUA, isStepRelevantUA } from './wizard';
import { calculateTaxUA, calculateDeductionsUA } from './calculations';

export const UA_TAX_SYSTEM: CountryTaxSystem = {
    countryCode: 'UA',
    countryName: UA_TAX_CONFIG.countryName,
    currency: UA_TAX_CONFIG.currency,

    calculateTax: (profile: TaxProfile) => calculateTaxUA(profile),
    determineResidence: (profile: TaxProfile, facts: TaxFacts) => determineResidenceUA(profile, facts),
    determineObligations: (profile: TaxProfile, facts: TaxFacts, residence: ResidenceResult) =>
        determineObligationsUA(profile, facts, residence),
    calculateDeductions: (profile: TaxProfile, taxableIncome: number) => calculateDeductionsUA(profile, taxableIncome),

    getWizardGroups: () => getWizardGroupsUA(),
    isStepRelevant: (stepId: string, profile: TaxProfile) => isStepRelevantUA(stepId, profile),
};
