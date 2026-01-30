// Bulgaria Tax Rules Configuration
// This file contains Bulgaria-specific tax rates and rules
// When adding new countries, create similar files in their respective folders

export const BG_TAX_CONFIG = {
    countryCode: 'BG',
    countryName: 'Bulgaria',

    // Tax rates (2024)
    incomeTaxRate: 0.10, // 10% flat income tax

    // Social Security rates (employee portion)
    socialSecurity: {
        doo: 0.1318, // ДОО - State Social Insurance (13.18%)
        zo: 0.032,   // ЗО - Health Insurance (3.2%)
        total: 0.1638 // Total employee portion
    },

    // Thresholds (in EUR)
    thresholds: {
        loansDeclarable: 5000, // EUR - loans above this must be declared (10000 BGN ≈ 5000 EUR)
        minInsurableIncome: 477, // EUR per month (2024) (933 BGN ≈ 477 EUR)
        maxInsurableIncome: 1918, // EUR per month (2024) (3750 BGN ≈ 1918 EUR)
    },

    // Filing deadlines
    deadlines: {
        2024: '2025-04-30', // Deadline for 2024 tax year
        2023: '2024-04-30', // Deadline for 2023 tax year (overdue)
    },

    // Supported annexes
    annexes: ['1', '2', '3', '4', '5', '6', '8'],

    // Currency
    currency: 'EUR',
    euroRate: 1.0 // EUR is now the base currency for Bulgaria
};

// Residence rules for Bulgaria
export const BG_RESIDENCE_RULES = {
    // Days threshold for tax residency
    daysThreshold: 183,

    // Vital interests criteria
    vitalInterestsCriteria: [
        'Permanent home in Bulgaria',
        'Family (spouse, children) in Bulgaria',
        'Main economic interests in Bulgaria',
        'Social connections in Bulgaria'
    ]
};

// Income categories handled in Bulgaria
export const BG_INCOME_CATEGORIES = [
    'EMPLOYMENT',
    'FREELANCE',
    'RENT',
    'DIVIDEND',
    'INTEREST',
    'PENSION',
    'ROYALTY',
    'PROPERTY_SALE',
    'OTHER'
] as const;
