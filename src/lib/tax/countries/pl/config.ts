// Poland Tax Rules Configuration
// This file contains Poland-specific tax rates and rules

export const PL_TAX_CONFIG = {
    countryCode: 'PL',
    countryName: 'Poland',
    currency: 'PLN',

    // Tax rates (2024) - Progressive scale
    taxBrackets: [
        { from: 0, to: 30000, rate: 0.12 },           // 12% for income up to 30,000 PLN
        { from: 30001, to: 120000, rate: 0.32 },      // 32% for income 30,001-120,000 PLN
        { from: 120001, to: Infinity, rate: 0.32 }    // 32% for income above 120,000 PLN
    ],
    
    // Flat tax rate (for certain categories)
    flatTaxRate: 0.19, // 19% flat rate

    // Social Security rates (ZUS - employee portion)
    socialSecurity: {
        pension: 0.0976,      // 9.76% - Emerytalne (Pension)
        disability: 0.015,     // 1.5% - Rentowe (Disability)
        health: 0.09,         // 9% - Zdrowotne (Health)
        total: 0.2026         // 20.26% Total employee portion
    },

    // Thresholds
    thresholds: {
        freeAmount: 30000,        // PLN per year - automatic tax-free amount
        interestTaxFree: 2560,    // PLN per year - tax-free interest income
        minInsurableIncome: 4242, // PLN per month (2024)
        maxInsurableIncome: 177660, // PLN per year (2024)
        loansDeclarable: 10000,   // PLN - loans above this must be declared
    },

    // Filing deadlines
    deadlines: {
        2024: '2025-04-30', // Deadline for 2024 tax year (paper)
        2023: '2024-04-30', // Deadline for 2023 tax year
        // Electronic filing: +1 month (until May 31)
    },

    // Supported annexes (Załączniki)
    annexes: ['PIT-11', 'PIT-8C', 'PIT-40', 'PIT-38', 'PIT-36', 'PIT-37'],

    // Currency exchange rates (approximate, should be updated)
    exchangeRates: {
        'PLN': 1,
        'EUR': 4.30,
        'USD': 4.00,
        'GBP': 5.40
    }
};

// Residence rules for Poland
export const PL_RESIDENCE_RULES = {
    // Days threshold for tax residency
    daysThreshold: 183,

    // Vital interests criteria
    vitalInterestsCriteria: [
        'Permanent home in Poland',
        'Family (spouse, children) in Poland',
        'Main economic interests in Poland',
        'Social connections in Poland'
    ]
};

// Income categories handled in Poland
export const PL_INCOME_CATEGORIES = [
    'EMPLOYMENT',      // Umowa o pracę
    'FREELANCE',       // Umowa zlecenie/o dzieło
    'BUSINESS',        // Działalność gospodarcza
    'RENT',            // Dochód z najmu
    'DIVIDEND',        // Dywidendy
    'INTEREST',        // Odsetki
    'PENSION',         // Emerytura
    'OTHER'            // Inne
] as const;

// Tax classes (Klasa podatkowa)
export const PL_TAX_CLASSES = {
    KLASA_I: 'KLASA_I',     // Single, no children
    KLASA_II: 'KLASA_II',   // Single with children
    KLASA_III: 'KLASA_III', // Married, one spouse works
    KLASA_IV: 'KLASA_IV',   // Married, both spouses work
    KLASA_V: 'KLASA_V'      // Divorced/widowed
} as const;

// Tax regimes (Sposób opodatkowania)
export const PL_TAX_REGIMES = {
    PROGRESSIVE: 'PROGRESSIVE',   // Skala podatkowa (12%/32%)
    FLAT_RATE: 'FLAT_RATE',       // Podatek liniowy (19%)
    LUMP_SUM: 'LUMP_SUM'          // Ryczałt (for entrepreneurs)
} as const;
