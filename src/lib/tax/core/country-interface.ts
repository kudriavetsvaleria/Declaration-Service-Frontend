// Core interfaces for country-specific tax systems
import { TaxProfile, TaxFacts, ResidenceResult, ObligationResult } from '../types';
import { TaxCalculationResult } from '../calculations';

export interface DeductionsResult {
    children: number;
    disability: number;
    mortgage: number;
    education: number;
    voluntary: number;
    donations: number;
    renovation: number;
    total: number;
}

export interface WizardStep {
    id: string;
    title: string;
    group?: string;
    order?: number;
}

export interface WizardGroup {
    id: string;
    title: string;
    steps: string[];
}

/**
 * Interface that each country's tax system must implement
 */
export interface CountryTaxSystem {
    countryCode: string;
    countryName: string;
    currency: string;
    
    // Tax calculation functions
    calculateTax(profile: TaxProfile): TaxCalculationResult;
    determineResidence(profile: TaxProfile, facts: TaxFacts): ResidenceResult;
    determineObligations(profile: TaxProfile, facts: TaxFacts, residence: ResidenceResult): ObligationResult;
    calculateDeductions(profile: TaxProfile, taxableIncome: number): DeductionsResult;
    
    // Wizard configuration
    getWizardGroups(): WizardGroup[];
    isStepRelevant(stepId: string, profile: TaxProfile): boolean;
}
