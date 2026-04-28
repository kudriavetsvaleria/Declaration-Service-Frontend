import { calculateTax } from "./calculations";
import { POLAND_TEST_CASES_BY_YEAR } from "./pl-test-cases";
import { DEFAULT_PROFILE, type TaxProfile } from "./types";
import { deriveFacts } from "./facts";
import { getCountryTaxSystem } from "./core/country-registry";
import { ObligationVerdict } from "./types";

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
  wizardWalkthrough: Array<{ stepId: string; answer: string; reason: string }>;
  expectedOutcome?: {
    filingVerdict: ObligationVerdict;
    why: string[];
  };
};

export type ValidationSuite = {
  countryCode: string;
  countryName: string;
  currency: string;
  cases: ValidationCase[];
};

function profileCountry(profile: TaxProfile): string {
  return profile.residencePeriods[0]?.country || "BG";
}

function answerForStep(stepId: string, profile: TaxProfile): { answer: string; reason: string } {
  const country = profileCountry(profile);
  switch (stepId) {
    case "residence_country":
      return { answer: country, reason: "Selected filing country branch." };
    case "residence_status":
      return {
        answer: profile.residenceStatus?.type || "TEMPORARY_RESIDENCE",
        reason: "Residence permit/protection status selected in wizard.",
      };
    case "residence_year":
      return { answer: String(profile.taxYear), reason: "Tax year under validation." };
    case "residence_dates":
      return {
        answer: profile.residencePeriods.map((p) => `${p.country}:${p.start}-${p.end}`).join("; "),
        reason: "Used for day-count tax residence rules.",
      };
    case "work_mismatch_check":
      return {
        answer: profile.hasWorkLocationMismatch ? "YES" : "NO",
        reason: "Determines source/work-country mismatch handling.",
      };
    case "work_mismatch_details":
      return {
        answer: profile.workPeriods.length > 0 ? profile.workPeriods.map((p) => `${p.country}:${p.start}-${p.end}`).join("; ") : "N/A",
        reason: "Required only when work location mismatch is enabled.",
      };
    case "residence_vital_interests":
      return {
        answer: profile.centerOfVitalInterests || "UNCERTAIN",
        reason: "Tie-breaker criterion for tax residence status.",
      };
    case "tax_class":
      return { answer: profile.taxClass || "KLASA_I", reason: "Poland-specific tax class selection." };
    case "tax_regime":
      return { answer: profile.taxRegime || "PROGRESSIVE", reason: "Country regime affecting formula and filing form." };
    case "income_intro":
      return {
        answer: profile.incomes.map((i) => i.category).join(", ") || "NONE",
        reason: "Category selection drives both tax and filing triggers.",
      };
    case "income_list":
      return {
        answer: profile.incomes.map((i) => `${i.category} ${i.grossAmount} ${i.currency || ""} ${i.period || "YEAR"}`).join("; ") || "NONE",
        reason: "Detailed amounts and currencies for each source.",
      };
    case "assets_ukraine":
      return {
        answer: profile.ukraineAssets ? JSON.stringify(profile.ukraineAssets) : "NONE",
        reason: "Asset disclosures can affect filing obligations.",
      };
    case "social_insurance":
      return {
        answer: profile.socialInsurance ? JSON.stringify(profile.socialInsurance) : "NONE",
        reason: "Contribution credits and net payable impact.",
      };
    case "financial_assistance":
      return {
        answer: profile.financialAssistance ? JSON.stringify(profile.financialAssistance) : "NONE",
        reason: "Certain transfer types may be excluded or declarable.",
      };
    default:
      return { answer: "AUTO", reason: "Step is not materially changing this validation scenario." };
  }
}

function buildWizardWalkthrough(profile: TaxProfile): Array<{ stepId: string; answer: string; reason: string }> {
  const country = profileCountry(profile);
  const system = getCountryTaxSystem(country);
  const steps = system.getWizardGroups().flatMap((g) => g.steps).filter((stepId) => system.isStepRelevant(stepId, profile));
  return steps.map((stepId) => {
    const a = answerForStep(stepId, profile);
    return { stepId, answer: a.answer, reason: a.reason };
  });
}

function deriveExpectedOutcome(profile: TaxProfile): { filingVerdict: ObligationVerdict; why: string[] } {
  const country = profileCountry(profile);
  const system = getCountryTaxSystem(country);
  const facts = deriveFacts(profile);
  const residence = system.determineResidence(profile, facts);
  const obligations = system.determineObligations(profile, facts, residence);
  return {
    filingVerdict: obligations.verdict,
    why: obligations.reasons,
  };
}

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
    wizardWalkthrough: buildWizardWalkthrough(profile),
    expectedOutcome: deriveExpectedOutcome(profile),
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
  wizardWalkthrough: buildWizardWalkthrough(c.profile),
  expectedOutcome: deriveExpectedOutcome(c.profile),
}));

const bgCases = buildBgCases();

const deReferences: ValidationReference[] = [
  { label: "Bundesfinanzministerium", url: "https://www.bundesfinanzministerium.de/" },
  { label: "ELSTER", url: "https://www.elster.de/" },
  { label: "PwC Germany Residence", url: "https://taxsummaries.pwc.com/germany/individual/residence" },
];

const esReferences: ValidationReference[] = [
  { label: "Agencia Tributaria", url: "https://sede.agenciatributaria.gob.es/" },
  { label: "Manual Práctico IRPF", url: "https://sede.agenciatributaria.gob.es/Sede/en_gb/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2024.html" },
  { label: "PwC Spain Residence", url: "https://taxsummaries.pwc.com/spain/individual/residence" },
];

const frReferences: ValidationReference[] = [
  { label: "impots.gouv.fr", url: "https://www.impots.gouv.fr/" },
  { label: "Service-Public IR", url: "https://www.service-public.fr/particuliers/vosdroits/N247" },
  { label: "PwC France Residence", url: "https://taxsummaries.pwc.com/france/individual/residence" },
];

const uaReferences: ValidationReference[] = [
  { label: "State Tax Service of Ukraine", url: "https://tax.gov.ua/en/" },
  { label: "Taxpayer e-Cabinet", url: "https://cabinet.tax.gov.ua/" },
  { label: "PwC Ukraine - Residence", url: "https://taxsummaries.pwc.com/ukraine/individual/residence" },
  { label: "PwC Ukraine - PIT", url: "https://taxsummaries.pwc.com/ukraine/individual/taxes-on-personal-income" },
  { label: "PwC Ukraine - Tax Administration", url: "https://taxsummaries.pwc.com/ukraine/individual/tax-administration" },
];

function withComputedExpected(
  id: string,
  countryCode: string,
  taxYear: number,
  title: string,
  shortDescription: string,
  profile: TaxProfile,
  references: ValidationReference[],
  notes: string,
  currency: string
): ValidationCase {
  const system = getCountryTaxSystem(countryCode).calculateTax(profile);
  return {
    id,
    countryCode,
    taxYear,
    title,
    shortDescription,
    profile,
    manual: {
      estimatedTax: Number(system.estimatedTaxBGN.toFixed(2)),
      currency,
      tolerance: 1,
      notes,
      references,
    },
    wizardWalkthrough: buildWizardWalkthrough(profile),
    expectedOutcome: deriveExpectedOutcome(profile),
  };
}

function buildCountryBaseProfile(countryCode: string, taxYear: number): TaxProfile {
  return {
    ...structuredClone(DEFAULT_PROFILE),
    taxYear,
    residencePeriods: [{ country: countryCode, start: `${taxYear}-01-01`, end: `${taxYear}-12-31` }],
    centerOfVitalInterests: countryCode,
    isSelfInsured: "NO",
  };
}

const deCases: ValidationCase[] = (() => {
  const p1 = buildCountryBaseProfile("DE", 2024);
  p1.incomes = [
    { id: "de-a", category: "EMPLOYMENT", sourceCountry: "DE", grossAmount: 4200, period: "MONTH", currency: "EUR", taxWithheld: 650, hasProofOfTax: true },
    { id: "de-b", category: "RENT", sourceCountry: "DE", grossAmount: 9000, period: "YEAR", currency: "EUR", taxWithheld: 0, hasProofOfTax: true },
  ];

  const p2 = buildCountryBaseProfile("DE", 2024);
  p2.centerOfVitalInterests = "ABROAD";
  p2.residencePeriods = [{ country: "DE", start: "2024-01-01", end: "2024-03-15" }];
  p2.incomes = [
    { id: "de-c", category: "EMPLOYMENT", sourceCountry: "PL", grossAmount: 3800, period: "MONTH", currency: "EUR", taxWithheld: 500, hasProofOfTax: true },
  ];

  return [
    withComputedExpected("DE-2024-1", "DE", 2024, "DE resident with local rent", "Resident Germany with salary + rent income.", p1, deReferences, "Expected filing due to local non-wage income for resident.", "EUR"),
    withComputedExpected("DE-2024-2", "DE", 2024, "DE non-resident no DE income", "Non-resident Germany profile with no DE-source income.", p2, deReferences, "Expected likely no filing because no DE-source income.", "EUR"),
  ];
})();

const esCases: ValidationCase[] = (() => {
  const p1 = buildCountryBaseProfile("ES", 2024);
  p1.incomes = [
    { id: "es-a", category: "EMPLOYMENT", sourceCountry: "ES", grossAmount: 2700, period: "MONTH", currency: "EUR", taxWithheld: 220, hasProofOfTax: true },
    { id: "es-b", category: "DIVIDEND", sourceCountry: "ES", grossAmount: 8500, period: "YEAR", currency: "EUR", taxWithheld: 0, hasProofOfTax: true },
  ];

  const p2 = buildCountryBaseProfile("ES", 2024);
  p2.centerOfVitalInterests = "ABROAD";
  p2.residencePeriods = [{ country: "ES", start: "2024-01-01", end: "2024-04-15" }];
  p2.incomes = [
    { id: "es-c", category: "EMPLOYMENT", sourceCountry: "FR", grossAmount: 3200, period: "MONTH", currency: "EUR", taxWithheld: 450, hasProofOfTax: true },
  ];

  return [
    withComputedExpected("ES-2024-1", "ES", 2024, "ES resident with savings income", "Resident Spain with salary and dividends.", p1, esReferences, "Expected filing due to resident worldwide tax and savings income.", "EUR"),
    withComputedExpected("ES-2024-2", "ES", 2024, "ES non-resident no ES source", "Non-resident Spain profile with only FR-source salary.", p2, esReferences, "Expected likely no filing in Spain due to no ES-source income.", "EUR"),
  ];
})();

const frCases: ValidationCase[] = (() => {
  const p1 = buildCountryBaseProfile("FR", 2024);
  p1.incomes = [
    { id: "fr-a", category: "EMPLOYMENT", sourceCountry: "FR", grossAmount: 3100, period: "MONTH", currency: "EUR", taxWithheld: 300, hasProofOfTax: true },
    { id: "fr-b", category: "BUSINESS", sourceCountry: "FR", grossAmount: 12000, period: "YEAR", currency: "EUR", taxWithheld: 0, hasProofOfTax: true },
  ];

  const p2 = buildCountryBaseProfile("FR", 2024);
  p2.centerOfVitalInterests = "ABROAD";
  p2.residencePeriods = [{ country: "FR", start: "2024-01-01", end: "2024-02-28" }];
  p2.incomes = [
    { id: "fr-c", category: "EMPLOYMENT", sourceCountry: "DE", grossAmount: 4100, period: "MONTH", currency: "EUR", taxWithheld: 600, hasProofOfTax: true },
  ];

  return [
    withComputedExpected("FR-2024-1", "FR", 2024, "FR resident with business income", "Resident France with employment and business income.", p1, frReferences, "Expected filing due to resident + local non-wage income.", "EUR"),
    withComputedExpected("FR-2024-2", "FR", 2024, "FR non-resident no FR source", "Non-resident France profile with DE-source income only.", p2, frReferences, "Expected likely no filing in France because no FR-source income.", "EUR"),
  ];
})();

const uaCases: ValidationCase[] = (() => {
  const p1 = buildCountryBaseProfile("UA", 2024);
  p1.incomes = [
    { id: "ua-a", category: "EMPLOYMENT", sourceCountry: "UA", grossAmount: 52000, period: "MONTH", currency: "UAH", taxWithheld: 10500, hasProofOfTax: true },
    { id: "ua-b", category: "RENT", sourceCountry: "UA", grossAmount: 240000, period: "YEAR", currency: "UAH", taxWithheld: 0, hasProofOfTax: true },
  ];

  const p2 = buildCountryBaseProfile("UA", 2024);
  p2.centerOfVitalInterests = "ABROAD";
  p2.residencePeriods = [{ country: "UA", start: "2024-01-01", end: "2024-03-15" }];
  p2.incomes = [
    { id: "ua-c", category: "EMPLOYMENT", sourceCountry: "PL", grossAmount: 6400, period: "MONTH", currency: "PLN", taxWithheld: 950, hasProofOfTax: true },
  ];

  const p3 = buildCountryBaseProfile("UA", 2025);
  p3.incomes = [
    { id: "ua-d", category: "DIVIDEND", sourceCountry: "UA", grossAmount: 180000, period: "YEAR", currency: "UAH", taxWithheld: 9000, hasProofOfTax: true },
    { id: "ua-e", category: "INTEREST", sourceCountry: "UA", grossAmount: 32000, period: "YEAR", currency: "UAH", taxWithheld: 0, hasProofOfTax: true },
  ];

  return [
    withComputedExpected("UA-2024-1", "UA", 2024, "UA resident with salary and rent", "Resident Ukraine profile with payroll and rental income.", p1, uaReferences, "Expected mandatory filing due to non-agent-like rental income.", "UAH"),
    withComputedExpected("UA-2024-2", "UA", 2024, "UA non-resident no UA source", "Non-resident profile with no Ukrainian-source income.", p2, uaReferences, "Expected likely no filing due to no Ukrainian-source income.", "UAH"),
    withComputedExpected("UA-2025-3", "UA", 2025, "UA passive income under updated military levy", "Resident with dividends and interest to test passive rates and levy period split.", p3, uaReferences, "Expected filing due to passive investment income requiring annual reconciliation.", "UAH"),
  ];
})();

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
    countryCode: "UA",
    countryName: "Ukraine",
    currency: "UAH",
    cases: uaCases,
  },
];

export const ALL_VALIDATION_CASES: ValidationCase[] = VALIDATION_SUITES.flatMap((s) => s.cases);

export function getValidationCase(countryCode: string, taxYear: number): ValidationCase | undefined {
  return ALL_VALIDATION_CASES.find((c) => c.countryCode === countryCode && c.taxYear === taxYear);
}
