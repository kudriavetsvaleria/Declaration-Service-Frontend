// Country Tax Configurations
// Each country has its own folder with rules, rates, and validation logic

// Currently supported countries
export { BG_TAX_CONFIG, BG_RESIDENCE_RULES, BG_INCOME_CATEGORIES } from './bg/config';
export { PL_TAX_CONFIG, PL_RESIDENCE_RULES, PL_INCOME_CATEGORIES, PL_TAX_CLASSES, PL_TAX_REGIMES } from './pl/config';
export { ES_TAX_CONFIG } from './es/config';
export { DE_TAX_CONFIG } from './de/config';
export { FR_TAX_CONFIG } from './fr/config';
export { UA_TAX_CONFIG } from './ua/config';

// Countries with full country-specific branch wiring in registry.
export const COUNTRY_SPECIFIC_BRANCHES = ['BG', 'PL', 'ES', 'DE', 'FR', 'UA'] as const;

// Future countries to be added:
// export { UA_TAX_CONFIG } from './ua/config';
// export { DE_TAX_CONFIG } from './de/config';
// etc.

// Supported country codes
export const SUPPORTED_COUNTRIES = ['BG', 'PL', 'DE', 'ES', 'FR', 'UA'] as const;
export type SupportedCountry = typeof SUPPORTED_COUNTRIES[number];
