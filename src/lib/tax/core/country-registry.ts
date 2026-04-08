// Country tax system registry
import { CountryTaxSystem } from './country-interface';
import { BG_TAX_SYSTEM } from '../countries/bg';
import { PL_TAX_SYSTEM } from '../countries/pl';
import { ES_TAX_SYSTEM } from '../countries/es';
import { TaxFacts, TaxProfile, ResidenceResult } from '../types';
import { calculateTax, calculateDeductions } from '../calculations';
import { determineResidence } from '../residence';
import { determineObligations } from '../obligations';

function getPlaceholderWizardGroups() {
    return [
        {
            id: 'residence',
            title: 'Residence',
            steps: [
                'residence_country',
                'residence_status',
                'residence_year',
                'residence_dates',
                'work_mismatch_check',
                'work_mismatch_details',
                'residence_vital_interests'
            ]
        },
        {
            id: 'income',
            title: 'Income',
            steps: [
                'income_intro',
                'income_list',
                'social_insurance',
                'financial_assistance'
            ]
        },
        {
            id: 'deductions',
            title: 'Deductions & Credits',
            steps: [
                'deductions_intro',
                'deductions_children',
                'deductions_disability',
                'deductions_mortgage',
                'deductions_education',
                'deductions_voluntary',
                'deductions_donations',
                'deductions_renovation',
                'deductions_early_filing'
            ]
        },
        {
            id: 'summary',
            title: 'Summary',
            steps: ['summary']
        }
    ];
}

function isPlaceholderStepRelevant(stepId: string, profile: TaxProfile): boolean {
    if (stepId === 'work_mismatch_details') {
        return !!profile.hasWorkLocationMismatch;
    }
    return true;
}

function createPlaceholderTaxSystem(countryCode: string, countryName: string, currency: string): CountryTaxSystem {
    return {
        countryCode,
        countryName,
        currency,
        calculateTax: (profile: TaxProfile) => calculateTax(profile),
        determineResidence: (profile: TaxProfile, facts: TaxFacts) => determineResidence(profile, facts),
        determineObligations: (profile: TaxProfile, facts: TaxFacts, residence: ResidenceResult) =>
            determineObligations(profile, facts, residence),
        calculateDeductions: (profile: TaxProfile, taxableIncome: number) =>
            calculateDeductions(profile, taxableIncome),
        getWizardGroups: () => getPlaceholderWizardGroups(),
        isStepRelevant: (stepId: string, profile: TaxProfile) => isPlaceholderStepRelevant(stepId, profile),
    };
}

const DE_PLACEHOLDER_SYSTEM = createPlaceholderTaxSystem('DE', 'Germany', 'EUR');
const FR_PLACEHOLDER_SYSTEM = createPlaceholderTaxSystem('FR', 'France', 'EUR');
const CZ_PLACEHOLDER_SYSTEM = createPlaceholderTaxSystem('CZ', 'Czech Republic', 'CZK');

// Registry of all supported countries.
// DE/FR/CZ are temporary placeholders to keep UI flow unblocked.
const COUNTRY_REGISTRY: Map<string, CountryTaxSystem> = new Map([
    ['BG', BG_TAX_SYSTEM],
    ['PL', PL_TAX_SYSTEM],
    ['DE', DE_PLACEHOLDER_SYSTEM],
    ['ES', ES_TAX_SYSTEM],
    ['FR', FR_PLACEHOLDER_SYSTEM],
    ['CZ', CZ_PLACEHOLDER_SYSTEM],
]);

/**
 * Get tax system for a specific country
 */
export function getCountryTaxSystem(countryCode: string): CountryTaxSystem {
    const system = COUNTRY_REGISTRY.get(countryCode);
    if (!system) {
        throw new Error(`Tax system for country ${countryCode} not found. Supported countries: ${Array.from(COUNTRY_REGISTRY.keys()).join(', ')}`);
    }
    return system;
}

/**
 * Get list of all supported country codes
 */
export function getSupportedCountries(): string[] {
    return Array.from(COUNTRY_REGISTRY.keys());
}

/**
 * Check if a country is supported
 */
export function isCountrySupported(countryCode: string): boolean {
    return COUNTRY_REGISTRY.has(countryCode);
}

/**
 * Get country name by code
 */
export function getCountryName(countryCode: string): string {
    const system = COUNTRY_REGISTRY.get(countryCode);
    return system?.countryName || countryCode;
}
