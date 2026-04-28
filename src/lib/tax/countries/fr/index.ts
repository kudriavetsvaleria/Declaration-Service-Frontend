import { CountryTaxSystem } from '../../core/country-interface';
import { TaxFacts, TaxProfile, ResidenceResult } from '../../types';
import { FR_TAX_CONFIG } from './config';
import { determineResidenceFR } from './residence';
import { determineObligationsFR } from './obligations';
import { getWizardGroupsFR, isStepRelevantFR } from './wizard';
import { calculateTaxFR, calculateDeductionsFR } from './calculations';

export const FR_TAX_SYSTEM: CountryTaxSystem = {
    countryCode: 'FR',
    countryName: FR_TAX_CONFIG.countryName,
    currency: FR_TAX_CONFIG.currency,

    calculateTax: (profile: TaxProfile) => calculateTaxFR(profile),
    determineResidence: (profile: TaxProfile, facts: TaxFacts) => determineResidenceFR(profile, facts),
    determineObligations: (profile: TaxProfile, facts: TaxFacts, residence: ResidenceResult) =>
        determineObligationsFR(profile, facts, residence),
    calculateDeductions: (profile: TaxProfile, taxableIncome: number) => calculateDeductionsFR(profile, taxableIncome),

    getWizardGroups: () => getWizardGroupsFR(),
    isStepRelevant: (stepId: string, profile: TaxProfile) => isStepRelevantFR(stepId, profile),
};
