import { DEFAULT_PROFILE } from "./types";
import { POLAND_TEST_CASES_BY_YEAR } from "./pl-test-cases";
function createBgCase2024() {
    const profile = {
        ...structuredClone(DEFAULT_PROFILE),
        taxYear: 2024,
        residencePeriods: [{ country: "BG", start: "2024-01-01", end: "2024-12-31" }],
        centerOfVitalInterests: "BG",
        taxRegime: "PROGRESSIVE",
        incomes: [
            {
                id: "bg-i1",
                category: "EMPLOYMENT",
                sourceCountry: "BG",
                grossAmount: 2400,
                period: "MONTH",
                currency: "EUR",
                taxWithheld: 180,
                hasProofOfTax: true,
            },
            {
                id: "bg-i2",
                category: "RENT",
                sourceCountry: "BG",
                grossAmount: 3200,
                period: "YEAR",
                currency: "EUR",
                taxWithheld: 0,
                hasProofOfTax: true,
            },
        ],
    };
    return {
        id: "BG-2024-1",
        countryCode: "BG",
        taxYear: 2024,
        title: "BG sanity: зарплата + оренда",
        shortDescription: "Базовий валідаційний кейс для болгарської гілки (EUR).",
        profile,
        manual: {
            estimatedTax: 2730,
            currency: "EUR",
            tolerance: 250,
            notes: "Опорний ручний розрахунок для швидкого regression-check у болгарській гілці.",
            references: [{ label: "NRA Bulgaria", url: "https://nra.bg/" }],
        },
    };
}
const plCases = Object.values(POLAND_TEST_CASES_BY_YEAR).map((c, idx) => ({
    id: `PL-${c.taxYear}-${idx + 1}`,
    countryCode: "PL",
    taxYear: c.taxYear,
    title: c.title,
    shortDescription: c.shortDescription,
    profile: c.profile,
    manual: {
        estimatedTax: c.manual.estimatedTaxPLN,
        currency: "PLN",
        tolerance: 300,
        notes: c.manual.notes,
        references: c.manual.references,
    },
}));
export const VALIDATION_SUITES = [
    {
        countryCode: "PL",
        countryName: "Poland",
        currency: "PLN",
        cases: plCases.sort((a, b) => b.taxYear - a.taxYear),
    },
    {
        countryCode: "BG",
        countryName: "Bulgaria",
        currency: "EUR",
        cases: [createBgCase2024()],
    },
];
export const ALL_VALIDATION_CASES = VALIDATION_SUITES.flatMap((s) => s.cases);
export function getValidationCase(countryCode, taxYear) {
    return ALL_VALIDATION_CASES.find((c) => c.countryCode === countryCode && c.taxYear === taxYear);
}
