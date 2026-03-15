export const DEFAULT_PROFILE = {
    meta: { version: '3.3.0' },
    taxYear: 2024,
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
    financialAssistance: undefined,
    submissionIntent: 'INSTRUCTIONS'
};
