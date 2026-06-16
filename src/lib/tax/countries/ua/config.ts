// ── FOP minimum wage by year (UAH, станом на 1 січня) ───────────────────────
// Source: Закон України «Про Державний бюджет» відповідного року.
// 2022: Закон № 1928-IX; 2023: Закон № 2710-IX; 2024: Закон № 3460-IX;
// 2025: Закон № 4000-IX; 2026: Закон № 4278-IX (8 647 грн з 01.01.2026).
const FOP_MIN_WAGE_BY_YEAR: Record<number, number> = {
    2022: 6_500,
    2023: 6_700,
    2024: 7_100,
    2025: 8_000,
    2026: 8_647,  // Закон № 4278-IX, ст. 8
};

function getFopMinWage(taxYear: number): number {
    return FOP_MIN_WAGE_BY_YEAR[taxYear] ?? FOP_MIN_WAGE_BY_YEAR[2025];
}

/** Округлення до 2 знаків після коми (грн + копійки). */
function round2(x: number): number {
    return Math.round(x * 100) / 100;
}

/**
 * Повертає параметри ФОП-груп для заданого податкового року.
 * Ліміти доходу = множник × мінімальна зарплата на 01.01 року (ПКУ ст. 291.4).
 * Єдиний податок груп 1/2 = % від мінімальної зарплати (ПКУ ст. 293).
 * Військовий збір груп 1/2 = 10% від мінімальної зарплати (з 01.01.2025, Закон № 4015-IX).
 * Для 2022–2024 — ВЗ для груп 1/2 не передбачено (0 грн).
 */
export function getFopConfigForYear(taxYear: number) {
    const minWage = getFopMinWage(taxYear);
    return {
        group1: {
            annualRevenueLimit: 167 * minWage,           // ПКУ ст. 291.4 пп.1
            singleTaxMonthly:   round2(minWage * 0.10),  // 10% мін. зарплати (ПКУ ст. 293.2)
            militaryLevyMonthly: taxYear >= 2025 ? round2(minWage * 0.10) : 0,  // Закон № 4015-IX
        },
        group2: {
            annualRevenueLimit: 834 * minWage,           // ПКУ ст. 291.4 пп.2
            singleTaxMonthly:   round2(minWage * 0.20),  // 20% мін. зарплати (ПКУ ст. 293.2)
            militaryLevyMonthly: taxYear >= 2025 ? round2(minWage * 0.10) : 0,  // Закон № 4015-IX
        },
        group3: {
            annualRevenueLimit: 1_167 * minWage,         // ПКУ ст. 291.4 пп.3
            singleTaxRate:     0.05,
            vatSingleTaxRate:  0.03,
            militaryLevyRate:  taxYear >= 2024 ? 0.01 : 0,  // 1% з 01.08.2024 (Закон № 4015-IX)
        },
    };
}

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
        taxPayment: '1 August (year+1)'
    },
    forms: {
        annualReturn: 'Declaration of property status and income'
    }
} as const;
