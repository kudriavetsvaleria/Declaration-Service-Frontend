import { BG_TAX_CONFIG } from './config';
import { calculateTax, calculateDeductions } from '../../calculations';
import { determineResidence } from '../../residence';
import { determineObligations } from '../../obligations';
import { WIZARD_GROUPS } from '../../../wizard/flow';
import { isStepRelevant } from '../../../wizard/flow';
// Bulgaria-specific deductions calculation
// TODO: In the future, this should be moved to countries/bg/deductions.ts
function calculateDeductionsBG(profile, taxableIncome) {
    return calculateDeductions(profile, taxableIncome);
}
// Bulgaria-specific wizard steps
function getWizardGroupsBG() {
    return WIZARD_GROUPS;
}
function isStepRelevantBG(stepId, profile) {
    return isStepRelevant(stepId, profile);
}
/**
 * Bulgaria Tax System
 * Implements CountryTaxSystem interface
 */
export const BG_TAX_SYSTEM = {
    countryCode: 'BG',
    countryName: 'Bulgaria',
    currency: BG_TAX_CONFIG.currency,
    // Tax calculation functions
    calculateTax: (profile) => calculateTax(profile),
    determineResidence: (profile, facts) => determineResidence(profile, facts),
    determineObligations: (profile, facts, residence) => determineObligations(profile, facts, residence),
    calculateDeductions: (profile, taxableIncome) => calculateDeductionsBG(profile, taxableIncome),
    // Wizard configuration
    getWizardGroups: () => getWizardGroupsBG(),
    isStepRelevant: (stepId, profile) => isStepRelevantBG(stepId, profile),
};
