import { calculateTaxPL, calculateDeductionsPL } from './calculations';
import { determineResidencePL } from './residence';
import { determineObligationsPL } from './obligations';
import { getWizardGroupsPL, isStepRelevantPL } from './wizard';
/**
 * Poland Tax System
 * Implements CountryTaxSystem interface
 */
export const PL_TAX_SYSTEM = {
    countryCode: 'PL',
    countryName: 'Poland',
    currency: 'PLN',
    // Tax calculation functions
    calculateTax: (profile) => calculateTaxPL(profile),
    determineResidence: (profile, facts) => determineResidencePL(profile, facts),
    determineObligations: (profile, facts, residence) => determineObligationsPL(profile, facts, residence),
    calculateDeductions: (profile, taxableIncome) => calculateDeductionsPL(profile, taxableIncome),
    // Wizard configuration
    getWizardGroups: () => getWizardGroupsPL(),
    isStepRelevant: (stepId, profile) => isStepRelevantPL(stepId, profile),
};
