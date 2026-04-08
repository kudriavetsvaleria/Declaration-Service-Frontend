import { CountryTaxSystem, DeductionsResult } from '../../core/country-interface';
import { TaxProfile, TaxFacts, ResidenceResult } from '../../types';
import { ES_TAX_CONFIG } from './config';
import { calculateTax, calculateDeductions } from '../../calculations';
import { determineResidence } from '../../residence';
import { determineObligations } from '../../obligations';
import { getWizardGroupsES, isStepRelevantES } from './wizard';

function calculateDeductionsES(profile: TaxProfile, taxableIncome: number): DeductionsResult {
    return calculateDeductions(profile, taxableIncome);
}

export const ES_TAX_SYSTEM: CountryTaxSystem = {
    countryCode: 'ES',
    countryName: ES_TAX_CONFIG.countryName,
    currency: ES_TAX_CONFIG.currency,

    calculateTax: (profile: TaxProfile) => calculateTax(profile),
    determineResidence: (profile: TaxProfile, facts: TaxFacts) => determineResidence(profile, facts),
    determineObligations: (profile: TaxProfile, facts: TaxFacts, residence: ResidenceResult) =>
        determineObligations(profile, facts, residence),
    calculateDeductions: (profile: TaxProfile, taxableIncome: number) =>
        calculateDeductionsES(profile, taxableIncome),

    getWizardGroups: () => getWizardGroupsES(),
    isStepRelevant: (stepId: string, profile: TaxProfile) => isStepRelevantES(stepId, profile),
};
