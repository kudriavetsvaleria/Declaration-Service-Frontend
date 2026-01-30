// Poland Tax Calculations
import { TaxProfile, TaxCalculationResult } from '../../types';
import { PL_TAX_CONFIG } from './config';

const EXCHANGE_RATES = PL_TAX_CONFIG.exchangeRates;

// Categories where user enters NET income (employer pays taxes)
const EMPLOYER_PAID_CATEGORIES = ['EMPLOYMENT', 'PENSION'];

// Net to Gross multiplier for Poland
// Gross = Net / (1 - ZUS - Tax)
// Approximate: Gross = Net / (1 - 0.2026 - 0.12) = Net / 0.6774 ≈ Net × 1.476
const NET_TO_GROSS_MULTIPLIER = 1.476;

/**
 * Calculate progressive tax for Poland
 * Progressive scale: 12% up to 30,000 PLN, then 32% on amount above 30,000
 * Example: 50,000 PLN income = 30,000 * 0.12 + 20,000 * 0.32 = 3,600 + 6,400 = 10,000 PLN
 */
function calculateProgressiveTax(taxableIncome: number): number {
    if (taxableIncome <= 0) return 0;
    
    const brackets = PL_TAX_CONFIG.taxBrackets;
    let tax = 0;
    let remainingIncome = taxableIncome;

    for (let i = 0; i < brackets.length && remainingIncome > 0; i++) {
        const bracket = brackets[i];
        
        // Calculate bracket range
        const bracketStart = i === 0 ? 0 : brackets[i - 1].to + 1;
        const bracketEnd = bracket.to === Infinity ? remainingIncome : bracket.to;
        const bracketSize = bracketEnd - bracketStart + 1;
        
        // Calculate income in this bracket
        const incomeInBracket = Math.min(remainingIncome, bracketSize);
        
        if (incomeInBracket > 0) {
            tax += incomeInBracket * bracket.rate;
            remainingIncome -= incomeInBracket;
        }
        
        if (bracket.to === Infinity) break;
    }

    return tax;
}

/**
 * Calculate tax for Poland
 */
export function calculateTaxPL(profile: TaxProfile): TaxCalculationResult {
    let totalIncomePLN = 0;
    let taxPaidPLN = 0;
    let employerPaidTaxPLN = 0;
    const currencyBreakdown: Record<string, number> = {};

    // Aggregate all incomes with NET→GROSS conversion for employer-paid categories
    profile.incomes.forEach(income => {
        const rate = EXCHANGE_RATES[income.currency || 'EUR'] || 4.30;
        const isEmployerPaid = EMPLOYER_PAID_CATEGORIES.includes(income.category);
        
        // Convert monthly amounts to annual (multiply by 12 if period is MONTH)
        const periodMultiplier = income.period === 'MONTH' ? 12 : 1;
        const annualAmount = (income.grossAmount || 0) * periodMultiplier;

        let grossPLN: number;
        if (isEmployerPaid) {
            // User entered NET income - convert to GROSS
            const netPLN = annualAmount * rate;
            grossPLN = netPLN * NET_TO_GROSS_MULTIPLIER;
            // Employer already paid all taxes - calculate from gross
            employerPaidTaxPLN += calculateProgressiveTax(grossPLN);
        } else {
            // User entered GROSS income
            grossPLN = annualAmount * rate;
            // For non-employer-paid categories, add any tax that was withheld
            const taxPeriodMultiplier = income.period === 'MONTH' ? 12 : 1;
            const paidPLN = (income.taxWithheld || 0) * taxPeriodMultiplier * rate;
            taxPaidPLN += paidPLN;
        }

        totalIncomePLN += grossPLN;

        const curr = income.currency || 'EUR';
        // Store annual amount in currency breakdown
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + annualAmount;
    });

    // Add employer-paid tax to total tax paid
    taxPaidPLN += employerPaidTaxPLN;

    // Social Security & Health Insurance (ZUS)
    const selfInsuredCategories = ['FREELANCE', 'BUSINESS', 'RENT', 'OTHER'];
    const hasSelfInsuredIncome = profile.isSelfInsured === 'YES' ||
        profile.incomes.some(i => selfInsuredCategories.includes(i.category));

    let socialSecurityPLN = 0;
    let healthInsurancePLN = 0;

    if (hasSelfInsuredIncome) {
        const selfInsuredIncome = profile.incomes
            .filter(i => selfInsuredCategories.includes(i.category))
            .reduce((sum, i) => {
                const rate = EXCHANGE_RATES[i.currency || 'EUR'] || 4.30;
                const periodMultiplier = i.period === 'MONTH' ? 12 : 1;
                return sum + (i.grossAmount || 0) * periodMultiplier * rate;
            }, 0);

        // Polish ZUS: minimum insurable income = 4,242 PLN/month, maximum = 177,660 PLN/year (2024)
        const MONTHS_IN_YEAR = 12;
        const MIN_MONTHLY_INCOME = PL_TAX_CONFIG.thresholds.minInsurableIncome;
        const MAX_ANNUAL_INCOME = PL_TAX_CONFIG.thresholds.maxInsurableIncome;
        const monthlyAverage = selfInsuredIncome / MONTHS_IN_YEAR;
        
        const insurableMonthlyIncome = Math.max(
            MIN_MONTHLY_INCOME,
            Math.min(MAX_ANNUAL_INCOME / MONTHS_IN_YEAR, monthlyAverage)
        );
        const annualInsurableIncome = insurableMonthlyIncome * MONTHS_IN_YEAR;

        const calculatedSocialSecurity = annualInsurableIncome * PL_TAX_CONFIG.socialSecurity.pension;
        const calculatedDisability = annualInsurableIncome * PL_TAX_CONFIG.socialSecurity.disability;
        const calculatedHealthInsurance = annualInsurableIncome * PL_TAX_CONFIG.socialSecurity.health;

        // Subtract already paid contributions (if any)
        const paidContributions = profile.socialInsurance?.contributionsPaidInBG || 0; // TODO: Add contributionsPaidInPL to types
        const paidSocialSecurity = paidContributions * 0.50; // Approximate split
        const paidHealthInsurance = paidContributions * 0.50;

        socialSecurityPLN = Math.max(0, calculatedSocialSecurity + calculatedDisability - paidSocialSecurity);
        healthInsurancePLN = Math.max(0, calculatedHealthInsurance - paidHealthInsurance);
    }

    // Calculate special income taxes
    let dividendIncomePLN = 0;
    let rentIncomePLN = 0;
    let interestIncomePLN = 0;
    let otherIncomePLN = 0;

    profile.incomes.forEach(income => {
        const rate = EXCHANGE_RATES[income.currency || 'EUR'] || 4.30;
        const periodMultiplier = income.period === 'MONTH' ? 12 : 1;
        const incomePLN = (income.grossAmount || 0) * periodMultiplier * rate;

        if (income.category === 'DIVIDEND') {
            dividendIncomePLN += incomePLN;
        } else if (income.category === 'RENT') {
            rentIncomePLN += incomePLN;
        } else if (income.category === 'INTEREST') {
            interestIncomePLN += incomePLN;
        } else {
            otherIncomePLN += incomePLN;
        }
    });

    // Dividends: 19% flat tax rate
    const dividendTax = dividendIncomePLN * PL_TAX_CONFIG.flatTaxRate;

    // Rent: 8.5% simplified rate OR standard progressive rate
    // For now, using simplified 8.5% rate
    const rentTax = rentIncomePLN * 0.085;

    // Interest: 19% tax rate, but tax-free up to 2,560 PLN per year
    const INTEREST_TAX_FREE_LIMIT = PL_TAX_CONFIG.thresholds.interestTaxFree;
    const taxableInterest = Math.max(0, interestIncomePLN - INTEREST_TAX_FREE_LIMIT);
    const interestTax = taxableInterest * PL_TAX_CONFIG.flatTaxRate;

    // Regular income (excluding dividends, rent, and interest)
    const regularTaxableIncome = Math.max(0, otherIncomePLN - socialSecurityPLN - healthInsurancePLN);

    // Calculate all deductions
    const deductions = calculateDeductionsPL(profile, regularTaxableIncome);

    // Apply free amount (30,000 PLN) - automatic deduction
    const FREE_AMOUNT = PL_TAX_CONFIG.thresholds.freeAmount;
    const incomeAfterFreeAmount = Math.max(0, regularTaxableIncome - FREE_AMOUNT);

    // Total taxable income after deductions and free amount
    const maxAllowedDeduction = incomeAfterFreeAmount * 0.50; // Max 50% of taxable income
    const appliedDeduction = Math.min(deductions.total, maxAllowedDeduction);
    const totalTaxableIncomePLN = Math.max(0, incomeAfterFreeAmount - appliedDeduction);

    // Calculate progressive tax on reduced taxable income
    // Use tax regime from profile if specified, otherwise use progressive
    const taxRegime = profile.taxRegime || 'PROGRESSIVE';
    let estimatedTaxPLN = 0;
    
    if (taxRegime === 'FLAT_RATE') {
        // Flat rate 19% for all income
        estimatedTaxPLN = totalTaxableIncomePLN * PL_TAX_CONFIG.flatTaxRate;
    } else if (taxRegime === 'LUMP_SUM') {
        // Lump sum (ryczałt) - simplified rates for entrepreneurs
        // This is simplified - actual rates vary by activity type
        estimatedTaxPLN = totalTaxableIncomePLN * 0.19; // Simplified
    } else {
        // Progressive scale (default)
        const progressiveTax = calculateProgressiveTax(totalTaxableIncomePLN);
        estimatedTaxPLN = progressiveTax;
    }
    
    // Add special income taxes
    estimatedTaxPLN += dividendTax + rentTax + interestTax;

    // Early filing discount (if applicable)
    // Poland doesn't have early filing discount like Bulgaria
    const earlyFilingDiscount = 0;

    // Final tax after discount
    const finalTaxAfterDiscount = Math.max(0, estimatedTaxPLN - earlyFilingDiscount);

    // Remaining = Tax Due - Tax Already Paid
    let remainingTaxPLN = finalTaxAfterDiscount - taxPaidPLN;
    const overpayment = remainingTaxPLN < 0 ? Math.abs(remainingTaxPLN) : 0;
    if (remainingTaxPLN < 0) remainingTaxPLN = 0;

    return {
        totalIncomeBGN: totalIncomePLN, // Using BGN field name for compatibility
        socialSecurityBGN: socialSecurityPLN,
        healthInsuranceBGN: healthInsurancePLN,
        totalTaxableIncomeBGN: totalTaxableIncomePLN + dividendIncomePLN + rentIncomePLN + taxableInterest,
        estimatedTaxBGN: estimatedTaxPLN,
        taxPaidBGN: taxPaidPLN,
        remainingTaxBGN: remainingTaxPLN,
        overpayment,
        currencyBreakdown,
        deductions: {
            ...deductions,
            total: appliedDeduction
        },
        dividendTax,
        rentTax,
        interestTax,
        propertySaleTax: 0, // Not implemented yet
        earlyFilingDiscount,
        finalTaxDue: remainingTaxPLN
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
    // Children deduction: 1,112.04 PLN per child per year
    const CHILD_DEDUCTION_BASE = 1112.04;
    const CHILD_DISABLED_ADDITIONAL = 1112.04;
    
    const eligibleChildren = profile.deductions.children.filter(child => {
        // For Poland, children deduction applies to all children under 18
        // and adult children who are students or disabled
        const birthDate = child.birthDate;
        if (!birthDate) return false;
        
        const birth = new Date(birthDate);
        if (isNaN(birth.getTime()) || birth > new Date()) {
            return false;
        }
        
        const taxYearEnd = new Date(`${profile.taxYear}-12-31`);
        const age = taxYearEnd.getFullYear() - birth.getFullYear();
        const monthDiff = taxYearEnd.getMonth() - birth.getMonth();
        const actualAge = (monthDiff < 0 || (monthDiff === 0 && taxYearEnd.getDate() < birth.getDate())) 
            ? age - 1 
            : age;
        
        if (actualAge < 18) return true;
        if (actualAge >= 18) {
            // 18+ eligible if studying OR disabled
            return child.isStudying || child.isDisabled;
        }
        return false;
    });

    const childrenCount = eligibleChildren.length;
    let childrenDeduction = childrenCount * CHILD_DEDUCTION_BASE;

    // Additional deduction for disabled children
    const disabledChildrenCount = eligibleChildren.filter(c => c.isDisabled).length;
    if (disabledChildrenCount > 0) {
        childrenDeduction += disabledChildrenCount * CHILD_DISABLED_ADDITIONAL;
    }

    // Spouse deduction: up to 1,200 PLN per year
    // Only for tax classes III and IV (married)
    const SPOUSE_DEDUCTION_MAX = 1200;
    const spouseDeduction = 0; // TODO: Implement based on tax class and spouse income

    // Dependents deduction: up to 1,200 PLN per dependent
    const DEPENDENT_DEDUCTION_MAX = 1200;
    const dependentsDeduction = 0; // TODO: Implement

    // Disability deduction (for taxpayer)
    let disabilityDeduction = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        if (profile.deductions.disabilityPercentage >= 80) {
            disabilityDeduction = 2000; // Higher deduction for 80%+ disability
        } else if (profile.deductions.disabilityPercentage >= 50) {
            disabilityDeduction = 1000; // Standard deduction for 50-79% disability
        }
    }

    // Medical expenses deduction: up to 7,500 PLN per year
    const MEDICAL_DEDUCTION_MAX = 7500;
    const medicalDeduction = 0; // TODO: Implement based on expenses

    // Education expenses deduction: up to 4,000 PLN per year
    const EDUCATION_DEDUCTION_MAX = 4000;
    const educationDeduction = Math.min(
        profile.deductions.education.expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0),
        EDUCATION_DEDUCTION_MAX
    );

    // Internet deduction: up to 760 PLN per year (for families with children)
    const INTERNET_DEDUCTION_MAX = 760;
    const internetDeduction = (childrenCount > 0) ? INTERNET_DEDUCTION_MAX : 0;

    // Charitable donations deduction: up to 6% of income
    const DONATION_RATE = 0.06;
    const donationsDeduction = profile.deductions.donations.reduce((sum, don) => {
        const deductionRate = don.isPublicBenefit ? DONATION_RATE : DONATION_RATE * 0.5;
        return sum + Math.min(don.amount * deductionRate, taxableIncome * DONATION_RATE);
    }, 0);

    // Pension contributions deduction (IKZE/IKE)
    const IKZE_MAX = 8000; // PLN per year
    const IKE_MAX = 12000; // PLN per year
    const pensionDeduction = Math.min(
        (profile.deductions.voluntaryContributions.pension || 0),
        IKZE_MAX
    ) + Math.min(
        (profile.deductions.voluntaryContributions.health || 0), // Using health field for IKE
        IKE_MAX
    );

    // Mortgage interest deduction: up to 2,000 PLN per year
    // Only for young families (under 35) and first home
    const MORTGAGE_DEDUCTION_MAX = 2000;
    const mortgageDeduction = (profile.deductions.mortgageInterest.hasMortgage &&
        profile.deductions.mortgageInterest.isYoungFamily &&
        profile.deductions.mortgageInterest.propertyType === 'PRIMARY')
        ? Math.min(profile.deductions.mortgageInterest.interestPaid, MORTGAGE_DEDUCTION_MAX)
        : 0;

    // Home renovation deduction (not standard in Poland, but keeping for compatibility)
    const renovationDeduction = 0;

    const total = childrenDeduction + spouseDeduction + dependentsDeduction + disabilityDeduction +
        medicalDeduction + educationDeduction + internetDeduction + donationsDeduction +
        pensionDeduction + mortgageDeduction + renovationDeduction;

    return {
        children: childrenDeduction,
        disability: disabilityDeduction,
        mortgage: mortgageDeduction,
        education: educationDeduction,
        voluntary: pensionDeduction,
        donations: donationsDeduction,
        renovation: renovationDeduction,
        total
    };
}
