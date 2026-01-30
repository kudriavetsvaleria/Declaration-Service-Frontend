// Poland Tax System Implementation
import { CountryTaxSystem } from '../../core/country-interface';
import { TaxProfile, TaxFacts, ResidenceResult, ObligationResult, TaxCalculationResult } from '../../types';
import { PL_TAX_CONFIG, PL_RESIDENCE_RULES } from './config';
import { calculateTaxPL, calculateDeductionsPL } from './calculations';
import { determineResidencePL } from './residence';
import { determineObligationsPL } from './obligations';
import { getWizardGroupsPL, isStepRelevantPL } from './wizard';

/**
 * Poland Tax System
 * Implements CountryTaxSystem interface
 */
export const PL_TAX_SYSTEM: CountryTaxSystem = {
    countryCode: 'PL',
    countryName: 'Poland',
    currency: 'PLN',
    
    // Tax calculation functions
    calculateTax: (profile: TaxProfile) => calculateTaxPL(profile),
    determineResidence: (profile: TaxProfile, facts: TaxFacts) => determineResidencePL(profile, facts),
    determineObligations: (profile: TaxProfile, facts: TaxFacts, residence: ResidenceResult) => 
        determineObligationsPL(profile, facts, residence),
    calculateDeductions: (profile: TaxProfile, taxableIncome: number) => 
        calculateDeductionsPL(profile, taxableIncome),
    
    // Wizard configuration
    getWizardGroups: () => getWizardGroupsPL(),
    isStepRelevant: (stepId: string, profile: TaxProfile) => isStepRelevantPL(stepId, profile),
};
