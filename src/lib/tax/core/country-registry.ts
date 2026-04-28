// Country tax system registry
import { CountryTaxSystem } from './country-interface';
import { BG_TAX_SYSTEM } from '../countries/bg';
import { PL_TAX_SYSTEM } from '../countries/pl';
import { ES_TAX_SYSTEM } from '../countries/es';
import { DE_TAX_SYSTEM } from '../countries/de';
import { FR_TAX_SYSTEM } from '../countries/fr';
import { UA_TAX_SYSTEM } from '../countries/ua';

// Registry of all supported countries with country-specific implementations.
const COUNTRY_REGISTRY: Map<string, CountryTaxSystem> = new Map([
    ['BG', BG_TAX_SYSTEM],
    ['PL', PL_TAX_SYSTEM],
    ['DE', DE_TAX_SYSTEM],
    ['ES', ES_TAX_SYSTEM],
    ['FR', FR_TAX_SYSTEM],
    ['UA', UA_TAX_SYSTEM],
]);

function normalizeCountryCode(countryCode: string): string {
    const normalized = (countryCode || '').toUpperCase();
    // Backward compatibility for old saved drafts after CZ branch removal.
    if (normalized === 'CZ') return 'UA';
    return normalized;
}

/**
 * Get tax system for a specific country
 */
export function getCountryTaxSystem(countryCode: string): CountryTaxSystem {
    const resolvedCode = normalizeCountryCode(countryCode);
    const system = COUNTRY_REGISTRY.get(resolvedCode);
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
    return COUNTRY_REGISTRY.has(normalizeCountryCode(countryCode));
}

/**
 * Get country name by code
 */
export function getCountryName(countryCode: string): string {
    const system = COUNTRY_REGISTRY.get(normalizeCountryCode(countryCode));
    return system?.countryName || countryCode;
}

/**
 * Get default currency for a specific country.
 * Bulgaria switched to EUR for tax years 2026+; earlier years keep BGN.
 */
export function getCountryCurrency(countryCode: string, taxYear?: number): string {
    const resolvedCode = normalizeCountryCode(countryCode);
    if (resolvedCode === 'BG' && typeof taxYear === 'number' && taxYear >= 2026) {
        return 'EUR';
    }

    const system = COUNTRY_REGISTRY.get(resolvedCode);
    return system?.currency || 'EUR';
}
