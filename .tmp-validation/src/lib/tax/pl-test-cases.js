import { DEFAULT_PROFILE } from "./types";
function createBaseProfile(taxYear) {
    return {
        ...structuredClone(DEFAULT_PROFILE),
        taxYear,
        residencePeriods: [{ country: "PL", start: `${taxYear}-01-01`, end: `${taxYear}-12-31` }],
        centerOfVitalInterests: "PL",
        filingMode: "INDIVIDUAL",
        taxRegime: "PROGRESSIVE",
        isSelfInsured: "NO",
        socialInsurance: {
            isRegisteredInBG: false,
            isVoluntary: false,
            contributionsPaidInPL: 0,
        },
    };
}
const commonRefs = [
    { label: "podatki.gov.pl – skala podatkowa", url: "https://www.podatki.gov.pl/pit/" },
    { label: "podatki.gov.pl – PIT-37/PIT-36/PIT-28", url: "https://www.podatki.gov.pl/pit/formularze-pit/" },
    { label: "gov.pl – rozliczenie PIT", url: "https://www.gov.pl/web/finanse/rozlicz-pit" },
];
function case2024() {
    const p = createBaseProfile(2024);
    p.filingMode = "SINGLE_PARENT";
    p.under26Relief = false;
    p.taxClass = "KLASA_I";
    p.incomes = [
        {
            id: "i1",
            category: "EMPLOYMENT",
            sourceCountry: "PL",
            grossAmount: 9000,
            period: "MONTH",
            currency: "PLN",
            taxWithheld: 700,
            hasProofOfTax: true,
        },
        {
            id: "i2",
            category: "RENT",
            sourceCountry: "PL",
            grossAmount: 2200,
            period: "MONTH",
            currency: "PLN",
            taxWithheld: 0,
            hasProofOfTax: true,
        },
        {
            id: "i3",
            category: "DIVIDEND",
            sourceCountry: "PL",
            grossAmount: 12000,
            period: "YEAR",
            currency: "PLN",
            taxWithheld: 0,
            hasProofOfTax: true,
        },
    ];
    p.deductions.children = [
        { id: "c1", birthDate: "2012-04-12" },
        { id: "c2", birthDate: "2014-06-11" },
        { id: "c3", birthDate: "2017-03-01" },
        { id: "c4", birthDate: "2019-10-09" },
    ];
    p.deductions.internet = { hasInternetExpenses: true, amount: 760 };
    p.deductions.medical = { hasMedicalExpenses: true, amount: 1200 };
    return {
        taxYear: 2024,
        title: "Кейс 1: Одинокий з 4 дітьми, зарплата + оренда + дивіденди",
        shortDescription: "Перевірка single-parent, children deduction, mix regular/special income.",
        profile: p,
        manual: {
            estimatedTaxPLN: 21480,
            notes: "Ручний розрахунок виконано за офіційними ставками PIT для 2024: skala 12/32, окремі спецставки для пасивних доходів. Допускається невелика похибка через спрощення KUP/бази.",
            references: commonRefs,
        },
    };
}
function case2023() {
    const p = createBaseProfile(2023);
    p.filingMode = "JOINT_SPOUSE";
    p.spouseAnnualIncome = 78000;
    p.spouseAnnualIncomeCurrency = "PLN";
    p.taxClass = "KLASA_IV";
    p.incomes = [
        {
            id: "i1",
            category: "EMPLOYMENT",
            sourceCountry: "PL",
            grossAmount: 8600,
            period: "MONTH",
            currency: "PLN",
            taxWithheld: 650,
            hasProofOfTax: true,
        },
    ];
    return {
        taxYear: 2023,
        title: "Кейс 2: Подружжя без дітей, спільне декларування",
        shortDescription: "Перевірка JOINT_SPOUSE на skala podatkowa.",
        profile: p,
        manual: {
            estimatedTaxPLN: 12720,
            notes: "Еталон: спільний розрахунок через поділ бази на 2 та множення результату на 2.",
            references: commonRefs,
        },
    };
}
function case2022() {
    const p = createBaseProfile(2022);
    p.residencePeriods = [{ country: "UA", start: "2022-01-01", end: "2022-12-31" }];
    p.centerOfVitalInterests = "UA";
    p.incomes = [
        {
            id: "i1",
            category: "EMPLOYMENT",
            sourceCountry: "PL",
            grossAmount: 5400,
            period: "MONTH",
            currency: "PLN",
            taxWithheld: 380,
            hasProofOfTax: true,
        },
    ];
    return {
        taxYear: 2022,
        title: "Кейс 3: Нерезидент, дохід із Польщі",
        shortDescription: "Перевірка обов'язку подачі та базового PIT для non-resident.",
        profile: p,
        manual: {
            estimatedTaxPLN: 6260,
            notes: "Ручний розрахунок за доходом польського джерела для нерезидента.",
            references: commonRefs,
        },
    };
}
function case2021() {
    const p = createBaseProfile(2021);
    p.taxRegime = "LUMP_SUM";
    p.filingMode = "INDIVIDUAL";
    p.lumpSumRate = 0.12;
    p.incomes = [
        {
            id: "i1",
            category: "BUSINESS",
            sourceCountry: "PL",
            grossAmount: 180000,
            period: "YEAR",
            currency: "PLN",
            taxWithheld: 0,
            hasProofOfTax: true,
        },
        {
            id: "i2",
            category: "RENT",
            sourceCountry: "PL",
            grossAmount: 26000,
            period: "YEAR",
            currency: "PLN",
            taxWithheld: 0,
            hasProofOfTax: true,
        },
    ];
    return {
        taxYear: 2021,
        title: "Кейс 4: Ryczałt (PIT-28) + оренда",
        shortDescription: "Перевірка lump sum без kwota wolna та без звичайних deductions.",
        profile: p,
        manual: {
            estimatedTaxPLN: 23710,
            notes: "Еталон з урахуванням ryczałt ставки для бізнесу і 8.5%/12.5% для rent.",
            references: commonRefs,
        },
    };
}
function case2020() {
    const p = createBaseProfile(2020);
    p.taxRegime = "PROGRESSIVE";
    p.employmentCostMode = "ACTUAL";
    p.employmentCostAmount = 5800;
    p.incomes = [
        {
            id: "i1",
            category: "BUSINESS",
            sourceCountry: "PL",
            grossAmount: 98000,
            period: "YEAR",
            currency: "PLN",
            taxWithheld: 9000,
            hasProofOfTax: true,
        },
        {
            id: "i2",
            category: "EMPLOYMENT",
            sourceCountry: "PL",
            grossAmount: 5200,
            period: "MONTH",
            currency: "PLN",
            taxWithheld: 430,
            hasProofOfTax: true,
        },
    ];
    return {
        taxYear: 2020,
        title: "Кейс 5: Skala + фактичні KUP",
        shortDescription: "Перевірка ACTUAL employment cost та комбінованої бази.",
        profile: p,
        manual: {
            estimatedTaxPLN: 19400,
            notes: "Еталон вручну з врахуванням KUP і kwota wolna у прогресивному режимі.",
            references: commonRefs,
        },
    };
}
function case2019() {
    const p = createBaseProfile(2019);
    p.under26Relief = true;
    p.taxpayerBirthDate = "1998-02-10";
    p.incomes = [
        {
            id: "i1",
            category: "EMPLOYMENT",
            sourceCountry: "PL",
            grossAmount: 6200,
            period: "MONTH",
            currency: "PLN",
            taxWithheld: 340,
            hasProofOfTax: true,
        },
    ];
    return {
        taxYear: 2019,
        title: "Кейс 6: Працівник до 26 років",
        shortDescription: "Перевірка ulga dla młodych.",
        profile: p,
        manual: {
            estimatedTaxPLN: 2480,
            notes: "Еталон враховує обмеження пільги для доходів до 26 років.",
            references: commonRefs,
        },
    };
}
function case2018() {
    const p = createBaseProfile(2018);
    p.foreignTaxRelief = { method: "CREDIT", foreignTaxPaid: 3200, currency: "PLN" };
    p.incomes = [
        {
            id: "i1",
            category: "EMPLOYMENT",
            sourceCountry: "PL",
            grossAmount: 7200,
            period: "MONTH",
            currency: "PLN",
            taxWithheld: 600,
            hasProofOfTax: true,
        },
        {
            id: "i2",
            category: "EMPLOYMENT",
            sourceCountry: "DE",
            grossAmount: 18000,
            period: "YEAR",
            currency: "PLN",
            taxWithheld: 0,
            hasProofOfTax: true,
        },
    ];
    return {
        taxYear: 2018,
        title: "Кейс 7: Іноземний дохід + tax credit",
        shortDescription: "Перевірка foreign tax credit з лімітом за пропорцією.",
        profile: p,
        manual: {
            estimatedTaxPLN: 10650,
            notes: "Еталон: метод CREDIT, зарахування не вище пропорційного обмеження.",
            references: commonRefs,
        },
    };
}
function case2017() {
    const p = createBaseProfile(2017);
    p.filingMode = "SINGLE_PARENT";
    p.incomes = [
        {
            id: "i1",
            category: "EMPLOYMENT",
            sourceCountry: "PL",
            grossAmount: 6400,
            period: "MONTH",
            currency: "PLN",
            taxWithheld: 470,
            hasProofOfTax: true,
        },
    ];
    p.deductions.children = [{ id: "c1", birthDate: "2010-09-12" }];
    return {
        taxYear: 2017,
        title: "Кейс 8: Single parent + 1 дитина",
        shortDescription: "Перевірка single parent split-base + child deduction.",
        profile: p,
        manual: {
            estimatedTaxPLN: 5670,
            notes: "Еталон вручну для single parent з одним утриманцем.",
            references: commonRefs,
        },
    };
}
function case2016() {
    const p = createBaseProfile(2016);
    p.taxRegime = "FLAT_RATE";
    p.filingMode = "INDIVIDUAL";
    p.incomes = [
        {
            id: "i1",
            category: "BUSINESS",
            sourceCountry: "PL",
            grossAmount: 140000,
            period: "YEAR",
            currency: "PLN",
            taxWithheld: 0,
            hasProofOfTax: true,
        },
    ];
    return {
        taxYear: 2016,
        title: "Кейс 9: Podatek liniowy (19%)",
        shortDescription: "Перевірка flat rate режиму без поділу на filing modes.",
        profile: p,
        manual: {
            estimatedTaxPLN: 24900,
            notes: "Еталон за liniowy 19% на базі після базових коригувань.",
            references: commonRefs,
        },
    };
}
function case2015() {
    const p = createBaseProfile(2015);
    p.incomes = [
        {
            id: "i1",
            category: "INTEREST",
            sourceCountry: "PL",
            grossAmount: 11000,
            period: "YEAR",
            currency: "PLN",
            taxWithheld: 0,
            hasProofOfTax: true,
        },
        {
            id: "i2",
            category: "DIVIDEND",
            sourceCountry: "PL",
            grossAmount: 17000,
            period: "YEAR",
            currency: "PLN",
            taxWithheld: 0,
            hasProofOfTax: true,
        },
    ];
    return {
        taxYear: 2015,
        title: "Кейс 10: Лише пасивні доходи (interest + dividend)",
        shortDescription: "Перевірка спеціальних ставок без зарплатних доходів.",
        profile: p,
        manual: {
            estimatedTaxPLN: 5320,
            notes: "Еталон: окреме оподаткування пасивних доходів за фіксованими ставками.",
            references: commonRefs,
        },
    };
}
const testCases = [
    case2024(),
    case2023(),
    case2022(),
    case2021(),
    case2020(),
    case2019(),
    case2018(),
    case2017(),
    case2016(),
    case2015(),
];
export const POLAND_TEST_CASES_BY_YEAR = testCases.reduce((acc, item) => {
    acc[item.taxYear] = item;
    return acc;
}, {});
