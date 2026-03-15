import { BG_TAX_SYSTEM } from '../countries/bg';
import { PL_TAX_SYSTEM } from '../countries/pl';
// Registry of all supported countries
const COUNTRY_REGISTRY = new Map([
    ['BG', BG_TAX_SYSTEM],
    ['PL', PL_TAX_SYSTEM],
    // Future countries:
    // ['DE', DE_TAX_SYSTEM],
    // ['UA', UA_TAX_SYSTEM],
]);
/**
 * Get tax system for a specific country
 */
export function getCountryTaxSystem(countryCode) {
    const system = COUNTRY_REGISTRY.get(countryCode);
    if (!system) {
        throw new Error(`Tax system for country ${countryCode} not found. Supported countries: ${Array.from(COUNTRY_REGISTRY.keys()).join(', ')}`);
    }
    return system;
}
/**
 * Get list of all supported country codes
 */
export function getSupportedCountries() {
    return Array.from(COUNTRY_REGISTRY.keys());
}
/**
 * Check if a country is supported
 */
export function isCountrySupported(countryCode) {
    return COUNTRY_REGISTRY.has(countryCode);
}
/**
 * Get country name by code
 */
export function getCountryName(countryCode) {
    const system = COUNTRY_REGISTRY.get(countryCode);
    return system?.countryName || countryCode;
}
