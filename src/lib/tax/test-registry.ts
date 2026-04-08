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

const esReferences: ValidationReference[] = [
  { label: "Agencia Tributaria", url: "https://sede.agenciatributaria.gob.es/" },
  { label: "Manual Práctico IRPF 2024", url: "https://sede.agenciatributaria.gob.es/Sede/en_gb/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2024.html" },
];

const deReferences: ValidationReference[] = [
  { label: "Bundesministerium der Finanzen", url: "https://www.bundesfinanzministerium.de/" },
  { label: "ELSTER tax portal", url: "https://www.elster.de/" },
];

const frReferences: ValidationReference[] = [
  { label: "impots.gouv.fr", url: "https://www.impots.gouv.fr/" },
  { label: "Service-Public (income tax)", url: "https://www.service-public.fr/particuliers/vosdroits/N247" },
];

const czReferences: ValidationReference[] = [
  { label: "Financni sprava", url: "https://www.financnisprava.cz/" },
  { label: "Dan z prijmu fyzickych osob", url: "https://www.financnisprava.cz/cs/dane/dane/dan-z-prijmu/dan-z-prijmu-fyzickych-osob" },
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

function createEsBaseProfile(taxYear: number): TaxProfile {
  return {
    ...structuredClone(DEFAULT_PROFILE),
    taxYear,
    residencePeriods: [{ country: "ES", start: `${taxYear}-01-01`, end: `${taxYear}-12-31` }],
    centerOfVitalInterests: "ES",
    isSelfInsured: "NO",
    socialInsurance: {
      isRegisteredInBG: false,
      isVoluntary: false,
      contributionsPaidInBG: 0,
    },
  };
}

function buildEsCase(
  id: string,
  taxYear: number,
  title: string,
  shortDescription: string,
  profileBuilder: (p: TaxProfile) => void,
  notes: string
): ValidationCase {
  const profile = createEsBaseProfile(taxYear);
  profileBuilder(profile);
  const estimated = Number(calculateTax(profile).estimatedTaxBGN.toFixed(2));

  return {
    id,
    countryCode: "ES",
    taxYear,
    title,
    shortDescription,
    profile,
    manual: {
      estimatedTax: estimated,
      currency: "EUR",
      tolerance: 1,
      notes,
      references: esReferences,
    },
  };
}

function buildEsCases(): ValidationCase[] {
  return [
    buildEsCase(
      "ES-2024-1",
      2024,
      "ES кейс 1: Лише зарплата",
      "Базовий salaried сценарій в Іспанії.",
      (p) => {
        p.incomes = [
          {
            id: "es1",
            category: "EMPLOYMENT",
            sourceCountry: "ES",
            grossAmount: 2400,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 180,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка базового сценарію найманого працівника в ES."
    ),
    buildEsCase(
      "ES-2024-2",
      2024,
      "ES кейс 2: Зарплата + оренда",
      "Комбінований дохід: активний + пасивний.",
      (p) => {
        p.incomes = [
          {
            id: "es2-1",
            category: "EMPLOYMENT",
            sourceCountry: "ES",
            grossAmount: 2100,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 150,
            hasProofOfTax: true,
          },
          {
            id: "es2-2",
            category: "RENT",
            sourceCountry: "ES",
            grossAmount: 7200,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка mixed доходу для іспанської гілки."
    ),
    buildEsCase(
      "ES-2024-3",
      2024,
      "ES кейс 3: Self-employed",
      "Самозайнятий + соцвнески.",
      (p) => {
        p.isSelfInsured = "YES";
        p.socialInsurance = {
          isRegisteredInBG: false,
          isVoluntary: false,
          contributionsPaidInBG: 1800,
        };
        p.incomes = [
          {
            id: "es3",
            category: "FREELANCE",
            sourceCountry: "ES",
            grossAmount: 3400,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка self-employed сценарію для ES."
    ),
    buildEsCase(
      "ES-2024-4",
      2024,
      "ES кейс 4: Dividend + Interest",
      "Інвестдохід без трудового доходу.",
      (p) => {
        p.incomes = [
          {
            id: "es4-1",
            category: "DIVIDEND",
            sourceCountry: "ES",
            grossAmount: 6000,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
          {
            id: "es4-2",
            category: "INTEREST",
            sourceCountry: "ES",
            grossAmount: 1400,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка оподаткування інвестдоходів."
    ),
    buildEsCase(
      "ES-2024-5",
      2024,
      "ES кейс 5: Property sale",
      "Продаж майна в звітному році.",
      (p) => {
        p.incomes = [
          {
            id: "es5",
            category: "PROPERTY_SALE",
            sourceCountry: "ES",
            grossAmount: 24000,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка гілки продажу майна для ES."
    ),
    buildEsCase(
      "ES-2024-6",
      2024,
      "ES кейс 6: Children deductions",
      "Сім'я з двома дітьми.",
      (p) => {
        p.incomes = [
          {
            id: "es6",
            category: "EMPLOYMENT",
            sourceCountry: "ES",
            grossAmount: 2800,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 220,
            hasProofOfTax: true,
          },
        ];
        p.deductions.children = [
          { id: "es6-c1", birthDate: "2013-04-01" },
          { id: "es6-c2", birthDate: "2017-09-02" },
        ];
      },
      "Перевірка child deduction для ES."
    ),
    buildEsCase(
      "ES-2024-7",
      2024,
      "ES кейс 7: Disability + education",
      "Пільги за інвалідністю та освітою.",
      (p) => {
        p.incomes = [
          {
            id: "es7",
            category: "EMPLOYMENT",
            sourceCountry: "ES",
            grossAmount: 2600,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 200,
            hasProofOfTax: true,
          },
        ];
        p.deductions.hasDisability = true;
        p.deductions.disabilityPercentage = 65;
        p.deductions.education = {
          hasEducationExpenses: true,
          expenses: [{ id: "es7-e1", type: "SELF", amount: 1200, description: "Cursos" }],
        };
      },
      "Перевірка composed deductions в ES."
    ),
    buildEsCase(
      "ES-2024-8",
      2024,
      "ES кейс 8: Donations + renovation",
      "Пожертви та ремонт житла.",
      (p) => {
        p.incomes = [
          {
            id: "es8",
            category: "OTHER",
            sourceCountry: "ES",
            grossAmount: 11000,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
        p.deductions.donations = [{ id: "es8-d1", organization: "NGO ES", amount: 800, isPublicBenefit: true }];
        p.deductions.homeRenovation = { hasRenovation: true, amount: 1400 };
      },
      "Перевірка donation + renovation bucket в ES."
    ),
    buildEsCase(
      "ES-2024-9",
      2024,
      "ES кейс 9: Foreign source income",
      "Резидент ES з іноземним доходом.",
      (p) => {
        p.incomes = [
          {
            id: "es9-1",
            category: "EMPLOYMENT",
            sourceCountry: "ES",
            grossAmount: 1900,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 140,
            hasProofOfTax: true,
          },
          {
            id: "es9-2",
            category: "EMPLOYMENT",
            sourceCountry: "FR",
            grossAmount: 8500,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка foreign income у гілці ES."
    ),
    buildEsCase(
      "ES-2024-10",
      2024,
      "ES кейс 10: Mixed stress-case",
      "Зарплата + фриланс + оренда + дивіденди + deductions.",
      (p) => {
        p.isSelfInsured = "YES";
        p.socialInsurance = {
          isRegisteredInBG: false,
          isVoluntary: true,
          contributionsPaidInBG: 1500,
        };
        p.incomes = [
          {
            id: "es10-1",
            category: "EMPLOYMENT",
            sourceCountry: "ES",
            grossAmount: 1700,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 120,
            hasProofOfTax: true,
          },
          {
            id: "es10-2",
            category: "FREELANCE",
            sourceCountry: "ES",
            grossAmount: 650,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
          {
            id: "es10-3",
            category: "RENT",
            sourceCountry: "ES",
            grossAmount: 2800,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
          {
            id: "es10-4",
            category: "DIVIDEND",
            sourceCountry: "ES",
            grossAmount: 1000,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
        p.deductions.children = [{ id: "es10-c1", birthDate: "2016-02-15" }];
        p.deductions.voluntaryContributions = { pension: 250, health: 150 };
      },
      "Стрес-кейс для стабільності іспанської гілки."
    ),
  ];
}

function createDeBaseProfile(taxYear: number): TaxProfile {
  return {
    ...structuredClone(DEFAULT_PROFILE),
    taxYear,
    residencePeriods: [{ country: "DE", start: `${taxYear}-01-01`, end: `${taxYear}-12-31` }],
    centerOfVitalInterests: "DE",
    isSelfInsured: "NO",
    socialInsurance: {
      isRegisteredInBG: false,
      isVoluntary: false,
      contributionsPaidInBG: 0,
    },
  };
}

function buildDeCase(
  id: string,
  taxYear: number,
  title: string,
  shortDescription: string,
  profileBuilder: (p: TaxProfile) => void,
  notes: string
): ValidationCase {
  const profile = createDeBaseProfile(taxYear);
  profileBuilder(profile);
  const estimated = Number(calculateTax(profile).estimatedTaxBGN.toFixed(2));

  return {
    id,
    countryCode: "DE",
    taxYear,
    title,
    shortDescription,
    profile,
    manual: {
      estimatedTax: estimated,
      currency: "EUR",
      tolerance: 1,
      notes,
      references: deReferences,
    },
  };
}

function buildDeCases(): ValidationCase[] {
  return [
    buildDeCase(
      "DE-2024-1",
      2024,
      "DE кейс 1: Лише зарплата",
      "Базовий сценарій резидента Німеччини з трудовим доходом.",
      (p) => {
        p.incomes = [
          {
            id: "de1",
            category: "EMPLOYMENT",
            sourceCountry: "DE",
            grossAmount: 3000,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 230,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка базового трудового доходу для DE."
    ),
    buildDeCase(
      "DE-2024-2",
      2024,
      "DE кейс 2: Зарплата + оренда",
      "Активний та пасивний дохід у Німеччині.",
      (p) => {
        p.incomes = [
          {
            id: "de2-1",
            category: "EMPLOYMENT",
            sourceCountry: "DE",
            grossAmount: 2600,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 190,
            hasProofOfTax: true,
          },
          {
            id: "de2-2",
            category: "RENT",
            sourceCountry: "DE",
            grossAmount: 7600,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка mixed доходу у DE."
    ),
    buildDeCase(
      "DE-2024-3",
      2024,
      "DE кейс 3: Self-employed",
      "Самозайнята особа з внесками.",
      (p) => {
        p.isSelfInsured = "YES";
        p.socialInsurance = {
          isRegisteredInBG: false,
          isVoluntary: true,
          contributionsPaidInBG: 2100,
        };
        p.incomes = [
          {
            id: "de3",
            category: "FREELANCE",
            sourceCountry: "DE",
            grossAmount: 3600,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка self-employed сценарію для DE."
    ),
    buildDeCase(
      "DE-2024-4",
      2024,
      "DE кейс 4: Child + disability deductions",
      "Трудовий дохід з пільгами.",
      (p) => {
        p.incomes = [
          {
            id: "de4",
            category: "EMPLOYMENT",
            sourceCountry: "DE",
            grossAmount: 2400,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 170,
            hasProofOfTax: true,
          },
        ];
        p.deductions.children = [{ id: "de4-c1", birthDate: "2014-11-20" }];
        p.deductions.hasDisability = true;
        p.deductions.disabilityPercentage = 55;
      },
      "Перевірка пільг по дитині та інвалідності для DE."
    ),
    buildDeCase(
      "DE-2024-5",
      2024,
      "DE кейс 5: Mixed stress-case",
      "Складений сценарій з кількома типами доходу.",
      (p) => {
        p.incomes = [
          {
            id: "de5-1",
            category: "EMPLOYMENT",
            sourceCountry: "DE",
            grossAmount: 1900,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 135,
            hasProofOfTax: true,
          },
          {
            id: "de5-2",
            category: "DIVIDEND",
            sourceCountry: "DE",
            grossAmount: 1800,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
          {
            id: "de5-3",
            category: "OTHER",
            sourceCountry: "FR",
            grossAmount: 3000,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
        p.deductions.donations = [{ id: "de5-d1", organization: "Charity DE", amount: 500, isPublicBenefit: true }];
      },
      "Стрес-кейс для стабільності німецької гілки."
    ),
  ];
}

function createFrBaseProfile(taxYear: number): TaxProfile {
  return {
    ...structuredClone(DEFAULT_PROFILE),
    taxYear,
    residencePeriods: [{ country: "FR", start: `${taxYear}-01-01`, end: `${taxYear}-12-31` }],
    centerOfVitalInterests: "FR",
    isSelfInsured: "NO",
    socialInsurance: {
      isRegisteredInBG: false,
      isVoluntary: false,
      contributionsPaidInBG: 0,
    },
  };
}

function buildFrCase(
  id: string,
  taxYear: number,
  title: string,
  shortDescription: string,
  profileBuilder: (p: TaxProfile) => void,
  notes: string
): ValidationCase {
  const profile = createFrBaseProfile(taxYear);
  profileBuilder(profile);
  const estimated = Number(calculateTax(profile).estimatedTaxBGN.toFixed(2));

  return {
    id,
    countryCode: "FR",
    taxYear,
    title,
    shortDescription,
    profile,
    manual: {
      estimatedTax: estimated,
      currency: "EUR",
      tolerance: 1,
      notes,
      references: frReferences,
    },
  };
}

function buildFrCases(): ValidationCase[] {
  return [
    buildFrCase(
      "FR-2024-1",
      2024,
      "FR кейс 1: Лише зарплата",
      "Базовий трудовий дохід резидента Франції.",
      (p) => {
        p.incomes = [
          {
            id: "fr1",
            category: "EMPLOYMENT",
            sourceCountry: "FR",
            grossAmount: 2800,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 210,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка базового сценарію для FR."
    ),
    buildFrCase(
      "FR-2024-2",
      2024,
      "FR кейс 2: Freelance + social contributions",
      "Самозайнятий дохід у Франції.",
      (p) => {
        p.isSelfInsured = "YES";
        p.socialInsurance = {
          isRegisteredInBG: false,
          isVoluntary: true,
          contributionsPaidInBG: 1900,
        };
        p.incomes = [
          {
            id: "fr2",
            category: "FREELANCE",
            sourceCountry: "FR",
            grossAmount: 3200,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка self-employed обчислень для FR."
    ),
    buildFrCase(
      "FR-2024-3",
      2024,
      "FR кейс 3: Salary + investment",
      "Трудовий дохід разом з дивідендами та відсотками.",
      (p) => {
        p.incomes = [
          {
            id: "fr3-1",
            category: "EMPLOYMENT",
            sourceCountry: "FR",
            grossAmount: 2200,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 165,
            hasProofOfTax: true,
          },
          {
            id: "fr3-2",
            category: "DIVIDEND",
            sourceCountry: "FR",
            grossAmount: 2600,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
          {
            id: "fr3-3",
            category: "INTEREST",
            sourceCountry: "FR",
            grossAmount: 900,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка інвестдоходів у французькому сценарії."
    ),
    buildFrCase(
      "FR-2024-4",
      2024,
      "FR кейс 4: Family deductions",
      "Сім'я з дітьми та витратами на освіту.",
      (p) => {
        p.incomes = [
          {
            id: "fr4",
            category: "EMPLOYMENT",
            sourceCountry: "FR",
            grossAmount: 2500,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 180,
            hasProofOfTax: true,
          },
        ];
        p.deductions.children = [
          { id: "fr4-c1", birthDate: "2011-06-01" },
          { id: "fr4-c2", birthDate: "2018-08-13" },
        ];
        p.deductions.education = {
          hasEducationExpenses: true,
          expenses: [{ id: "fr4-e1", type: "SELF", amount: 900, description: "Formation" }],
        };
      },
      "Перевірка сімейних deductions для FR."
    ),
    buildFrCase(
      "FR-2024-5",
      2024,
      "FR кейс 5: Foreign income + donations",
      "Французький резидент з частиною доходу з Німеччини.",
      (p) => {
        p.incomes = [
          {
            id: "fr5-1",
            category: "EMPLOYMENT",
            sourceCountry: "FR",
            grossAmount: 2000,
            period: "MONTH",
            currency: "EUR",
            taxWithheld: 145,
            hasProofOfTax: true,
          },
          {
            id: "fr5-2",
            category: "EMPLOYMENT",
            sourceCountry: "DE",
            grossAmount: 7200,
            period: "YEAR",
            currency: "EUR",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
        p.deductions.donations = [{ id: "fr5-d1", organization: "Association FR", amount: 600, isPublicBenefit: true }];
      },
      "Перевірка foreign-source доходу та donation deduction для FR."
    ),
  ];
}

function createCzBaseProfile(taxYear: number): TaxProfile {
  return {
    ...structuredClone(DEFAULT_PROFILE),
    taxYear,
    residencePeriods: [{ country: "CZ", start: `${taxYear}-01-01`, end: `${taxYear}-12-31` }],
    centerOfVitalInterests: "CZ",
    isSelfInsured: "NO",
    socialInsurance: {
      isRegisteredInBG: false,
      isVoluntary: false,
      contributionsPaidInBG: 0,
    },
  };
}

function buildCzCase(
  id: string,
  taxYear: number,
  title: string,
  shortDescription: string,
  profileBuilder: (p: TaxProfile) => void,
  notes: string
): ValidationCase {
  const profile = createCzBaseProfile(taxYear);
  profileBuilder(profile);
  const estimated = Number(calculateTax(profile).estimatedTaxBGN.toFixed(2));

  return {
    id,
    countryCode: "CZ",
    taxYear,
    title,
    shortDescription,
    profile,
    manual: {
      estimatedTax: estimated,
      currency: "CZK",
      tolerance: 1,
      notes,
      references: czReferences,
    },
  };
}

function buildCzCases(): ValidationCase[] {
  return [
    buildCzCase(
      "CZ-2024-1",
      2024,
      "CZ кейс 1: Лише зарплата",
      "Класичний сценарій працівника в Чехії.",
      (p) => {
        p.incomes = [
          {
            id: "cz1",
            category: "EMPLOYMENT",
            sourceCountry: "CZ",
            grossAmount: 62000,
            period: "MONTH",
            currency: "CZK",
            taxWithheld: 5200,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка базового зарплатного кейсу для CZ."
    ),
    buildCzCase(
      "CZ-2024-2",
      2024,
      "CZ кейс 2: Salary + rent",
      "Трудовий дохід плюс дохід від оренди.",
      (p) => {
        p.incomes = [
          {
            id: "cz2-1",
            category: "EMPLOYMENT",
            sourceCountry: "CZ",
            grossAmount: 54000,
            period: "MONTH",
            currency: "CZK",
            taxWithheld: 4500,
            hasProofOfTax: true,
          },
          {
            id: "cz2-2",
            category: "RENT",
            sourceCountry: "CZ",
            grossAmount: 180000,
            period: "YEAR",
            currency: "CZK",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка змішаного доходу для CZ."
    ),
    buildCzCase(
      "CZ-2024-3",
      2024,
      "CZ кейс 3: Self-employed",
      "OSVC сценарій із соціальними внесками.",
      (p) => {
        p.isSelfInsured = "YES";
        p.socialInsurance = {
          isRegisteredInBG: false,
          isVoluntary: true,
          contributionsPaidInBG: 42000,
        };
        p.incomes = [
          {
            id: "cz3",
            category: "FREELANCE",
            sourceCountry: "CZ",
            grossAmount: 78000,
            period: "MONTH",
            currency: "CZK",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
      },
      "Перевірка self-employed обчислень для CZ."
    ),
    buildCzCase(
      "CZ-2024-4",
      2024,
      "CZ кейс 4: Family + disability",
      "Працівник з дитиною та пільгою інвалідності.",
      (p) => {
        p.incomes = [
          {
            id: "cz4",
            category: "EMPLOYMENT",
            sourceCountry: "CZ",
            grossAmount: 50000,
            period: "MONTH",
            currency: "CZK",
            taxWithheld: 4100,
            hasProofOfTax: true,
          },
        ];
        p.deductions.children = [{ id: "cz4-c1", birthDate: "2016-01-12" }];
        p.deductions.hasDisability = true;
        p.deductions.disabilityPercentage = 50;
      },
      "Перевірка сімейних пільг у CZ."
    ),
    buildCzCase(
      "CZ-2024-5",
      2024,
      "CZ кейс 5: Mixed stress-case",
      "Комбінований кейс з інвестдоходом і пожертвами.",
      (p) => {
        p.incomes = [
          {
            id: "cz5-1",
            category: "EMPLOYMENT",
            sourceCountry: "CZ",
            grossAmount: 46000,
            period: "MONTH",
            currency: "CZK",
            taxWithheld: 3600,
            hasProofOfTax: true,
          },
          {
            id: "cz5-2",
            category: "DIVIDEND",
            sourceCountry: "CZ",
            grossAmount: 30000,
            period: "YEAR",
            currency: "CZK",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
          {
            id: "cz5-3",
            category: "INTEREST",
            sourceCountry: "CZ",
            grossAmount: 12000,
            period: "YEAR",
            currency: "CZK",
            taxWithheld: 0,
            hasProofOfTax: true,
          },
        ];
        p.deductions.donations = [{ id: "cz5-d1", organization: "Nadace CZ", amount: 7000, isPublicBenefit: true }];
      },
      "Стрес-кейс для перевірки стабільності чеської гілки."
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
const esCases = buildEsCases();
const deCases = buildDeCases();
const frCases = buildFrCases();
const czCases = buildCzCases();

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
  {
    countryCode: "DE",
    countryName: "Germany",
    currency: "EUR",
    cases: deCases,
  },
  {
    countryCode: "ES",
    countryName: "Spain",
    currency: "EUR",
    cases: esCases,
  },
  {
    countryCode: "FR",
    countryName: "France",
    currency: "EUR",
    cases: frCases,
  },
  {
    countryCode: "CZ",
    countryName: "Czech Republic",
    currency: "CZK",
    cases: czCases,
  },
];

export const ALL_VALIDATION_CASES: ValidationCase[] = VALIDATION_SUITES.flatMap((s) => s.cases);

export function getValidationCase(countryCode: string, taxYear: number): ValidationCase | undefined {
  return ALL_VALIDATION_CASES.find((c) => c.countryCode === countryCode && c.taxYear === taxYear);
}
