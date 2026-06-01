// France tax rules configuration (baseline for service decisioning).
export const FR_TAX_CONFIG = {
    countryCode: 'FR',
    countryName: 'France',
    currency: 'EUR',
    thresholds: {
        daysIndicator: 183,
        loansDeclarable: 5000
    },
    progressiveBrackets: [
        // 2025 brackets (for 2024 income), indexed +1.8% vs 2023 - Loi de finances 2025.
        { from: 0,      to: 11497,  rate: 0.0 },
        { from: 11497,  to: 29315,  rate: 0.11 },
        { from: 29315,  to: 83823,  rate: 0.30 },
        { from: 83823,  to: 180294, rate: 0.41 },
        { from: 180294, to: Infinity, rate: 0.45 },
    ],
    // PFU 2025: 12.8% IR + 18.6% PS (CSG raised 1.4pp from 9.2% → 10.6%; total 31.4%).
    flatInvestmentTaxRate: 0.314,
    exchangeRates: {
        EUR: 1,
        PLN: 0.23,
        USD: 0.92,
        GBP: 1.17,
        CZK: 0.04,
        UAH: 0.022  // 1 UAH ≈ 0.022 EUR (1 EUR ≈ 45.5 UAH, per UA_TAX_CONFIG)
    },
    forms: {
        annualReturn: 'Form 2042'
    }
};
