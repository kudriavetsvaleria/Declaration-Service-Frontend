import { CountryTaxSystem } from '../../core/country-interface';
import { TaxFacts, TaxProfile, ResidenceResult } from '../../types';
import { DE_TAX_CONFIG } from './config';
import { determineResidenceDE } from './residence';
import { determineObligationsDE } from './obligations';
import { getWizardGroupsDE, isStepRelevantDE } from './wizard';
import { calculateTaxDE, calculateDeductionsDE } from './calculations';

export const DE_TAX_SYSTEM: CountryTaxSystem = {
    countryCode: 'DE',
    countryName: DE_TAX_CONFIG.countryName,
    currency: DE_TAX_CONFIG.currency,

    calculateTax: (profile: TaxProfile) => calculateTaxDE(profile),
    determineResidence: (profile: TaxProfile, facts: TaxFacts) => determineResidenceDE(profile, facts),
    determineObligations: (profile: TaxProfile, facts: TaxFacts, residence: ResidenceResult) =>
        determineObligationsDE(profile, facts, residence),
    calculateDeductions: (profile: TaxProfile, taxableIncome: number) => calculateDeductionsDE(profile, taxableIncome),

    getWizardGroups: () => getWizardGroupsDE(),
    isStepRelevant: (stepId: string, profile: TaxProfile) => isStepRelevantDE(stepId, profile),
};
