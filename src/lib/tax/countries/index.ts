// Country Tax Configurations
// Each country has its own folder with rules, rates, and validation logic

// Currently supported countries
export { BG_TAX_CONFIG, BG_RESIDENCE_RULES, BG_INCOME_CATEGORIES } from './bg/config';

// Future countries to be added:
// export { UA_TAX_CONFIG } from './ua/config';
// export { DE_TAX_CONFIG } from './de/config';
// etc.

// Supported country codes
export const SUPPORTED_COUNTRIES = ['BG'] as const;
export type SupportedCountry = typeof SUPPORTED_COUNTRIES[number];
