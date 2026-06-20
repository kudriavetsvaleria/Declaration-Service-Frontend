import { DEFAULT_PROFILE, type TaxProfile, type LocalizedString } from "./types";

export type ManualReference = {
  label: string;
  url: string;
};

export type ManualExpected = {
  estimatedTaxPLN: number;
  notes: LocalizedString;
  references: ManualReference[];
};

export type PolandTestCase = {
  taxYear: number;
  title: LocalizedString;
  shortDescription: LocalizedString;
  profile: TaxProfile;
  manual: ManualExpected;
};

function createBaseProfile(taxYear: number): TaxProfile {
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

const commonRefs: ManualReference[] = [
  { label: "podatki.gov.pl – skala podatkowa", url: "https://www.podatki.gov.pl/pit/" },
  { label: "podatki.gov.pl – PIT-37/PIT-36/PIT-28", url: "https://www.podatki.gov.pl/pit/formularze-pit/" },
  { label: "gov.pl – rozliczenie PIT", url: "https://www.gov.pl/web/finanse/rozlicz-pit" },
];

function case2024(): PolandTestCase {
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
    title: { uk: "Кейс 1: Одинокий з 4 дітьми, зарплата + оренда + дивіденди", en: "Case 1: Single parent with 4 children, salary + rent + dividends" },
    shortDescription: { uk: "Перевірка single-parent, children deduction, mix regular/special income.", en: "Validates single-parent filing, child deductions, mixed regular/special income." },
    profile: p,
    manual: {
      estimatedTaxPLN: 2280,
      notes: {
        uk: "Ручний розрахунок за офіційними ставками PIT 2024: skala 12/32 з вирахуванням ZUS працівника 13.71%, KUP 3000, ulga na dzieci (4 дітей повністю поглинає прогресивний PIT), окремий податок 19% на дивіденди.",
        en: "Manual calculation per official 2024 PIT rates: 12/32 scale with employee ZUS 13.71% deduction, KUP 3000, child tax credit (4 children fully absorbs progressive PIT), separate 19% on dividends.",
      },
      references: commonRefs,
    },
  };
}

function case2023(): PolandTestCase {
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
    title: { uk: "Кейс 2: Подружжя без дітей, спільне декларування", en: "Case 2: Married couple, no children, joint filing" },
    shortDescription: { uk: "Перевірка JOINT_SPOUSE на skala podatkowa.", en: "Validates JOINT_SPOUSE mode on the progressive tax scale." },
    profile: p,
    manual: {
      estimatedTaxPLN: 12486.16,
      notes: {
        uk: "Еталон: спільний розрахунок через поділ бази на 2 та множення результату на 2.",
        en: "Benchmark: joint calculation by halving the base, applying the scale, then doubling the result.",
      },
      references: commonRefs,
    },
  };
}

function case2022(): PolandTestCase {
  const p = createBaseProfile(2022);
  p.residencePeriods = [{ country: "BG", start: "2022-01-01", end: "2022-12-31" }];
  p.centerOfVitalInterests = "BG";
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
    title: { uk: "Кейс 3: Нерезидент, дохід із Польщі", en: "Case 3: Non-resident with Polish-source income" },
    shortDescription: { uk: "Перевірка обов'язку подачі та базового PIT для non-resident.", en: "Validates filing obligation and basic PIT for a non-resident." },
    profile: p,
    manual: {
      estimatedTaxPLN: 2749.91,
      notes: {
        uk: "Ручний розрахунок за доходом польського джерела для нерезидента.",
        en: "Manual calculation based on Polish-source income for a non-resident taxpayer.",
      },
      references: commonRefs,
    },
  };
}

function case2021(): PolandTestCase {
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
    title: { uk: "Кейс 4: Ryczałt (PIT-28) + оренда", en: "Case 4: Lump-sum tax (PIT-28) + rental" },
    shortDescription: { uk: "Перевірка lump sum без kwota wolna та без звичайних deductions.", en: "Validates lump-sum regime without kwota wolna and standard deductions." },
    profile: p,
    manual: {
      estimatedTaxPLN: 23810,
      notes: {
        uk: "Еталон з урахуванням ryczałt ставки для бізнесу і 8.5%/12.5% для rent.",
        en: "Benchmark accounting for ryczałt rate on business and 8.5%/12.5% on rental income.",
      },
      references: commonRefs,
    },
  };
}

function case2020(): PolandTestCase {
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
    title: { uk: "Кейс 5: Skala + фактичні KUP", en: "Case 5: Progressive scale + actual employment costs" },
    shortDescription: { uk: "Перевірка ACTUAL employment cost та комбінованої бази.", en: "Validates actual employment cost deduction and combined taxable base." },
    profile: p,
    manual: {
      estimatedTaxPLN: 19134.42,
      notes: {
        uk: "Еталон вручну з врахуванням KUP і kwota wolna у прогресивному режимі.",
        en: "Manual benchmark accounting for KUP and kwota wolna in progressive mode.",
      },
      references: commonRefs,
    },
  };
}

function case2019(): PolandTestCase {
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
    title: { uk: "Кейс 6: Працівник до 26 років", en: "Case 6: Employee under 26 (ulga dla młodych)" },
    shortDescription: { uk: "Перевірка ulga dla młodych.", en: "Validates the under-26 tax relief (ulga dla młodych)." },
    profile: p,
    manual: {
      estimatedTaxPLN: 0,
      notes: {
        uk: "Еталон враховує обмеження пільги для доходів до 26 років.",
        en: "Benchmark accounts for the income cap of the under-26 relief.",
      },
      references: commonRefs,
    },
  };
}

function case2018(): PolandTestCase {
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
    title: { uk: "Кейс 7: Іноземний дохід + tax credit", en: "Case 7: Foreign income + tax credit" },
    shortDescription: { uk: "Перевірка foreign tax credit з лімітом за пропорцією.", en: "Validates foreign tax credit capped by proportional limit." },
    profile: p,
    manual: {
      estimatedTaxPLN: 5669.31,
      notes: {
        uk: "Еталон: метод CREDIT, зарахування не вище пропорційного обмеження.",
        en: "Benchmark: CREDIT method, credit capped at the proportional limit.",
      },
      references: commonRefs,
    },
  };
}

function case2017(): PolandTestCase {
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
    title: { uk: "Кейс 8: Single parent + 1 дитина", en: "Case 8: Single parent + 1 child" },
    shortDescription: { uk: "Перевірка single parent split-base + child deduction.", en: "Validates single-parent split-base calculation with one child deduction." },
    profile: p,
    manual: {
      estimatedTaxPLN: 0,
      notes: {
        uk: "Еталон вручну для single parent з одним утриманцем.",
        en: "Manual benchmark for single parent with one dependent child.",
      },
      references: commonRefs,
    },
  };
}

function case2016(): PolandTestCase {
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
    title: { uk: "Кейс 9: Podatek liniowy (19%)", en: "Case 9: Flat-rate tax (podatek liniowy, 19%)" },
    shortDescription: { uk: "Перевірка flat rate режиму без поділу на filing modes.", en: "Validates flat-rate regime without filing mode split." },
    profile: p,
    manual: {
      estimatedTaxPLN: 26030,
      notes: {
        uk: "Еталон за liniowy 19% на базі після базових коригувань.",
        en: "Benchmark applying the 19% liniowy rate on the base after basic adjustments.",
      },
      references: commonRefs,
    },
  };
}

function case2015(): PolandTestCase {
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
    title: { uk: "Кейс 10: Лише пасивні доходи (interest + dividend)", en: "Case 10: Passive income only (interest + dividend)" },
    shortDescription: { uk: "Перевірка спеціальних ставок без зарплатних доходів.", en: "Validates special rates with no employment income." },
    profile: p,
    manual: {
      estimatedTaxPLN: 5320,
      notes: {
        uk: "Еталон: окреме оподаткування пасивних доходів за фіксованими ставками.",
        en: "Benchmark: separate taxation of passive income at fixed flat rates.",
      },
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

export const POLAND_TEST_CASES_BY_YEAR: Record<number, PolandTestCase> = testCases.reduce(
  (acc, item) => {
    acc[item.taxYear] = item;
    return acc;
  },
  {} as Record<number, PolandTestCase>
);

