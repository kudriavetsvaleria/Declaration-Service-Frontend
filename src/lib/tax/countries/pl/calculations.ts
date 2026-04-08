// Poland Tax Calculations
import { TaxProfile } from '../../types';
import { TaxCalculationResult } from '../../calculations';
import { assessCalculationConfidence } from '../../confidence';
import { PL_TAX_CONFIG } from './config';

const EXCHANGE_RATES = PL_TAX_CONFIG.exchangeRates;

const SELF_INSURED_CATEGORIES = ['FREELANCE', 'BUSINESS', 'RENT', 'OTHER'];
const SPECIAL_TAX_CATEGORIES = ['DIVIDEND', 'INTEREST', 'PROPERTY_SALE'];
const YOUNG_RELIEF_LIMIT = 85528;

function getRate(currency?: string): number {
    return (EXCHANGE_RATES as Record<string, number>)[currency || 'PLN'] || 1;
}

function getAnnualAmount(amount: number, period?: 'MONTH' | 'YEAR'): number {
    return (amount || 0) * (period === 'MONTH' ? 12 : 1);
}

function toPLN(amount: number, currency?: string, period?: 'MONTH' | 'YEAR'): number {
    return getAnnualAmount(amount, period) * getRate(currency);
}

function isUnder26OnTaxYearEnd(birthDate: string | undefined, taxYear: number): boolean {
    if (!birthDate) return false;
    const birth = new Date(birthDate);
    if (Number.isNaN(birth.getTime())) return false;

    const yearEnd = new Date(`${taxYear}-12-31`);
    let age = yearEnd.getFullYear() - birth.getFullYear();
    const monthDiff = yearEnd.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && yearEnd.getDate() < birth.getDate())) {
        age -= 1;
    }

    return age < 26;
}

/**
 * Progressive PIT (skala) with tax-reducing amount.
 * - up to 120,000 PLN: 12% - 3,600 PLN
 * - above 120,000 PLN: 10,800 PLN + 32% of excess
 */
function calculateProgressiveTax(baseAmount: number): number {
    const base = Math.max(0, baseAmount);
    if (base <= 120000) {
        return Math.max(0, base * 0.12 - 3600);
    }
    return 10800 + (base - 120000) * 0.32;
}

/**
 * Calculate tax for Poland
 */
export function calculateTaxPL(profile: TaxProfile): TaxCalculationResult {
    const calculationConfidence = assessCalculationConfidence(profile);
    let totalIncomePLN = 0;
    let regularIncomePLN = 0;
    let specialIncomeTaxBasePLN = 0;
    let taxPaidPLN = 0;
    let foreignIncomePLN = 0;
    let youthReliefEligibleIncomePLN = 0;
    let lumpSumCoreIncomePLN = 0;

    let dividendIncomePLN = 0;
    let rentIncomePLN = 0;
    let interestIncomePLN = 0;
    let propertySaleIncomePLN = 0;

    const currencyBreakdown: Record<string, number> = {};

    profile.incomes.forEach((income) => {
        const annualAmount = getAnnualAmount(income.grossAmount || 0, income.period);
        const sourceCountry = (income.sourceCountry || '').toUpperCase();
        const currency = income.currency || 'PLN';

        const grossPLN = annualAmount * getRate(currency);
        taxPaidPLN += toPLN(income.taxWithheld || 0, currency, income.period);

        totalIncomePLN += grossPLN;
        currencyBreakdown[currency] = (currencyBreakdown[currency] || 0) + annualAmount;

        if (sourceCountry && sourceCountry !== 'PL') {
            foreignIncomePLN += grossPLN;
        }

        const isLumpSumRent = income.category === 'RENT' && (profile.taxRegime || 'PROGRESSIVE') === 'LUMP_SUM';
        if (SPECIAL_TAX_CATEGORIES.includes(income.category) || isLumpSumRent) {
            specialIncomeTaxBasePLN += grossPLN;
            if (income.category === 'DIVIDEND') dividendIncomePLN += grossPLN;
            if (income.category === 'RENT') rentIncomePLN += grossPLN;
            if (income.category === 'INTEREST') interestIncomePLN += grossPLN;
            if (income.category === 'PROPERTY_SALE') propertySaleIncomePLN += grossPLN;
        } else {
            regularIncomePLN += grossPLN;
            if (['BUSINESS', 'FREELANCE', 'OTHER'].includes(income.category)) {
                lumpSumCoreIncomePLN += grossPLN;
            }
        }

        if (
            profile.under26Relief &&
            isUnder26OnTaxYearEnd(profile.taxpayerBirthDate, profile.taxYear) &&
            (income.category === 'EMPLOYMENT' || income.category === 'FREELANCE')
        ) {
            youthReliefEligibleIncomePLN += grossPLN;
        }
    });

    // ZUS contribution block
    let socialSecurityPLN = 0;
    let healthInsurancePLN = 0;

    const hasSelfInsuredIncome =
        profile.isSelfInsured === 'YES' ||
        profile.incomes.some((i) => SELF_INSURED_CATEGORIES.includes(i.category));

    if (hasSelfInsuredIncome) {
        // Use user-provided paid contributions directly to avoid synthetic liabilities.
        const paidContributions = Math.max(0, profile.socialInsurance?.contributionsPaidInPL || 0);
        socialSecurityPLN = paidContributions * 0.55;
        healthInsurancePLN = paidContributions * 0.45;
    }

    // KUP for employment income (approximation)
    let kupAmount = 0;
    if (profile.employmentCostMode === 'ACTUAL') {
        kupAmount = Math.max(0, profile.employmentCostAmount || 0);
    } else if (profile.employmentCostMode === 'INCREASED') {
        kupAmount = 4500;
    } else {
        kupAmount = 3000;
    }

    // Relief for people under 26
    const youngReliefAmount =
        profile.under26Relief && isUnder26OnTaxYearEnd(profile.taxpayerBirthDate, profile.taxYear)
            ? Math.min(youthReliefEligibleIncomePLN, YOUNG_RELIEF_LIMIT)
            : 0;

    // Prepare regular taxable base (health deduction is not universally applicable).
    let regularTaxableIncome = Math.max(0, regularIncomePLN - socialSecurityPLN - kupAmount - youngReliefAmount);

    // Method for foreign income taxation
    const foreignReliefMethod = profile.foreignTaxRelief?.method || 'NONE';
    if (foreignReliefMethod === 'EXEMPTION') {
        regularTaxableIncome = Math.max(0, regularTaxableIncome - foreignIncomePLN);
    }

    // Deductions
    const deductions = calculateDeductionsPL(profile, regularTaxableIncome);
    // Child relief is modeled as a tax credit (ulga od podatku), not as income-base deduction.
    const childTaxCredit = Math.max(0, deductions.children || 0);
    const incomeBaseDeductions = Math.max(0, deductions.total - childTaxCredit);

    // Main PIT by regime
    const taxRegime = profile.taxRegime || 'PROGRESSIVE';
    let regularTaxPLN = 0;
    let estimatedTaxPLN = 0;

    let appliedDeduction = Math.min(incomeBaseDeductions, regularTaxableIncome);
    let totalTaxableIncomePLN = Math.max(0, regularTaxableIncome - appliedDeduction);

    if (taxRegime === 'FLAT_RATE') {
        regularTaxPLN = totalTaxableIncomePLN * PL_TAX_CONFIG.flatTaxRate;
    } else if (taxRegime === 'LUMP_SUM') {
        // Ryczałt is calculated on revenue base and does not use kwota wolna/deductions.
        const lumpRate = profile.lumpSumRate || 0.085;
        appliedDeduction = 0;
        totalTaxableIncomePLN = Math.max(0, lumpSumCoreIncomePLN + rentIncomePLN);
        regularTaxPLN = Math.max(0, lumpSumCoreIncomePLN) * lumpRate;
    } else {
        if (profile.filingMode === 'JOINT_SPOUSE') {
            const spouseIncomePLN =
                Math.max(0, profile.spouseAnnualIncome || 0) *
                getRate(profile.spouseAnnualIncomeCurrency || 'PLN');
            const splitBase = Math.max(0, totalTaxableIncomePLN + spouseIncomePLN) / 2;
            regularTaxPLN = calculateProgressiveTax(splitBase) * 2;
        } else if (profile.filingMode === 'SINGLE_PARENT') {
            const splitBase = Math.max(0, totalTaxableIncomePLN) / 2;
            regularTaxPLN = calculateProgressiveTax(splitBase) * 2;
        } else {
            regularTaxPLN = calculateProgressiveTax(totalTaxableIncomePLN);
        }
    }

    // Special income taxes
    const dividendTax = dividendIncomePLN * PL_TAX_CONFIG.flatTaxRate;
    const rentTax = profile.taxRegime === 'LUMP_SUM'
        ? (Math.min(rentIncomePLN, 100000) * 0.085) + (Math.max(0, rentIncomePLN - 100000) * 0.125)
        : 0;
    const interestTax = interestIncomePLN * PL_TAX_CONFIG.flatTaxRate;
    const propertySaleTax = propertySaleIncomePLN * PL_TAX_CONFIG.flatTaxRate;

    if (taxRegime === 'PROGRESSIVE') {
        regularTaxPLN = Math.max(0, regularTaxPLN - childTaxCredit);
    }

    estimatedTaxPLN = regularTaxPLN + dividendTax + rentTax + interestTax + propertySaleTax;

    // Foreign tax credit method applies to regular PIT component.
    if (foreignReliefMethod === 'CREDIT' && (profile.foreignTaxRelief?.foreignTaxPaid || 0) > 0) {
        const paidForeignTaxPLN =
            (profile.foreignTaxRelief?.foreignTaxPaid || 0) *
            getRate(profile.foreignTaxRelief?.currency || 'PLN');

        const proportionalLimit =
            totalIncomePLN > 0
                ? regularTaxPLN * Math.min(1, foreignIncomePLN / totalIncomePLN)
                : 0;

        const foreignTaxCreditPLN = Math.min(paidForeignTaxPLN, proportionalLimit, regularTaxPLN);
        estimatedTaxPLN = Math.max(0, estimatedTaxPLN - foreignTaxCreditPLN);
    }

    const earlyFilingDiscount = 0;
    const finalTaxAfterDiscount = Math.max(0, estimatedTaxPLN - earlyFilingDiscount);

    let remainingTaxPLN = finalTaxAfterDiscount - taxPaidPLN;
    const overpayment = remainingTaxPLN < 0 ? Math.abs(remainingTaxPLN) : 0;
    if (remainingTaxPLN < 0) remainingTaxPLN = 0;

    return {
        totalIncomeBGN: totalIncomePLN,
        socialSecurityBGN: socialSecurityPLN,
        healthInsuranceBGN: healthInsurancePLN,
        totalTaxableIncomeBGN: totalTaxableIncomePLN + specialIncomeTaxBasePLN,
        estimatedTaxBGN: estimatedTaxPLN,
        taxPaidBGN: taxPaidPLN,
        remainingTaxBGN: remainingTaxPLN,
        overpayment,
        currencyBreakdown,
        deductions: {
            ...deductions,
            // Keep summary aligned with actual applied amount:
            // base deductions + child tax credit.
            total: appliedDeduction + (taxRegime === 'PROGRESSIVE' ? childTaxCredit : 0)
        },
        dividendTax,
        rentTax,
        interestTax,
        propertySaleTax,
        earlyFilingDiscount,
        finalTaxDue: remainingTaxPLN,
        calculationConfidence
    };
}

/**
 * Calculate all Polish tax deductions
 */
export function calculateDeductionsPL(profile: TaxProfile, taxableIncome: number): {
    children: number;
    disability: number;
    mortgage: number;
    education: number;
    voluntary: number;
    donations: number;
    renovation: number;
    total: number;
} {
    // Children (ulga na dzieci): 1st=1112.04, 2nd=1112.04, 3rd=2000.04, 4th+=2700 each
    const CHILD_DEDUCTION_BASE = 1112.04;
    const CHILD_THIRD = 2000.04;
    const CHILD_FOURTH_PLUS = 2700.00;
    const CHILD_DISABLED_ADDITIONAL = 1112.04;

    const eligibleChildren = profile.deductions.children.filter((child) => {
        const birthDate = child.birthDate;
        if (!birthDate) return false;

        const birth = new Date(birthDate);
        if (Number.isNaN(birth.getTime()) || birth > new Date()) {
            return false;
        }

        const taxYearEnd = new Date(`${profile.taxYear}-12-31`);
        const age = taxYearEnd.getFullYear() - birth.getFullYear();
        const monthDiff = taxYearEnd.getMonth() - birth.getMonth();
        const actualAge =
            monthDiff < 0 || (monthDiff === 0 && taxYearEnd.getDate() < birth.getDate()) ? age - 1 : age;

        if (actualAge < 18) return true;
        return !!child.isStudying || !!child.isDisabled;
    });

    const childrenCount = eligibleChildren.length;
    let childrenDeduction = 0;
    if (childrenCount >= 1) childrenDeduction += CHILD_DEDUCTION_BASE;
    if (childrenCount >= 2) childrenDeduction += CHILD_DEDUCTION_BASE;
    if (childrenCount >= 3) childrenDeduction += CHILD_THIRD;
    if (childrenCount >= 4) childrenDeduction += (childrenCount - 3) * CHILD_FOURTH_PLUS;

    const disabledChildrenCount = eligibleChildren.filter((c) => c.isDisabled).length;
    childrenDeduction += disabledChildrenCount * CHILD_DISABLED_ADDITIONAL;

    // Spouse
    const spouseEligibleClass = profile.taxClass === 'KLASA_III' || profile.taxClass === 'KLASA_IV';
    const spouseDeduction =
        profile.deductions.spouse.hasSpouse && spouseEligibleClass
            ? Math.min(profile.deductions.spouse.amount || 0, 1200)
            : 0;

    // Dependents
    const dependentsDeduction = profile.deductions.dependents.hasDependents
        ? profile.deductions.dependents.dependents.reduce(
              (sum, dep) => sum + Math.min(Math.max(0, dep.amount || 0), 1200),
              0
          )
        : 0;

    // Disability
    let disabilityDeduction = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        if (profile.deductions.disabilityPercentage >= 80) {
            disabilityDeduction = 2000;
        } else if (profile.deductions.disabilityPercentage >= 50) {
            disabilityDeduction = 1000;
        }
    }

    // Medical
    const medicalDeduction = profile.deductions.medical.hasMedicalExpenses
        ? Math.min(Math.max(0, profile.deductions.medical.amount || 0), 7500)
        : 0;

    // Education
    const educationDeduction = Math.min(
        profile.deductions.education.expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0),
        4000
    );

    // Internet
    const internetDeduction = profile.deductions.internet.hasInternetExpenses
        ? Math.min(Math.max(0, profile.deductions.internet.amount || 0), 760)
        : 0;

    // Donations (cap 6% of taxable income)
    const totalDonations = profile.deductions.donations.reduce((sum, don) => sum + (don.amount || 0), 0);
    const donationsDeduction = Math.min(totalDonations, taxableIncome * 0.06);

    // Pension IKZE/IKE
    const pensionDeduction = profile.deductions.pension.hasPensionContributions
        ? Math.min(profile.deductions.pension.ikze || 0, 8000) + Math.min(profile.deductions.pension.ike || 0, 12000)
        : 0;

    // Mortgage
    const mortgageDeduction =
        profile.deductions.mortgageInterest.hasMortgage &&
        profile.deductions.mortgageInterest.isYoungFamily &&
        profile.deductions.mortgageInterest.propertyType === 'PRIMARY'
            ? Math.min(profile.deductions.mortgageInterest.interestPaid || 0, 2000)
            : 0;

    const renovationDeduction = 0;

    // Keep compatibility with current summary schema:
    // put Poland-specific extra deductions into voluntary bucket.
    const voluntaryBucket = pensionDeduction + spouseDeduction + dependentsDeduction + medicalDeduction + internetDeduction;

    const total =
        childrenDeduction +
        disabilityDeduction +
        mortgageDeduction +
        educationDeduction +
        voluntaryBucket +
        donationsDeduction +
        renovationDeduction;

    return {
        children: childrenDeduction,
        disability: disabilityDeduction,
        mortgage: mortgageDeduction,
        education: educationDeduction,
        voluntary: voluntaryBucket,
        donations: donationsDeduction,
        renovation: renovationDeduction,
        total
    };
}
