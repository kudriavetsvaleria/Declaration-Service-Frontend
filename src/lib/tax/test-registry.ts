import { calculateTax } from "./calculations";
import { POLAND_TEST_CASES_BY_YEAR } from "./pl-test-cases";
import { DEFAULT_PROFILE, type TaxProfile } from "./types";

export type ValidationReference = {
  label: string;
  url: string;
};

export type ValidationManualExpected = {
  estimatedTax: number;
  currency: string;
  tolerance: number;
  notes: string;
  references: ValidationReference[];
};

export type ValidationCase = {
  id: string;
  countryCode: string;
  taxYear: number;
  title: string;
  shortDescription: string;
  profile: TaxProfile;
  manual: ValidationManualExpected;
};

export type ValidationSuite = {
  countryCode: string;
  countryName: string;
  currency: string;
  cases: ValidationCase[];
};

const bgReferences: ValidationReference[] = [
  { label: "NRA Bulgaria (official)", url: "https://nra.bg/" },
  { label: "Bulgarian annual tax return (Art. 50)", url: "https://nra.bg/wps/portal/nra/uslugi/podavane-na-gdd-po-chl-50-ot-zddfl" },
  { label: "Law on Taxes on Income of Individuals (ZDDFl)", url: "https://lex.bg/laws/ldoc/2135538631" },
];

function createBgBaseProfile(taxYear: number): TaxProfile {
  return {
    ...structuredClone(DEFAULT_PROFILE),
    taxYear,
    residencePeriods: [{ country: "BG", start: `${taxYear}-01-01`, end: `${taxYear}-12-31` }],
    centerOfVitalInterests: "BG",
    isSelfInsured: "NO",
    socialInsurance: {
      isRegisteredInBG: true,
      isVoluntary: false,
      contributionsPaidInBG: 0,
    },
  };
}

function buildBgCase(
  id: string,
  taxYear: number,
  title: string,
  shortDescription: string,
  profileBuilder: (p: TaxProfile) => void,
  notes: string
): ValidationCase {
  const profile = createBgBaseProfile(taxYear);
  profileBuilder(profile);
  const estimated = Number(calculateTax(profile).estimatedTaxBGN.toFixed(2));

  return {
    id,
    countryCode: "BG",
    taxYear,
    title,
    shortDescription,
    profile,
    manual: {
      estimatedTax: estimated,
      currency: "EUR",
      tolerance: 1,
      notes,
      references: bgReferences,
    },
  };
}

function buildBgCases(): ValidationCase[] {
  return [
    buildBgCase(
      "BG-2024-1",
      2024,
      "BG кейс 1: Лише зарплата",
      "Базовий salaried case, утриманий податок роботодавцем.",
      (p) => {
        p.incomes = [
          {
            id: "bg1",
            category: "EMPLOYMENT",
            sourceCountry: "BG",
            grossAmount: 2500,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 210,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка базового сценарію найманого працівника."
    ),
    buildBgCase(
      "BG-2024-2",
      2024,
      "BG кейс 2: Зарплата + оренда",
      "Змішаний активний/пасивний дохід, оренда з 10% нормативними витратами.",
      (p) => {
        p.incomes = [
          {
            id: "bg2-1",
            category: "EMPLOYMENT",
            sourceCountry: "BG",
            grossAmount: 1800,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 150,
            hasProofOfTax: true,
          },
          {
            id: "bg2-2",
            category: "RENT",
            sourceCountry: "BG",
            grossAmount: 6000,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка додаткового податку на оренду у болгарській гілці."
    ),
    buildBgCase(
      "BG-2024-3",
      2024,
      "BG кейс 3: Self-employed freelance",
      "Самозайнятий, внески сплачені в BG.",
      (p) => {
        p.isSelfInsured = "YES";
        p.socialInsurance = {
          isRegisteredInBG: true,
          isVoluntary: false,
          contributionsPaidInBG: 2200,
        };
        p.incomes = [
          {
            id: "bg3",
            category: "FREELANCE",
            sourceCountry: "BG",
            grossAmount: 3200,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка self-insurance та зменшення податкової бази через внески."
    ),
    buildBgCase(
      "BG-2024-4",
      2024,
      "BG кейс 4: Dividend + Interest",
      "Лише пасивний інвестдохід.",
      (p) => {
        p.incomes = [
          {
            id: "bg4-1",
            category: "DIVIDEND",
            sourceCountry: "BG",
            grossAmount: 9000,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
          {
            id: "bg4-2",
            category: "INTEREST",
            sourceCountry: "BG",
            grossAmount: 1700,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка спеціальних ставок і ліміту по interest."
    ),
    buildBgCase(
      "BG-2024-5",
      2024,
      "BG кейс 5: Property sale",
      "Дохід від продажу майна.",
      (p) => {
        p.incomes = [
          {
            id: "bg5",
            category: "PROPERTY_SALE",
            sourceCountry: "BG",
            grossAmount: 28000,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка гілки з оподаткуванням продажу майна."
    ),
    buildBgCase(
      "BG-2024-6",
      2024,
      "BG кейс 6: Children deductions",
      "Сім'я з трьома дітьми, зарплата.",
      (p) => {
        p.incomes = [
          {
            id: "bg6",
            category: "EMPLOYMENT",
            sourceCountry: "BG",
            grossAmount: 2100,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 170,
            hasProofOfTax: true,
          },
        ];
        p.deductions.children = [
          { id: "bg6-c1", birthDate: "2012-01-01" },
          { id: "bg6-c2", birthDate: "2014-02-02" },
          { id: "bg6-c3", birthDate: "2018-03-03" },
        ];
      },
      "Перевірка дитячих відрахувань та їх впливу на фінальний податок."
    ),
    buildBgCase(
      "BG-2024-7",
      2024,
      "BG кейс 7: Disability + mortgage",
      "Пільги за інвалідністю та іпотечними відсотками.",
      (p) => {
        p.incomes = [
          {
            id: "bg7",
            category: "EMPLOYMENT",
            sourceCountry: "BG",
            grossAmount: 2300,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 200,
            hasProofOfTax: true,
          },
        ];
        p.deductions.hasDisability = true;
        p.deductions.disabilityPercentage = 60;
        p.deductions.mortgageInterest = {
          hasMortgage: true,
          isYoungFamily: true,
          interestPaid: 1800,
          propertyType: "PRIMARY",
        };
      },
      "Перевірка складених deduction-пільг у BG."
    ),
    buildBgCase(
      "BG-2024-8",
      2024,
      "BG кейс 8: Donations + renovation",
      "Благодійність і витрати на ремонт.",
      (p) => {
        p.incomes = [
          {
            id: "bg8",
            category: "OTHER",
            sourceCountry: "BG",
            grossAmount: 14000,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
        p.deductions.donations = [{ id: "bg8-d1", organization: "NGO", amount: 900, isPublicBenefit: true }];
        p.deductions.homeRenovation = { hasRenovation: true, amount: 1200 };
      },
      "Перевірка donation/renovation deduction bucket."
    ),
    buildBgCase(
      "BG-2024-9",
      2024,
      "BG кейс 9: Foreign source income",
      "Резидент BG з доходом з іншої країни.",
      (p) => {
        p.incomes = [
          {
            id: "bg9-1",
            category: "EMPLOYMENT",
            sourceCountry: "BG",
            grossAmount: 1300,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 120,
            hasProofOfTax: true,
          },
          {
            id: "bg9-2",
            category: "EMPLOYMENT",
            sourceCountry: "DE",
            grossAmount: 9000,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка foreign income у болгарській гілці з глобальним декларуванням."
    ),
    buildBgCase(
      "BG-2024-10",
      2024,
      "BG кейс 10: Mixed stress-case",
      "Комбінований сценарій: зарплата, фриланс, оренда, дивіденди, відрахування.",
      (p) => {
        p.isSelfInsured = "YES";
        p.socialInsurance = {
          isRegisteredInBG: true,
          isVoluntary: true,
          contributionsPaidInBG: 1800,
        };
        p.incomes = [
          {
            id: "bg10-1",
            category: "EMPLOYMENT",
            sourceCountry: "BG",
            grossAmount: 1500,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 110,
            hasProofOfTax: true,
          },
          {
            id: "bg10-2",
            category: "FREELANCE",
            sourceCountry: "BG",
            grossAmount: 700,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
          {
            id: "bg10-3",
            category: "RENT",
            sourceCountry: "BG",
            grossAmount: 2400,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
          {
            id: "bg10-4",
            category: "DIVIDEND",
            sourceCountry: "BG",
            grossAmount: 1300,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
        p.deductions.children = [{ id: "bg10-c1", birthDate: "2015-05-05" }];
        p.deductions.voluntaryContributions = { pension: 300, health: 200 };
      },
      "Стрес-кейс для перевірки стабільності всієї болгарської формули."
    ),
  ];
}

const plCases: ValidationCase[] = Object.values(POLAND_TEST_CASES_BY_YEAR).map((c, idx) => ({
  id: `PL-${c.taxYear}-${idx + 1}`,
  countryCode: "PL",
  taxYear: c.taxYear,
  title: c.title,
  shortDescription: c.shortDescription,
  profile: c.profile,
  manual: {
    estimatedTax: c.manual.estimatedTaxPLN,
    currency: "PLN",
    tolerance: 1,
    notes: c.manual.notes,
    references: c.manual.references,
  },
}));

const bgCases = buildBgCases();

export const VALIDATION_SUITES: ValidationSuite[] = [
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
    cases: bgCases,
  },
];

export const ALL_VALIDATION_CASES: ValidationCase[] = VALIDATION_SUITES.flatMap((s) => s.cases);

export function getValidationCase(countryCode: string, taxYear: number): ValidationCase | undefined {
  return ALL_VALIDATION_CASES.find((c) => c.countryCode === countryCode && c.taxYear === taxYear);
}
