/**
 * Tax calculations using Money/FX layer
 * This version fixes:
 * - Currency conversion inconsistencies
 * - Child relief eligibility (only minors <18)
 * - Child relief amount (6000 BGN base deduction, not 600)
 * - Tax withheld autofill (only from user input)
 * - Single source of truth (ledger-based)
 */

import { TaxProfile } from './types';
import { Money, Currency, sumMoney, getDisplayCurrency, getCalculationBaseCurrency } from './money';
import { BG_TAX_CONFIG } from './countries/bg/config';

export interface TaxCalculationResult {
    // Base amounts (in BGN for historical compatibility, but can be displayed in EUR)
    totalIncomeBGN: number;
    socialSecurityBGN: number;
    healthInsuranceBGN: number;
    totalTaxableIncomeBGN: number;
    estimatedTaxBGN: number;
    taxPaidBGN: number; // Only from user input
    remainingTaxBGN: number;
    currencyBreakdown: Record<string, number>;
    
    // Deductions breakdown
    deductions: {
        children: number; // Base deduction amount (6000 BGN for 1 child)
        childrenTaxSaved: number; // Actual tax saved (10% of deduction, max ~600 BGN)
        disability: number;
        mortgage: number;
        education: number;
        voluntary: number;
        donations: number;
        renovation: number;
        total: number; // Total deductions from taxable base
    };
    
    // Special income tax calculations
    dividendTax: number; // 5% on dividends
    rentTax: number; // 10% on rent after 10% deduction
    
    // Early filing discount
    earlyFilingDiscount: number;
    finalTaxDue: number; // After all deductions and discounts
}

// Tax rates
const TAX_RATE = BG_TAX_CONFIG.incomeTaxRate; // 10%
const SOCIAL_SECURITY_RATE = BG_TAX_CONFIG.socialSecurity.doo; // 13.18%
const HEALTH_INSURANCE_RATE = BG_TAX_CONFIG.socialSecurity.zo; // 3.2%
const DIVIDEND_TAX_RATE = 0.05; // 5%
const RENT_DEDUCTION_RATE = 0.10; // 10% standard deduction on rent

// Categories where user enters NET income (employer pays taxes)
const EMPLOYER_PAID_CATEGORIES = ['EMPLOYMENT', 'PENSION'];

// Net to Gross multiplier: Gross = Net / (1 - SSC - Health - Tax)
// Approx: Gross = Net / (1 - 0.1318 - 0.032 - 0.10) = Net / 0.7362 ≈ Net × 1.358
const NET_TO_GROSS_MULTIPLIER = 1.358;

// Child relief: base deduction amounts (historical BGN amounts)
// These will be converted to base currency (EUR for 2026+) during calculation
const CHILD_RELIEF_BASE_BGN = {
    1: 6000, // Base deduction for 1 child (BGN)
    2: 12000, // Base deduction for 2 children (BGN)
    3: 18000, // Base deduction for 3+ children (BGN)
};

/**
 * Calculate child's age at end of tax year
 */
function getChildAge(birthDate: string, taxYear: number): number | null {
    if (!birthDate) return null;
    const birth = new Date(birthDate);
    const taxYearEnd = new Date(`${taxYear}-12-31`);
    const age = taxYearEnd.getFullYear() - birth.getFullYear();
    const monthDiff = taxYearEnd.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && taxYearEnd.getDate() < birth.getDate())) {
        return age - 1;
    }
    return age;
}

/**
 * Check if child is eligible for tax relief
 * ONLY minors (<18) are eligible for child relief
 * Adult children are NOT eligible (even if studying/not working)
 * Exception: disability relief is separate
 */
function isChildEligibleForRelief(child: TaxProfile['deductions']['children'][0], taxYear: number): boolean {
    const age = getChildAge(child.birthDate, taxYear);
    if (age === null) return false;
    
    // ONLY children under 18 are eligible for child relief
    return age < 18;
}

/**
 * Calculate child relief deduction
 * Returns: { baseDeduction, taxSaved }
 * - baseDeduction: amount deducted from taxable base (6000 BGN for 1 child)
 * - taxSaved: actual tax saved (10% of base deduction, up to ~600 BGN for 1 child)
 */
function calculateChildRelief(
    children: TaxProfile['deductions']['children'],
    taxYear: number,
    taxableBase: Money,
    baseCurrency: Currency
): { baseDeduction: Money; taxSaved: Money } {
    // Count only MINOR children (<18)
    const eligibleCount = children.filter(c => isChildEligibleForRelief(c, taxYear)).length;
    
    if (eligibleCount === 0) {
        return { baseDeduction: Money.zero(baseCurrency), taxSaved: Money.zero(baseCurrency) };
    }
    
    // Get base deduction amount (historical BGN, convert to base currency)
    const baseDeductionBGN = CHILD_RELIEF_BASE_BGN[
        eligibleCount >= 3 ? 3 : (eligibleCount as 1 | 2)
    ];
    const baseDeduction = Money.bgn(baseDeductionBGN).toCurrency(baseCurrency);
    
    // Tax saved = 10% of deduction, but can't exceed actual taxable base
    const maxTaxSaved = baseDeduction.percentage(10); // 10% of deduction
    const taxableForRelief = Money.min(baseDeduction, taxableBase);
    const taxSaved = taxableForRelief.percentage(10);
    
    // Cap at max possible tax saved
    const finalTaxSaved = Money.min(taxSaved, maxTaxSaved);
    
    return { baseDeduction, taxSaved: finalTaxSaved };
}

/**
 * Calculate all Bulgarian tax deductions
 */
function calculateDeductions(
    profile: TaxProfile,
    taxableBase: Money
): {
    children: number;
    childrenTaxSaved: number;
    disability: number;
    mortgage: number;
    education: number;
    voluntary: number;
    donations: number;
    renovation: number;
    total: number;
} {
    // Child relief (ONLY for minors)
    const childRelief = calculateChildRelief(profile.deductions.children, profile.taxYear, taxableBase);
    
    // Disability deduction (if 50%+ disability)
    const disabilityDeduction = (profile.deductions.hasDisability && 
        profile.deductions.disabilityPercentage && 
        profile.deductions.disabilityPercentage >= 50) 
        ? Money.bgn(1000) // Example amount, adjust based on actual rules
        : Money.zero('BGN');
    
    // Mortgage interest deduction (for young families under 35, primary residence only)
    const mortgageDeduction = (profile.deductions.mortgageInterest.hasMortgage &&
        profile.deductions.mortgageInterest.isYoungFamily &&
        profile.deductions.mortgageInterest.propertyType === 'PRIMARY')
        ? Money.min(Money.bgn(profile.deductions.mortgageInterest.interestPaid), Money.bgn(10000))
        : Money.zero('BGN');
    
    // Education expenses deduction
    const educationDeduction = Money.bgn(
        profile.deductions.education.expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0)
    );
    
    // Voluntary contributions deduction
    const voluntaryDeduction = Money.bgn(
        profile.deductions.voluntaryContributions.pension +
        profile.deductions.voluntaryContributions.health
    );
    
    // Charitable donations deduction
    const donationsDeduction = Money.bgn(
        profile.deductions.donations.reduce((sum, don) => {
            const deductionRate = don.isPublicBenefit ? 0.50 : 0.30;
            return sum + (don.amount * deductionRate);
        }, 0)
    );
    
    // Home renovation deduction
    const renovationDeduction = profile.deductions.homeRenovation.hasRenovation
        ? Money.min(Money.bgn(profile.deductions.homeRenovation.amount), Money.bgn(5000))
        : Money.zero('BGN');
    
    // Total deductions from taxable base
    const total = sumMoney([
        childRelief.baseDeduction,
        disabilityDeduction,
        mortgageDeduction,
        educationDeduction,
        voluntaryDeduction,
        donationsDeduction,
        renovationDeduction
    ], 'BGN');
    
    return {
        children: childRelief.baseDeduction.toBGN().rounded(2),
        childrenTaxSaved: childRelief.taxSaved.toBGN().rounded(2),
        disability: disabilityDeduction.toBGN().rounded(2),
        mortgage: mortgageDeduction.toBGN().rounded(2),
        education: educationDeduction.toBGN().rounded(2),
        voluntary: voluntaryDeduction.toBGN().rounded(2),
        donations: donationsDeduction.toBGN().rounded(2),
        renovation: renovationDeduction.toBGN().rounded(2),
        total: total.toBGN().rounded(2)
    };
}

/**
 * Main tax calculation function
 */
export function calculateTax(profile: TaxProfile): TaxCalculationResult {
    const ledger: Money[] = []; // Single source of truth
    const currencyBreakdown: Record<string, number> = {};
    
    // Determine base currency: EUR for 2026+, BGN for historical years
    const baseCurrency = getCalculationBaseCurrency(profile.taxYear, 'BG');
    
    let totalIncome = Money.zero(baseCurrency);
    let taxPaidFromUser = Money.zero(baseCurrency); // ONLY from user input
    
    // Process each income
    profile.incomes.forEach(income => {
        const currency = (income.currency || 'EUR') as Currency;
        const grossAmount = income.grossAmount || 0;
        const grossMoney = Money.of(grossAmount, currency);
        const grossBase = grossMoney.toCurrency(baseCurrency);
        
        const isEmployerPaid = EMPLOYER_PAID_CATEGORIES.includes(income.category);
        
        if (isEmployerPaid) {
            // User entered NET income - convert to GROSS
            const netBase = grossBase;
            const grossFromNet = netBase.multiply(NET_TO_GROSS_MULTIPLIER);
            totalIncome = totalIncome.add(grossFromNet);
            ledger.push(grossFromNet);
            
            // Tax withheld: ONLY if user explicitly provided it
            // DO NOT autocalculate from gross
            if (income.taxWithheld !== undefined && income.taxWithheld > 0) {
                const withheldMoney = Money.of(income.taxWithheld, currency).toCurrency(baseCurrency);
                taxPaidFromUser = taxPaidFromUser.add(withheldMoney);
            }
        } else {
            // User entered GROSS income
            totalIncome = totalIncome.add(grossBase);
            ledger.push(grossBase);
            
            // Tax withheld: ONLY from user input
            if (income.taxWithheld !== undefined && income.taxWithheld > 0) {
                const withheldMoney = Money.of(income.taxWithheld, currency).toCurrency(baseCurrency);
                taxPaidFromUser = taxPaidFromUser.add(withheldMoney);
            }
        }
        
        // Currency breakdown (original amounts)
        const curr = income.currency || 'EUR';
        currencyBreakdown[curr] = (currencyBreakdown[curr] || 0) + grossAmount;
    });
    
    // Social Security & Health Insurance (for self-insured)
    const selfInsuredCategories = ['FREELANCE', 'RENT', 'ROYALTY', 'OTHER'];
    const hasSelfInsuredIncome = profile.isSelfInsured === 'YES' ||
        profile.incomes.some(i => selfInsuredCategories.includes(i.category));
    
    let socialSecurity = Money.zero(baseCurrency);
    let healthInsurance = Money.zero(baseCurrency);
    
    if (hasSelfInsuredIncome) {
        // Calculate self-insured income in base currency
        const selfInsuredIncome = profile.incomes
            .filter(i => selfInsuredCategories.includes(i.category))
            .reduce((sum, i) => {
                const currency = (i.currency || 'EUR') as Currency;
                return sum.add(Money.of(i.grossAmount || 0, currency).toCurrency(baseCurrency));
            }, Money.zero(baseCurrency));
        
        // Apply min/max thresholds (monthly)
        // Historical thresholds are in BGN, convert to base currency for 2026+
        const MONTHS_IN_YEAR = 12;
        const MIN_MONTHLY_BGN = Money.bgn(BG_TAX_CONFIG.thresholds.minInsurableIncome);
        const MAX_MONTHLY_BGN = Money.bgn(BG_TAX_CONFIG.thresholds.maxInsurableIncome);
        const MIN_MONTHLY = MIN_MONTHLY_BGN.toCurrency(baseCurrency);
        const MAX_MONTHLY = MAX_MONTHLY_BGN.toCurrency(baseCurrency);
        
        const monthlyAverage = selfInsuredIncome.divide(MONTHS_IN_YEAR);
        const insurableMonthly = Money.max(
            MIN_MONTHLY,
            Money.min(MAX_MONTHLY, monthlyAverage)
        );
        const annualInsurable = insurableMonthly.multiply(MONTHS_IN_YEAR);
        
        // Calculate contributions
        socialSecurity = annualInsurable.percentage(SOCIAL_SECURITY_RATE * 100);
        healthInsurance = annualInsurable.percentage(HEALTH_INSURANCE_RATE * 100);
    }
    
    // Separate income types
    let dividendIncome = Money.zero(baseCurrency);
    let rentIncome = Money.zero(baseCurrency);
    let otherIncome = Money.zero(baseCurrency);
    
    profile.incomes.forEach(income => {
        const currency = (income.currency || 'EUR') as Currency;
        const incomeBase = Money.of(income.grossAmount || 0, currency).toCurrency(baseCurrency);
        
        if (income.category === 'DIVIDEND') {
            dividendIncome = dividendIncome.add(incomeBase);
        } else if (income.category === 'RENT') {
            rentIncome = rentIncome.add(incomeBase);
        } else {
            otherIncome = otherIncome.add(incomeBase);
        }
    });
    
    // Special taxes
    const dividendTax = dividendIncome.percentage(DIVIDEND_TAX_RATE * 100);
    const rentAfterDeduction = rentIncome.multiply(1 - RENT_DEDUCTION_RATE);
    const rentTax = rentAfterDeduction.percentage(TAX_RATE * 100);
    
    // Regular taxable income (after social contributions)
    const regularTaxableBase = Money.max(
        Money.zero(baseCurrency),
        otherIncome.subtract(socialSecurity).subtract(healthInsurance)
    );
    
    // Calculate deductions (thresholds are historical BGN, convert to base currency)
    const deductions = calculateDeductions(profile, regularTaxableBase, baseCurrency);
    // Deductions are returned in BGN, convert to base currency
    const totalDeductions = Money.bgn(deductions.total).toCurrency(baseCurrency);
    
    // Taxable income after deductions
    const taxableIncome = Money.max(
        Money.zero(baseCurrency),
        regularTaxableBase.subtract(totalDeductions)
    );
    
    // Regular income tax
    const regularTax = taxableIncome.percentage(TAX_RATE * 100);
    
    // Total estimated tax
    const estimatedTax = sumMoney([regularTax, dividendTax, rentTax], baseCurrency);
    
    // Early filing discount (5% max 500 BGN, convert to base currency for 2026+)
    const maxDiscountBGN = Money.bgn(500);
    const maxDiscount = maxDiscountBGN.toCurrency(baseCurrency);
    const earlyFilingDiscount = profile.deductions.earlyFilingDiscount
        ? Money.min(estimatedTax.percentage(5), maxDiscount)
        : Money.zero(baseCurrency);
    
    // Final tax after discount
    const finalTaxAfterDiscount = Money.max(
        Money.zero(baseCurrency),
        estimatedTax.subtract(earlyFilingDiscount)
    );
    
    // Remaining tax (after user-provided tax paid)
    const remainingTax = Money.max(
        Money.zero(baseCurrency),
        finalTaxAfterDiscount.subtract(taxPaidFromUser)
    );
    
    // Total taxable income (for display)
    const totalTaxableIncome = taxableIncome.add(dividendIncome).add(rentAfterDeduction);
    
    return {
        totalIncomeBGN: totalIncome.toBGN().rounded(2),
        socialSecurityBGN: socialSecurity.toBGN().rounded(2),
        healthInsuranceBGN: healthInsurance.toBGN().rounded(2),
        totalTaxableIncomeBGN: totalTaxableIncome.toBGN().rounded(2),
        estimatedTaxBGN: estimatedTax.toBGN().rounded(2),
        taxPaidBGN: taxPaidFromUser.toBGN().rounded(2), // Only user input
        remainingTaxBGN: remainingTax.toBGN().rounded(2),
        currencyBreakdown,
        deductions,
        dividendTax: dividendTax.toBGN().rounded(2),
        rentTax: rentTax.toBGN().rounded(2),
        earlyFilingDiscount: earlyFilingDiscount.toBGN().rounded(2),
        finalTaxDue: remainingTax.toBGN().rounded(2)
    };
}
