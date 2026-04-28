// Ukraine tax rules configuration for individual annual declaration workflows.
export const UA_TAX_CONFIG = {
    countryCode: 'UA',
    countryName: 'Ukraine',
    currency: 'UAH',
    thresholds: {
        daysThreshold: 183,
        loansDeclarable: 200000,
        filingIncomeThreshold: 0
    },
    rates: {
        standardPit: 0.18,
        militaryLevyBefore2025: 0.015,
        militaryLevyFrom2025: 0.05,
        dividendResident: 0.05,
        dividendNonResident: 0.09,
        interest: 0.18,
        rent: 0.18,
        royalty: 0.18,
        propertyFirstSale: 0.0,
        propertySecondSale: 0.05,
        propertyThirdAndMore: 0.18
    },
    // FOP limits based on minimum monthly wage 2025 = 8,000 UAH.
    // Group multipliers: 1→167×, 2→834×, 3→1,167× of minimum wage.
    fop: {
        group1: {
            annualRevenueLimit: 1336000,  // 167 × 8,000 UAH
            singleTaxMonthly: 800,        // 10% × 8,000 UAH (was 332.8 in 2022)
            militaryLevyMonthly: 800
        },
        group2: {
            annualRevenueLimit: 6672000,  // 834 × 8,000 UAH
            singleTaxMonthly: 1600,       // 20% × 8,000 UAH
            militaryLevyMonthly: 800
        },
        group3: {
            annualRevenueLimit: 9336000,  // 1,167 × 8,000 UAH
            singleTaxRate: 0.05,
            vatSingleTaxRate: 0.03,
            militaryLevyRate: 0.01
        },
        general: {
            pitRate: 0.18,
            militaryLevyRate: 0.05
        }
    },
    deductions: {
        donationsCapRatio: 0.04,
        educationCapRatio: 1.0
    },
    exchangeRates: {
        UAH: 1,
        EUR: 45.5,
        USD: 41.7,
        GBP: 52.9,
        PLN: 10.7,
        CZK: 1.8
    },
    deadlines: {
        annualReturn: '30 April (year+1)',
        taxPayment: '31 July (year+1)'
    },
    forms: {
        annualReturn: 'Declaration of property status and income'
    }
} as const;
