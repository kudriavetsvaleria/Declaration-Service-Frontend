import { TaxProfile } from './types';
import { CalculationConfidence, assessCalculationConfidence } from './confidence';

export interface TaxCalculationResult {
    totalIncomeBGN: number;
    socialSecurityBGN: number;
    healthInsuranceBGN: number;
    totalTaxableIncomeBGN: number;
    estimatedTaxBGN: number;
    taxPaidBGN: number;
    remainingTaxBGN: number;
    overpayment: number; // Tax overpayment (if taxPaid > taxDue)
    currencyBreakdown: Record<string, number>;
    // Deductions breakdown
    deductions: {
        children: number;
        disability: number;
        mortgage: number;
        education: number;
        voluntary: number;
        donations: number;
        renovation: number;
        total: number;
    };
    // Special income tax calculations
    dividendTax: number; // 5% on dividends
    rentTax: number; // 10% on rent after 10% deduction
    interestTax: number; // Tax on interest income
    propertySaleTax: number; // Tax on property sale
    // Early filing discount
    earlyFilingDiscount: number;
    finalTaxDue: number; // After all deductions and discounts
    calculationConfidence: CalculationConfidence;
}

const EXCHANGE_RATES: Record<string, number> = {
    'EUR': 1, // EUR is now the base currency for Bulgaria
    'USD': 0.92, // Approximate EUR/USD rate
    'GBP': 1.18, // Approximate EUR/GBP rate
};

// Bulgarian Tax Constants (2024 approximations)
const TAX_RATE = 0.10; // 10% flat income tax
const SOCIAL_SECURITY_RATE = 0.1318; // 13.18% employee portion (DOO)
const HEALTH_INSURANCE_RATE = 0.032; // 3.2% employee portion (ZO)

// Categories where user enters NET income (employer pays taxes)
const EMPLOYER_PAID_CATEGORIES = ['EMPLOYMENT', 'PENSION'];

// Net to Gross multiplier: Gross = Net / (1 - SSC - Health - Tax)
// Approx: Gross = Net / (1 - 0.1318 - 0.032 - 0.10) = Net / 0.7362 ≈ Net × 1.358
const NET_TO_GROSS_MULTIPLIER = 1.358;

export function calculateTax(profile: TaxProfile): TaxCalculationResult {
    const calculationConfidence = assessCalculationConfidence(profile);
    let totalIncomeBGN = 0;
    let taxPaidBGN = 0;
    let employerPaidTaxBGN = 0; // Tax already paid by employer
    const currencyBreakdown: Record<string, number> = {};

    // Aggregate all incomes with NET→GROSS conversion for employer-paid categories
    profile.incomes.forEach(income => {
        const rate = EXCHANGE_RATES[income.currency || 'EUR'] || 1.0;
        const isEmployerPaid = EMPLOYER_PAID_CATEGORIES.includes(income.category);
        
        // Convert monthly amounts to annual (multiply by 12 if period is MONTH)
        const periodMultiplier = income.period === 'MONTH' ? 12 : 1;
        const annualAmount = (income.grossAmount || 0) * periodMultiplier;

        let grossBGN: number;
        if (isEmployerPaid) {
            // User entered NET income - convert to GROSS
            const netBGN = annualAmount * rate;
            grossBGN = netBGN * NET_TO_GROSS_MULTIPLIER;
            // Employer already paid all taxes - calculate from gross
            employerPaidTaxBGN += grossBGN * TAX_RATE;
            // For employer-paid categories, don't add taxWithheld to avoid duplication
            // The tax is already calculated from the gross amount above
        } else {
            // User entered GROSS income
            grossBGN = annualAmount * rate;
            // For non-employer-paid categories, add any tax that was withheld
            // Also convert taxWithheld period if needed
            const taxPeriodMultiplier = income.period === 'MONTH' ? 12 : 1;
            const paidBGN = (income.taxWithheld || 0) * taxPeriodMultiplier * rate;
            taxPaidBGN += paidBGN;
        }

        totalIncomeBGN += grossBGN;

        const curr = income.currency || 'EUR';
        // Store annual amount in currency breakdown
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + annualAmount;
    });

    // Add employer-paid tax to total tax paid
    taxPaidBGN += employerPaidTaxBGN;

    // Social Security & Health Insurance (employee's portion on gross income)
    // Applies to self-insured individuals or income from categories that require self-insurance
    const selfInsuredCategories = ['FREELANCE', 'RENT', 'ROYALTY', 'OTHER'];
    const hasSelfInsuredIncome = profile.isSelfInsured === 'YES' ||
        profile.incomes.some(i => selfInsuredCategories.includes(i.category));

    let socialSecurityBGN = 0;
    let healthInsuranceBGN = 0;

    if (hasSelfInsuredIncome) {
        // Calculate self-insured income (income from categories requiring self-insurance)
        // For self-insured, contributions are calculated on the gross income
        const selfInsuredIncome = profile.incomes
            .filter(i => selfInsuredCategories.includes(i.category))
            .reduce((sum, i) => {
                const rate = EXCHANGE_RATES[i.currency || 'EUR'] || 1.0;
                const periodMultiplier = i.period === 'MONTH' ? 12 : 1;
                return sum + (i.grossAmount || 0) * periodMultiplier * rate;
            }, 0);

        // Bulgarian social security: minimum insurable income = 933 BGN/month (≈477 EUR), maximum = 3750 BGN/month (≈1918 EUR) (2024)
        // For annual calculation, we use monthly average
        const MONTHS_IN_YEAR = 12;
        const MIN_MONTHLY_INCOME = 477; // EUR (933 BGN ≈ 477 EUR)
        const MAX_MONTHLY_INCOME = 1918; // EUR (3750 BGN ≈ 1918 EUR)
        const monthlyAverage = selfInsuredIncome / MONTHS_IN_YEAR;
        
        // Apply min/max thresholds for social security calculation
        const insurableMonthlyIncome = Math.max(
            MIN_MONTHLY_INCOME,
            Math.min(MAX_MONTHLY_INCOME, monthlyAverage)
        );
        const annualInsurableIncome = insurableMonthlyIncome * MONTHS_IN_YEAR;

        // Calculate social security and health insurance on insurable income
        const calculatedSocialSecurity = annualInsurableIncome * SOCIAL_SECURITY_RATE;
        const calculatedHealthInsurance = annualInsurableIncome * HEALTH_INSURANCE_RATE;

        // Subtract already paid contributions (if any)
        const paidContributions = profile.socialInsurance?.contributionsPaidInBG || 0;
        // Assume paid contributions are split proportionally (70% social, 30% health)
        const paidSocialSecurity = paidContributions * 0.70;
        const paidHealthInsurance = paidContributions * 0.30;

        socialSecurityBGN = Math.max(0, calculatedSocialSecurity - paidSocialSecurity);
        healthInsuranceBGN = Math.max(0, calculatedHealthInsurance - paidHealthInsurance);
    }

    // Calculate special income taxes (dividends 5%, rent with 10% deduction, interest exemptions, property sale)
    let dividendIncomeBGN = 0;
    let rentIncomeBGN = 0;
    let interestIncomeBGN = 0;
    let propertySaleIncomeBGN = 0;
    let otherIncomeBGN = 0;

    profile.incomes.forEach(income => {
        const rate = EXCHANGE_RATES[income.currency || 'EUR'] || 1.0;
        const periodMultiplier = income.period === 'MONTH' ? 12 : 1;
        const incomeBGN = (income.grossAmount || 0) * periodMultiplier * rate;

        if (income.category === 'DIVIDEND') {
            dividendIncomeBGN += incomeBGN;
        } else if (income.category === 'RENT') {
            rentIncomeBGN += incomeBGN;
        } else if (income.category === 'INTEREST') {
            interestIncomeBGN += incomeBGN;
        } else if (income.category === 'PROPERTY_SALE') {
            propertySaleIncomeBGN += incomeBGN;
        } else {
            otherIncomeBGN += incomeBGN;
        }
    });

    // Dividends: 5% tax rate
    const dividendTax = dividendIncomeBGN * 0.05;

    // Rent: 10% deduction, then 10% tax
    const rentAfterDeduction = rentIncomeBGN * 0.90; // 10% standard deduction
    const rentTax = rentAfterDeduction * TAX_RATE;

    // Interest: Tax-free up to certain amount (typically 1000 BGN per year), then 10% tax
    // For Bulgaria, interest from bank deposits is usually tax-free up to a limit
    const INTEREST_TAX_FREE_LIMIT = 500; // EUR per year (1000 BGN ≈ 500 EUR)
    const taxableInterest = Math.max(0, interestIncomeBGN - INTEREST_TAX_FREE_LIMIT);
    const interestTax = taxableInterest * TAX_RATE;

    // Property Sale: 10% tax, but may have exemptions for primary residence held >3 years
    // For now, apply standard 10% tax (exemptions should be handled via income flags)
    const propertySaleTax = propertySaleIncomeBGN * TAX_RATE;

    // Regular income (excluding dividends, rent, interest, and property sale)
    const regularTaxableIncome = Math.max(0, otherIncomeBGN - socialSecurityBGN - healthInsuranceBGN);

    // Calculate all deductions
    const deductions = calculateDeductions(profile, regularTaxableIncome);

    // Total taxable income after deductions
    // Note: Deductions cannot exceed 50% of taxable income (Bulgarian tax law)
    const maxAllowedDeduction = regularTaxableIncome * 0.50;
    const appliedDeduction = Math.min(deductions.total, maxAllowedDeduction);
    const totalTaxableIncomeBGN = Math.max(0, regularTaxableIncome - appliedDeduction);

    // Recalculate regular tax on reduced taxable income
    const estimatedTaxBGN = (totalTaxableIncomeBGN * TAX_RATE) + dividendTax + rentTax + interestTax + propertySaleTax;

    // Early filing discount (5% if filing before March 31, max 250 EUR)
    // Check if filing date is before deadline (if provided in profile)
    let earlyFilingDiscount = 0;
    if (profile.deductions.earlyFilingDiscount) {
        // If filing date is provided, check it; otherwise assume early filing if flag is set
        const filingDate = new Date(); // Current date (should be from profile if available)
        const deadlineDate = new Date(`${profile.taxYear + 1}-03-31`);
        
        if (filingDate <= deadlineDate) {
            earlyFilingDiscount = Math.min(estimatedTaxBGN * 0.05, 500);
        }
    }

    // Final tax after discount
    const finalTaxAfterDiscount = Math.max(0, estimatedTaxBGN - earlyFilingDiscount);

    // Remaining = Tax Due - Tax Already Paid (including employer-paid)
    let remainingTaxBGN = finalTaxAfterDiscount - taxPaidBGN;
    const overpayment = remainingTaxBGN < 0 ? Math.abs(remainingTaxBGN) : 0;
    if (remainingTaxBGN < 0) remainingTaxBGN = 0;

    return {
        totalIncomeBGN,
        socialSecurityBGN,
        healthInsuranceBGN,
        totalTaxableIncomeBGN: totalTaxableIncomeBGN + dividendIncomeBGN + rentAfterDeduction + taxableInterest + propertySaleIncomeBGN,
        estimatedTaxBGN,
        taxPaidBGN,
        remainingTaxBGN,
        overpayment,
        currencyBreakdown,
        deductions: {
            ...deductions,
            total: appliedDeduction // Return applied deduction (with limit)
        },
        dividendTax,
        rentTax,
        interestTax,
        propertySaleTax,
        earlyFilingDiscount,
        finalTaxDue: remainingTaxBGN,
        calculationConfidence
    };
}

// Calculate all Bulgarian tax deductions
export function calculateDeductions(profile: TaxProfile, _taxableIncome: number): {
    children: number;
    disability: number;
    mortgage: number;
    education: number;
    voluntary: number;
    donations: number;
    renovation: number;
    total: number;
} {
    // Children deduction in EUR: 300 EUR for 1, 600 EUR for 2, 900 EUR for 3+ (converted from BGN)
    // Only for children under 18 OR adults who don't work (unless studying or disabled)
    const getChildAge = (birthDate: string, taxYear: number): number | null => {
        if (!birthDate) return null;
        const birth = new Date(birthDate);
        
        // Validate date
        if (isNaN(birth.getTime()) || birth > new Date()) {
            return null; // Invalid or future date
        }
        
        const taxYearEnd = new Date(`${taxYear}-12-31`);
        const age = taxYearEnd.getFullYear() - birth.getFullYear();
        const monthDiff = taxYearEnd.getMonth() - birth.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && taxYearEnd.getDate() < birth.getDate())) {
            return age - 1;
        }
        return age;
    };

    const eligibleChildren = profile.deductions.children.filter(child => {
        const age = getChildAge(child.birthDate, profile.taxYear);
        if (age === null) return false;
        if (age < 18) return true; // Under 18 always eligible
        if (age >= 18) {
            // 18+ eligible only if (not working AND not studying) OR disabled
            // Children who work AND study are NOT eligible (they are self-sufficient)
            return (!child.isWorking && !child.isStudying) || child.isDisabled;
        }
        return false;
    });

    const childrenCount = eligibleChildren.length;
    let childrenDeduction = 0;
    // Children deduction in EUR (converted from BGN: 600 BGN ≈ 300 EUR, 1200 BGN ≈ 600 EUR, 1800 BGN ≈ 900 EUR)
    if (childrenCount === 1) childrenDeduction = 300;
    else if (childrenCount === 2) childrenDeduction = 600;
    else if (childrenCount >= 3) childrenDeduction = 900;

    // Additional deduction for disabled children (50% of base deduction per disabled child)
    const disabledChildrenCount = eligibleChildren.filter(c => c.isDisabled).length;
    if (disabledChildrenCount > 0) {
        const additionalPerDisabled = disabledChildrenCount === 1 ? 300 : 
                                      disabledChildrenCount === 2 ? 600 : 900;
        childrenDeduction += additionalPerDisabled;
    }

    // Disability deduction (if 50%+ disability) in EUR
    // According to Bulgarian tax law: 1000 BGN (≈500 EUR) for 50-79% disability, 2000 BGN (≈1000 EUR) for 80%+ disability
    let disabilityDeduction = 0;
    if (profile.deductions.hasDisability && profile.deductions.disabilityPercentage) {
        if (profile.deductions.disabilityPercentage >= 80) {
            disabilityDeduction = 1000; // 80%+ disability (2000 BGN ≈ 1000 EUR)
        } else if (profile.deductions.disabilityPercentage >= 50) {
            disabilityDeduction = 500; // 50-79% disability (1000 BGN ≈ 500 EUR)
        }
    }

    // Mortgage interest deduction (for young families under 35, primary residence only)
    const mortgageDeduction = (profile.deductions.mortgageInterest.hasMortgage &&
        profile.deductions.mortgageInterest.isYoungFamily &&
        profile.deductions.mortgageInterest.propertyType === 'PRIMARY')
        ? Math.min(profile.deductions.mortgageInterest.interestPaid, 5000) // Usually capped (10000 BGN ≈ 5000 EUR)
        : 0;

    // Education expenses deduction
    // In Bulgaria, education expenses are deductible up to a certain limit (typically 5000 BGN ≈ 2500 EUR per year)
    const EDUCATION_DEDUCTION_LIMIT = 2500; // EUR per year (5000 BGN ≈ 2500 EUR)
    const educationDeduction = Math.min(
        profile.deductions.education.expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0),
        EDUCATION_DEDUCTION_LIMIT
    );

    // Voluntary contributions deduction
    const voluntaryDeduction = profile.deductions.voluntaryContributions.pension +
        profile.deductions.voluntaryContributions.health;

    // Charitable donations deduction (higher for public benefit organizations)
    const donationsDeduction = profile.deductions.donations.reduce((sum, don) => {
        // Public benefit organizations typically get higher deduction rate
        const deductionRate = don.isPublicBenefit ? 0.50 : 0.30; // Example rates
        return sum + (don.amount * deductionRate);
    }, 0);

    // Home renovation deduction (with contractor)
    const renovationDeduction = profile.deductions.homeRenovation.hasRenovation
        ? Math.min(profile.deductions.homeRenovation.amount, 2500) // Usually capped (5000 BGN ≈ 2500 EUR)
        : 0;

    const total = childrenDeduction + disabilityDeduction + mortgageDeduction +
        educationDeduction + voluntaryDeduction + donationsDeduction + renovationDeduction;

    return {
        children: childrenDeduction,
        disability: disabilityDeduction,
        mortgage: mortgageDeduction,
        education: educationDeduction,
        voluntary: voluntaryDeduction,
        donations: donationsDeduction,
        renovation: renovationDeduction,
        total
    };
}
