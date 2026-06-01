// Germany tax rules configuration (baseline for service decisioning).
export const DE_TAX_CONFIG = {
    countryCode: 'DE',
    countryName: 'Germany',
    currency: 'EUR',
    thresholds: {
        daysThreshold: 183,
        loansDeclarable: 5000,
        basicAllowance: 12096 // Grundfreibetrag 2025: 12,096 EUR (2024: 11,784; 2023: 10,908). Year-specific logic in getDeBrackets().
    },
    investmentIncomeTaxRate: 0.26375,
    exchangeRates: {
        EUR: 1,
        PLN: 0.23,
        USD: 0.92,
        GBP: 1.17,
        CZK: 0.04,
        UAH: 0.022  // 1 UAH ≈ 0.022 EUR (1 EUR ≈ 45.5 UAH, per UA_TAX_CONFIG)
    },
    forms: {
        annualReturn: 'ESt 1A'
    }
};
