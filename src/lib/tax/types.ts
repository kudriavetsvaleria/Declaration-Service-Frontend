export type LocalizedString = { uk: string; en: string };

export type ResidenceStatus = 'RESIDENT' | 'NON_RESIDENT' | 'UNCERTAIN';
export type ObligationVerdict = 'MUST_FILE' | 'LIKELY_MUST_FILE' | 'LIKELY_NO_FILE' | 'UNCERTAIN';
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type Severity = 'INFO' | 'WARNING' | 'BLOCKING';

export interface CalculationBreakdownItem {
    section: 'income' | 'social' | 'deduction' | 'tax' | 'credit' | 'payment' | 'fop' | 'selfemployed' | 'summary';
    label: string;
    amount: number;
    rate?: number;
    base?: number;
    currency?: string;
    note?: string;
}

export interface TaxProfile {
    meta: { version: string };
    taxYear: number;
    residencePeriods: Array<{ country: string; start: string; end: string }>;
    hasWorkLocationMismatch: boolean;
    workPeriods: Array<{ country: string; start: string; end: string }>;
    centerOfVitalInterests: string;
    
    // Poland-specific fields
    taxClass?: 'KLASA_I' | 'KLASA_II' | 'KLASA_III' | 'KLASA_IV' | 'KLASA_V'; // Tax class for Poland
    taxRegime?: 'PROGRESSIVE' | 'FLAT_RATE' | 'LUMP_SUM'; // Tax regime for Poland
    filingMode?: 'INDIVIDUAL' | 'JOINT_SPOUSE' | 'SINGLE_PARENT'; // Filing mode for Poland
    spouseAnnualIncome?: number; // Annual spouse income for JOINT_SPOUSE mode
    spouseAnnualIncomeCurrency?: string; // Currency for spouse income
    lumpSumRate?: number; // Ryczałt rate, e.g. 0.085
    taxpayerBirthDate?: string; // YYYY-MM-DD for age-based reliefs
    under26Relief?: boolean; // User confirmation for ulga dla mlodych
    employmentCostMode?: 'STANDARD' | 'INCREASED' | 'ACTUAL'; // KUP mode
    employmentCostAmount?: number; // Custom KUP amount when ACTUAL
    entrepreneurStatus?: 'NONE' | 'FOP';
    fopGroup?: '1' | '2' | '3' | 'GENERAL';
    fopVatRegistered?: boolean;
    fopAnnualRevenue?: number;
    fopAnnualExpenses?: number;
    fopCurrency?: string;

    // ── Generic self-employment (BG / PL / DE / FR / ES) ─────────────────────
    // Which self-employed status does the person hold in the residence country?
    //  JDG             - Poland  (Jednoosobowa działalność gospodarcza)
    //  SVOBODNA_PRAKTIKA - Bulgaria (свободна практика - freelancer/professional)
    //  ET_BG           - Bulgaria (Едноличен търговец - sole trader)
    //  FREIBERUFLER    - Germany  (liberal-profession freelancer)
    //  GEWERBETREIBENDER - Germany (commercial sole trader + Gewerbesteuer)
    //  MICRO_ENTREPRENEUR - France (auto-entrepreneur)
    //  AUTONOMO        - Spain   (autónomo)
    selfEmployedStatus?: 'NONE' | 'JDG' | 'SVOBODNA_PRAKTIKA' | 'ET_BG' | 'FREIBERUFLER' | 'GEWERBETREIBENDER' | 'MICRO_ENTREPRENEUR' | 'AUTONOMO';
    selfEmployedRevenue?: number;       // Annual gross revenue in residence-country currency
    selfEmployedExpenses?: number;      // Declared annual expenses (0 = use standard %)
    selfEmployedUseStandardExpenses?: boolean; // true = apply statutory % deduction
    selfEmployedActivityType?: 'COMMERCIAL' | 'SERVICES' | 'LIBERAL'; // FR micro / ES autónomo
    selfEmployedCurrency?: string;      // Currency of selfEmployedRevenue (defaults to country currency)

    // Transient UI state - not persisted/serialised to the user
    pendingResidenceCountry?: string;   // Country selected but not yet confirmed (applied on "Далі")
    foreignTaxRelief?: {
        method: 'NONE' | 'EXEMPTION' | 'CREDIT';
        foreignTaxPaid: number;
        currency?: string;
    };

    // Spain: selected autonomous community (affects regional IRPF portion)
    autonomousCommunity?: string;

    // France-specific tax credits and deductions
    frChildCareExpenses?: number;   // Art. 200 quater B CGI — garde d'enfants (< 6 ans), 50%, cap 3 500 EUR/child
    frHomeServiceExpenses?: number; // Art. 199 sexdecies CGI — emploi à domicile, 50%, cap dépenses 12 000 EUR/an
    frFraisReelsEnabled?: boolean;  // true = use actual professional expenses (frais réels) instead of abattement 10%
    frFraisReels?: number;          // Art. 83 CGI — frais réels amount (EUR), replaces 10% forfait when enabled

    // Poland: entrepreneur status (affects IKZE deduction cap)
    plIsEntrepreneur?: boolean;

    // Germany: Kirchensteuer (church tax) — 8% in Bayern & Baden-Württemberg, 9% elsewhere.
    // Levied as a surcharge on income tax for registered church members.
    deChurchTaxRate?: 0 | 0.08 | 0.09;
    // Germany: Pendlerpauschale — distance commuting allowance (§9 Abs. 1 Nr. 4 EStG).
    deCommuteDistanceKm?: number;     // one-way distance home→work in km
    deCommuteWorkingDays?: number;    // working days/year (typically ~220)
    // Germany: Home-Office-Pauschale (§4 Abs. 5 Nr. 6c EStG) — 6 EUR/day, cap 1,260 EUR/year (2023+).
    deHomeOfficeDays?: number;
    // Germany: Kirchensteuer paid during the year — deductible as Sonderausgaben
    // in the *following* year (§10 Abs. 1 Nr. 4 EStG). Negative side: any refund is taxed.
    deChurchTaxPaidPriorYear?: number;
    // Germany: additional Lohnersatzleistungen subject to Progressionsvorbehalt (§32b EStG).
    // ALG I lives in governmentBenefits.alg1Amount; these are other common ones.
    deKrankengeld?: number;       // sick pay from statutory health insurance
    deElterngeld?: number;        // parental allowance
    deKurzarbeitergeld?: number;  // short-time work allowance
    deMutterschaftsgeld?: number; // maternity allowance
    // Germany: own use of property in §23 EStG context — exemption requires own use
    // in the year of sale + the two previous calendar years.
    dePropertyOwnUseFullPeriod?: boolean;
    // Germany: Anschaffungsnebenkosten for §23 EStG gain calculation — notary,
    // Grunderwerbsteuer, broker fees added to acquisition cost.
    dePropertyAcquisitionCosts?: number;
    // Germany: Alleinerziehende (single parent) — §24b EStG Entlastungsbetrag.
    deIsSinglePareWithChildInHousehold?: boolean;
    deAdditionalChildrenInHousehold?: number; // children beyond the first → +240 EUR each
    // Germany: Pendlerpauschale 4 500 EUR cap waiver (§9 Abs. 1 Nr. 4 Satz 2 EStG) —
    // cap does not apply when the taxpayer used their own or a company car.
    deCommuteOwnCar?: boolean;
    // Germany: special flat 7 400 EUR Behinderten-Pauschbetrag for blind / Hilflos
    // (Merkzeichen H, Bl, TBl) — §33b Abs. 3 Satz 3 EStG.
    deDisabilityIsBlindOrHelpless?: boolean;
    // Germany: Kinderbetreuungskosten (§10 Abs. 1 Nr. 5 EStG) — 2/3 deductible,
    // capped at 4 800 EUR/child up to age 14 (or disabled child of any age).
    deChildcareCostsTotal?: number;
    // Germany: Haushaltsnahe Dienstleistungen (§35a Abs. 2 EStG) — 20% direct tax credit,
    // cap 4 000 EUR per year. Cleaning, gardening, in-home care, etc.
    deHouseholdServiceCosts?: number;
    // Germany: Handwerkerleistungen (§35a Abs. 3 EStG) — 20% direct tax credit on labour,
    // cap 1 200 EUR per year. Tradesperson services in the household.
    deCraftsmanLabourCosts?: number;

    // Ukraine FOP: actual ЄСВ paid (overrides the minimum auto-calculation)
    fopUscActual?: number;

    // Status in country (for Ukrainians)
    residenceStatus?: {
        type: 'TEMPORARY_PROTECTION' | 'WORK_VISA' | 'FAMILY_VISA' | 'PERMANENT_RESIDENCE' | 'TEMPORARY_RESIDENCE' | 'EU_CITIZEN' | 'WORK_PERMIT' | 'BUSINESS_VISA' | 'OTHER';
        issueDate?: string; // YYYY-MM-DD
        expiryDate?: string; // YYYY-MM-DD (if applicable)
        otherDescription?: string; // If OTHER
    };

    isSelfInsured: 'YES' | 'NO' | 'UNKNOWN';
    
    // Employment type (for social insurance)
    employmentType?: 'EMPLOYEE' | 'SELF_EMPLOYED' | 'BUSINESS_OWNER' | 'UNEMPLOYED';
    socialInsurance?: {
        isRegisteredInBG: boolean;
        isVoluntary: boolean;
        contributionsPaidInBG?: number;
        // Quarterly advance PIT paid during the year (чл. 67а ЗДДФЛ).
        // Credited against final PIT in the annual tax return (Приложение 3).
        advanceTaxPaidBG?: number;
        contributionsPaidInPL?: number;
        contributionsPaidInDE?: number;  // Germany: Sozialversicherungsbeiträge paid
        contributionsPaidInFR?: number;  // France: cotisations TNS paid (if not micro-entrepreneur)
        contributionsPaidInES?: number;  // Spain: cuota RETA paid (if entered manually)
        contributionsPaidInUkraine?: number;
    };

    employers: Array<{
        id: string;
        name: string;
        country: string;
        isBgEmployer: boolean;
        isPlEmployer?: boolean;
        didEqualization?: boolean;
    }>;

    incomes: Array<{
        id: string;
        employerId?: string;
        category: 'EMPLOYMENT' | 'FREELANCE' | 'BUSINESS' | 'RENT' | 'DIVIDEND' | 'INTEREST' | 'PENSION' | 'ROYALTY' | 'PROPERTY_SALE' | 'OTHER';
        sourceCountry: string;
        workCountry?: string;
        date?: string;
        grossAmount: number;
        currency?: string;
        period?: 'MONTH' | 'YEAR'; // Period for the amount (monthly or annual)
        monthsActive?: number; // Used when period='MONTH' to indicate for how many months income was received (1-12)
        incomeType?: 'GROSS' | 'NET'; // For BUSINESS: whether this is turnover/revenue (GROSS) or net income (NET)
        taxWithheld: number;
        taxPaidCountry?: string;
        hasProofOfTax: boolean;
        pitPaid?: boolean;   // ПДФО / income tax withheld by employer
        esvPaid?: boolean;   // ЄСВ / social contributions withheld by employer
        isFinalTax?: boolean;
        // For BG PROPERTY_SALE: type of property and holding period determine exemption
        propertySaleType?: 'RESIDENTIAL_PRIMARY' | 'RESIDENTIAL_OTHER' | 'COMMERCIAL' | 'LAND' | 'OTHER';
        propertyHoldingYears?: number;   // years owned at sale date
        propertyPurchasePrice?: number;  // acquisition price in income.currency (for gain calc)
        // For Ukrainian income
        isFromUkraine?: boolean;
        taxPaidInUkraine?: number; // Amount of taxes paid in Ukraine
        taxPaidInUkraineCurrency?: string;
        hasUkraineTaxCertificate?: boolean; // Has certificate from Ukrainian tax office
    }>;
    
    // Inheritance and gifts (ст. 174 ПКУ) — UA-specific
    ukraineInheritance?: {
        items: Array<{
            id: string;
            // FIRST_DEGREE: батьки, діти, подружжя, брати/сестри → 0%
            // OTHER_RESIDENT: інші фізособи-резиденти UA → 5% ПДФО + ВЗ
            // NON_RESIDENT: будь-яка особа-нерезидент → 18% ПДФО + ВЗ
            relationshipType: 'FIRST_DEGREE' | 'OTHER_RESIDENT' | 'NON_RESIDENT';
            amount: number;
            currency: string;
            description?: string;
            taxAlreadyPaid?: number; // нотаріус вже утримав
        }>;
    };

    // Assets in Ukraine
    ukraineAssets?: {
        hasProperty: boolean;
        propertyTypes?: Array<'APARTMENT' | 'HOUSE' | 'LAND'>;
        propertyRentalIncome?: number; // Rental income from property
        hasBankAccounts: boolean;
        bankInterestIncome?: number; // Interest from deposits
        hasBusiness: boolean;
        businessOwnership?: number; // Percentage of ownership
        businessType?: string;
        businessDividends?: number;
        soldAssets: boolean;
        soldAssetsDetails?: Array<{
            type: string;
            saleAmount: number;
            taxPaidInUkraine: number;
        }>;
    };
    
    // Country-specific taxable government benefits
    // DE: ALG I triggers Progressionsvorbehalt (§32b EStG) and mandatory filing if >410 EUR
    // FR: ARE (France Travail) is fully taxable income
    // ES: SEPE paro is fully taxable, triggers IRPF filing obligation
    governmentBenefits?: {
        // Germany
        alg1Amount?: number;         // Arbeitslosengeld I (EUR/year) — Progressionsvorbehalt
        buergergeldAmount?: number;  // Bürgergeld (EUR/year) — tax-free, informational only
        // France
        areAmount?: number;          // ARE - Aide au Retour à l'Emploi (EUR/year) — taxable
        // Spain
        sepeAmount?: number;         // SEPE paro/desempleo (EUR/year) — taxable
        // Universal
        humanitarianAidReceived?: boolean; // non-taxable in all 5 countries
    };

    // Financial assistance
    financialAssistance?: {
        receivedGovernmentAid: boolean;
        governmentAidDetails?: Array<{
            type: string;
            amount: number;
            currency: string;
        }>;
        receivedTransfers: boolean;
        transferDetails?: Array<{
            from: 'RELATIVES' | 'FRIENDS' | 'OTHER';
            amount: number;
            currency: string;
        }>;
        receivedHumanitarianAid: boolean;
    };

    documents: Array<{
        id: string;
        type: string;
        relatedIncomeId?: string;
        uploaded?: boolean;
    }>;

    triggers: {
        loans: { givenTotal: number; receivedTotal: number; outstandingTotal: number };
        foreignShares: boolean;
        foreignProperty: boolean;
    };

    // Bulgarian Tax Deductions and Credits (2024)
    deductions: {
        // Children deductions: 600 BGN for 1 child, 1200 for 2, 1800 for 3+
        // Only for children under 18 OR adults who don't work/study
        children: Array<{
            id: string;
            birthDate: string; // YYYY-MM-DD
            isDisabled?: boolean; // 50%+ disability
            isWorking?: boolean; // If adult (18+), is the child working?
            isStudying?: boolean; // If adult (18+), is the child studying?
        }>;
        
        // Disability deduction (for taxpayer or dependents with 50%+ disability)
        hasDisability: boolean;
        disabilityPercentage?: number; // 50-100
        // UA-specific: PSP category (ст. 169 ПКУ)
        disabilityCategory?: 'GROUP_1_2' | 'CHILDHOOD' | 'CHORNOBYL' | 'HERO_UBD';
        
        // Mortgage interest deduction (for young families under 35)
        mortgageInterest: {
            hasMortgage: boolean;
            isYoungFamily: boolean; // Under 35 years old
            interestPaid: number; // Annual interest paid in BGN
            propertyType?: 'PRIMARY' | 'SECONDARY'; // Primary residence only
        };
        
        // Education expenses
        education: {
            hasEducationExpenses: boolean;
            expenses: Array<{
                id: string;
                type: 'SELF' | 'CHILD' | 'SPOUSE';
                amount: number;
                currency?: string;
                description?: string;
                period?: 'MONTH' | 'YEAR'; // чи сума за місяць чи за рік
                months?: number;           // кількість місяців (якщо MONTH)
            }>;
        };
        
        // Voluntary pension and health insurance contributions
        voluntaryContributions: {
            pension: number; // Annual voluntary pension contributions in BGN
            health: number; // Annual voluntary health insurance in BGN
        };
        
        // Charitable donations
        donations: Array<{
            id: string;
            organization: string;
            amount: number;
            currency?: string;
            isPublicBenefit?: boolean;
        }>;
        
        // Home renovation expenses (with contractor)
        homeRenovation: {
            hasRenovation: boolean;
            amount: number; // In BGN
            contractorName?: string;
        };
        
        // EU subsidies (for farmers)
        euSubsidies: {
            received: boolean;
            amount: number; // In BGN
        };
        
        // Cashless payment discount (5% discount if filing online before March 31)
        earlyFilingDiscount: boolean;
        
        // Poland-specific deductions
        // Spouse deduction: up to 1,200 PLN per year (for tax classes III and IV)
        spouse: {
            hasSpouse: boolean;
            amount: number; // Annual amount in PLN (max 1,200)
        };
        
        // Dependents deduction: up to 1,200 PLN per dependent per year
        dependents: {
            hasDependents: boolean;
            dependents: Array<{
                id: string;
                name?: string; // Optional name
                amount: number; // Annual amount in PLN (max 1,200 per dependent)
            }>;
        };
        
        // Medical expenses deduction: up to 7,500 PLN per year
        medical: {
            hasMedicalExpenses: boolean;
            amount: number; // Annual amount in PLN (max 7,500)
        };
        
        // Internet deduction: up to 760 PLN per year (for families with children)
        internet: {
            hasInternetExpenses: boolean;
            amount: number; // Annual amount in PLN (max 760)
        };
        
        // Pension contributions deduction
        // IKZE: deductible from income (Art. 26 §1 pt 2b UPDOF). Limit: ~9,388 PLN (2024).
        // IKE: NOT deductible from income — tax benefit applies only on withdrawal.
        pension: {
            hasPensionContributions: boolean;
            ikze: number; // IKZE contributions in PLN — deductible (limit ~9,388 PLN in 2024)
            ike: number;  // IKE contributions in PLN — NOT an income deduction; shown for reference only
        };
    };

    submissionIntent: 'FILE_NOW' | 'INSTRUCTIONS' | 'SELF';
}

export interface TaxFacts {
    daysInBulgaria: number;
    hasForeignIncome: boolean;
    mayBeSelfInsured: boolean;
    isSelfInsured: boolean;
}

export interface ResidenceResult {
    status: ResidenceStatus;
    confidence: ConfidenceLevel;
    reasons: string[];
}

export interface RiskFlags {
    sourceRuleNeedsVerification: boolean;
    loanThresholdsExceeded: boolean;
    foreignAssetDisclosure: boolean;
    workCountryUndefined: boolean;
    brokenResidencyLogic: boolean;
}

export interface ObligationResult {
    verdict: ObligationVerdict;
    obligationConfidence: ConfidenceLevel;
    reasons: string[];
    annexes: string[];
    riskFlags: RiskFlags;
}

export const DEFAULT_PROFILE: TaxProfile = {
    meta: { version: '3.3.0' },
    taxYear: new Date().getFullYear(),
    residencePeriods: [],
    hasWorkLocationMismatch: false,
    workPeriods: [],
    centerOfVitalInterests: 'UNCERTAIN',
    residenceStatus: undefined,
    filingMode: 'INDIVIDUAL',
    spouseAnnualIncome: 0,
    spouseAnnualIncomeCurrency: 'PLN',
    lumpSumRate: 0.085,
    taxpayerBirthDate: undefined,
    under26Relief: false,
    employmentCostMode: 'STANDARD',
    employmentCostAmount: 0,
    autonomousCommunity: undefined,
    plIsEntrepreneur: false,
    fopUscActual: undefined,
    entrepreneurStatus: 'NONE',
    fopGroup: '3',
    fopVatRegistered: false,
    fopAnnualRevenue: 0,
    fopAnnualExpenses: 0,
    selfEmployedStatus: 'NONE',
    selfEmployedRevenue: 0,
    selfEmployedExpenses: 0,
    selfEmployedUseStandardExpenses: true,
    selfEmployedActivityType: 'SERVICES',
    selfEmployedCurrency: undefined,
    foreignTaxRelief: {
        method: 'NONE',
        foreignTaxPaid: 0,
        currency: 'PLN'
    },
    isSelfInsured: 'NO',
    employmentType: undefined,
    socialInsurance: undefined,
    employers: [],
    incomes: [],
    documents: [],
    triggers: {
        loans: { givenTotal: 0, receivedTotal: 0, outstandingTotal: 0 },
        foreignShares: false,
        foreignProperty: false
    },
    deductions: {
        children: [],
        hasDisability: false,
        disabilityPercentage: undefined,
        mortgageInterest: {
            hasMortgage: false,
            isYoungFamily: false,
            interestPaid: 0,
            propertyType: undefined
        },
        education: {
            hasEducationExpenses: false,
            expenses: []
        },
        voluntaryContributions: {
            pension: 0,
            health: 0
        },
        donations: [],
        homeRenovation: {
            hasRenovation: false,
            amount: 0,
            contractorName: undefined
        },
        euSubsidies: {
            received: false,
            amount: 0
        },
        earlyFilingDiscount: false,
        // Poland-specific deductions
        spouse: {
            hasSpouse: false,
            amount: 0
        },
        dependents: {
            hasDependents: false,
            dependents: []
        },
        medical: {
            hasMedicalExpenses: false,
            amount: 0
        },
        internet: {
            hasInternetExpenses: false,
            amount: 0
        },
        pension: {
            hasPensionContributions: false,
            ikze: 0,
            ike: 0
        }
    },
    ukraineAssets: undefined,
    ukraineInheritance: undefined,
    governmentBenefits: undefined,
    financialAssistance: undefined,
    submissionIntent: 'INSTRUCTIONS'
};
