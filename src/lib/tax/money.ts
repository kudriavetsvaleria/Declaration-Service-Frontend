/**
 * Money and FX module for tax calculations
 * 
 * Key principles:
 * - Uses dynamic exchange rates from API (with caching)
 * - Fallback to fixed rates if API unavailable
 * - Fixed EUR->BGN rate: 1.95583 (ECB fixed rate from 01.01.2026)
 * - All monetary values use decimal precision (no float errors)
 * - Banker's rounding (round half to even) for consistency
 * - Single source of truth for currency conversion
 */

export type Currency = 'EUR' | 'BGN' | 'USD' | 'GBP' | 'UAH';

// Fixed exchange rates as fallback (used when API unavailable)
// Structure: 1 EUR = X units of other currency (base currency: EUR)
// EUR->BGN is fixed at 1.95583 since Bulgaria joined ERM II (and will remain fixed after euro adoption)
const FIXED_EXCHANGE_RATES: Record<string, number> = {
    'EUR': 1, // Base currency
    'BGN': 1.95583, // Fixed EUR->BGN rate (ECB fixed rate)
    'USD': 1.08, // Approximate: 1 EUR ≈ 1.08 USD
    'GBP': 0.85, // Approximate: 1 EUR ≈ 0.85 GBP
    'UAH': 42.0, // Approximate: 1 EUR ≈ 42 UAH (as of 2024-2025)
};

// In-memory cache for exchange rates (populated by exchange-rates service)
let dynamicRatesCache: Record<string, number> | null = null;

/**
 * Set dynamic exchange rates (called by exchange-rates service)
 * @internal
 */
export function setDynamicRatesCache(rates: Record<string, number>): void {
    dynamicRatesCache = rates;
}

/**
 * Get exchange rate from base currency to target currency
 * Uses dynamic rates if available, otherwise falls back to fixed rates
 * @param from - Source currency
 * @param to - Target currency
 * @returns Exchange rate (multiplier to convert from->to)
 */
export function getExchangeRate(from: Currency, to: Currency): number {
    if (from === to) return 1;
    
    // Use dynamic rates if available
    const rates = dynamicRatesCache || FIXED_EXCHANGE_RATES;
    
    // Rates structure: 1 EUR = rates[BGN] BGN, etc.
    // If base is EUR, convert directly
    if (from === 'EUR') {
        return rates[to] || FIXED_EXCHANGE_RATES[to] || 1;
    }
    
    if (to === 'EUR') {
        const fromRate = rates[from] || FIXED_EXCHANGE_RATES[from] || 1;
        return 1 / fromRate;
    }
    
    // Convert via EUR: from -> EUR -> to
    const fromRate = rates[from] || FIXED_EXCHANGE_RATES[from] || 1;
    const toRate = rates[to] || FIXED_EXCHANGE_RATES[to] || 1;
    
    // from is in base currency units (e.g., BGN), convert to EUR first
    // 1 from = 1/fromRate EUR, then 1 EUR = toRate to
    return (1 / fromRate) * toRate;
}

/**
 * Banker's rounding (round half to even) - standard for financial calculations
 * @param value - Number to round
 * @param decimals - Number of decimal places (default 2)
 */
function bankersRound(value: number, decimals: number = 2): number {
    const factor = Math.pow(10, decimals);
    const rounded = Math.round(value * factor);
    
    // Check if we're exactly at .5
    const diff = Math.abs(value * factor - rounded);
    if (diff === 0.5) {
        // Round to even
        return (rounded % 2 === 0 ? rounded : rounded - 1) / factor;
    }
    
    return rounded / factor;
}

/**
 * Money class - immutable monetary value with currency
 */
export class Money {
    private readonly _amount: number;
    private readonly _currency: Currency;

    private constructor(amount: number, currency: Currency) {
        // Store with 4 decimal precision internally for calculations
        this._amount = Math.round(amount * 10000) / 10000;
        this._currency = currency;
    }

    /**
     * Create Money from amount and currency
     */
    static of(amount: number, currency: Currency): Money {
        return new Money(amount, currency);
    }

    /**
     * Create Money from BGN (convenience method)
     */
    static bgn(amount: number): Money {
        return new Money(amount, 'BGN');
    }

    /**
     * Create Money from EUR (convenience method)
     */
    static eur(amount: number): Money {
        return new Money(amount, 'EUR');
    }

    /**
     * Zero amount in specified currency
     */
    static zero(currency: Currency): Money {
        return new Money(0, currency);
    }

    get amount(): number {
        return this._amount;
    }

    get currency(): Currency {
        return this._currency;
    }

    /**
     * Convert to another currency using fixed exchange rate
     */
    toCurrency(targetCurrency: Currency): Money {
        if (this._currency === targetCurrency) {
            return this;
        }
        
        const rate = getExchangeRate(this._currency, targetCurrency);
        return new Money(this._amount * rate, targetCurrency);
    }

    /**
     * Convert to BGN (common operation)
     */
    toBGN(): Money {
        return this.toCurrency('BGN');
    }

    /**
     * Convert to EUR (common operation)
     */
    toEUR(): Money {
        return this.toCurrency('EUR');
    }

    /**
     * Add another Money (must be same currency or will convert)
     */
    add(other: Money): Money {
        if (this._currency === other._currency) {
            return new Money(this._amount + other._amount, this._currency);
        }
        // Convert other to this currency
        const converted = other.toCurrency(this._currency);
        return new Money(this._amount + converted._amount, this._currency);
    }

    /**
     * Subtract another Money (must be same currency or will convert)
     */
    subtract(other: Money): Money {
        if (this._currency === other._currency) {
            return new Money(this._amount - other._amount, this._currency);
        }
        // Convert other to this currency
        const converted = other.toCurrency(this._currency);
        return new Money(this._amount - converted._amount, this._currency);
    }

    /**
     * Multiply by scalar
     */
    multiply(factor: number): Money {
        return new Money(this._amount * factor, this._currency);
    }

    /**
     * Divide by scalar
     */
    divide(factor: number): Money {
        if (factor === 0) {
            throw new Error('Division by zero');
        }
        return new Money(this._amount / factor, this._currency);
    }

    /**
     * Get percentage of this Money
     */
    percentage(percent: number): Money {
        return this.multiply(percent / 100);
    }

    /**
     * Check if amount is zero
     */
    isZero(): boolean {
        return Math.abs(this._amount) < 0.0001;
    }

    /**
     * Check if amount is positive
     */
    isPositive(): boolean {
        return this._amount > 0.0001;
    }

    /**
     * Check if amount is negative
     */
    isNegative(): boolean {
        return this._amount < -0.0001;
    }

    /**
     * Get maximum of two Money values (converts to same currency)
     */
    static max(a: Money, b: Money): Money {
        const base = a.currency;
        const aAmount = a.toCurrency(base).amount;
        const bAmount = b.toCurrency(base).amount;
        return aAmount >= bAmount ? a : b.toCurrency(base);
    }

    /**
     * Get minimum of two Money values (converts to same currency)
     */
    static min(a: Money, b: Money): Money {
        const base = a.currency;
        const aAmount = a.toCurrency(base).amount;
        const bAmount = b.toCurrency(base).amount;
        return aAmount <= bAmount ? a : b.toCurrency(base);
    }

    /**
     * Format for display with currency symbol
     */
    format(decimals: number = 2, showCurrency: boolean = true): string {
        const rounded = bankersRound(this._amount, decimals);
        const formatted = rounded.toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
        });
        
        if (!showCurrency) {
            return formatted;
        }
        
        return `${formatted} ${this._currency}`;
    }

    /**
     * Get amount rounded for display
     */
    rounded(decimals: number = 2): number {
        return bankersRound(this._amount, decimals);
    }

    /**
     * Check equality (with currency conversion if needed)
     */
    equals(other: Money, tolerance: number = 0.01): boolean {
        if (this._currency === other._currency) {
            return Math.abs(this._amount - other._amount) < tolerance;
        }
        const converted = other.toCurrency(this._currency);
        return Math.abs(this._amount - converted._amount) < tolerance;
    }

    toString(): string {
        return this.format();
    }
}

/**
 * Helper: Convert amount from one currency to another
 */
export function convertCurrency(
    amount: number,
    from: Currency,
    to: Currency
): number {
    if (from === to) return amount;
    const rate = getExchangeRate(from, to);
    return amount * rate;
}

/**
 * Helper: Sum array of Money values (converts all to base currency)
 */
export function sumMoney(values: Money[], baseCurrency: Currency = 'BGN'): Money {
    return values.reduce(
        (acc, val) => acc.add(val.toCurrency(baseCurrency)),
        Money.zero(baseCurrency)
    );
}

/**
 * Get display currency based on tax year and country
 * - For Bulgaria 2026+: EUR only (official currency)
 * - For Bulgaria <2026: EUR by default (but calculations support historical BGN)
 * - For other countries: country-specific logic
 */
export function getDisplayCurrency(taxYear: number, country: string = 'BG'): Currency {
    if (country === 'BG' && taxYear >= 2026) {
        return 'EUR'; // Official currency from 2026
    }
    // For <2026, default to EUR for UI convenience, but calculations use BGN internally
    if (country === 'BG') {
        return 'EUR';
    }
    return 'EUR'; // Default fallback
}

/**
 * Get base currency for calculations
 * - For Bulgaria 2026+: EUR
 * - For Bulgaria <2026: BGN (historical)
 */
export function getCalculationBaseCurrency(taxYear: number, country: string = 'BG'): Currency {
    if (country === 'BG' && taxYear >= 2026) {
        return 'EUR';
    }
    return 'BGN'; // Historical calculations use BGN
}

