// Bulgaria Tax System Implementation
import { CountryTaxSystem, DeductionsResult } from '../../core/country-interface';
import { TaxProfile, TaxFacts, ResidenceResult } from '../../types';
import { BG_TAX_CONFIG } from './config';
import { calculateTax, calculateDeductions } from '../../calculations';
import { determineResidence } from '../../residence';
import { determineObligations } from '../../obligations';
import { getWizardGroupsBG, isStepRelevantBG } from './wizard';

// Bulgaria-specific deductions calculation
// TODO: In the future, this should be moved to countries/bg/deductions.ts
function calculateDeductionsBG(profile: TaxProfile, taxableIncome: number): DeductionsResult {
    return calculateDeductions(profile, taxableIncome);
}

/**
 * Bulgaria Tax System
 * Implements CountryTaxSystem interface
 */
export const BG_TAX_SYSTEM: CountryTaxSystem = {
    countryCode: 'BG',
    countryName: 'Bulgaria',
    currency: BG_TAX_CONFIG.currency,
    
    // Tax calculation functions
    calculateTax: (profile: TaxProfile) => calculateTax(profile),
    determineResidence: (profile: TaxProfile, facts: TaxFacts) => determineResidence(profile, facts),
    determineObligations: (profile: TaxProfile, facts: TaxFacts, residence: ResidenceResult) => 
        determineObligations(profile, facts, residence),
    calculateDeductions: (profile: TaxProfile, taxableIncome: number) => 
        calculateDeductionsBG(profile, taxableIncome),
    
    // Wizard configuration
    getWizardGroups: () => getWizardGroupsBG(),
    isStepRelevant: (stepId: string, profile: TaxProfile) => isStepRelevantBG(stepId, profile),
};
