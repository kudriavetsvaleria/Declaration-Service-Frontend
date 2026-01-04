/**
 * Exchange rates service with caching
 * 
 * Uses exchangerate-api.com (free tier, no API key required)
 * - No authentication needed
 * - Free tier has rate limits (reasonable for this use case)
 * - Updates daily
 * - Fallback to fixed rates if API is unavailable
 * 
 * Cache duration: 1 hour (to minimize API calls while keeping rates reasonably fresh)
 * 
 * Supported currencies: EUR (base), BGN, USD, GBP, UAH
 */

import { Currency, setDynamicRatesCache } from './money';

// Fixed exchange rates as fallback (base currency: EUR)
// Structure: 1 EUR = X units of other currency
const FIXED_FALLBACK_RATES: Record<string, number> = {
    'EUR': 1, // Base
    'BGN': 1.95583, // Fixed EUR->BGN rate (ECB fixed rate)
    'USD': 1.08, // Approximate: 1 EUR ≈ 1.08 USD
    'GBP': 0.85, // Approximate: 1 EUR ≈ 0.85 GBP
    'UAH': 42.0, // Approximate: 1 EUR ≈ 42 UAH (as of 2024-2025)
};

interface ExchangeRatesCache {
    rates: Record<string, number>;
    timestamp: number;
    base: string;
}

const CACHE_DURATION = 60 * 60 * 1000; // 1 hour cache
let ratesCache: ExchangeRatesCache | null = null;

/**
 * Fetch exchange rates from free API
 * Uses exchangerate-api.com (no key required, but has rate limits)
 */
async function fetchExchangeRates(): Promise<Record<string, number> | null> {
    try {
        // Try exchangerate-api.com (free, no key required)
        // Base currency is EUR
        const response = await fetch('https://api.exchangerate-api.com/v4/latest/EUR');
        
        if (!response.ok) {
            console.warn('Exchange rate API failed, using fallback rates');
            return null;
        }
        
        const data = await response.json();
        
        if (!data.rates) {
            return null;
        }
        
        // Convert to our format: rates from base currency (EUR)
        // API returns: 1 EUR = X BGN (where X = data.rates['BGN'])
        // But we also need to handle BGN->EUR for fixed rate 1.95583
        const rates: Record<string, number> = {
            'EUR': 1, // Base currency
            'BGN': data.rates['BGN'] || 1.95583, // 1 EUR = X BGN (usually 1.95583 fixed)
            'USD': data.rates['USD'] || 1.08, // Approximate fallback
            'GBP': data.rates['GBP'] || 0.85, // Approximate fallback
            'UAH': data.rates['UAH'] || 42.0, // Approximate fallback (1 EUR ≈ 42 UAH in 2024)
        };
        
        return rates;
    } catch (error) {
        console.warn('Failed to fetch exchange rates:', error);
        return null;
    }
}

/**
 * Get exchange rates with caching
 * Returns cached rates if available and fresh, otherwise fetches new rates
 */
export async function getExchangeRates(): Promise<Record<string, number>> {
    const now = Date.now();
    
    // Check cache
    if (ratesCache && (now - ratesCache.timestamp) < CACHE_DURATION) {
        return ratesCache.rates;
    }
    
    // Try to fetch new rates
    const newRates = await fetchExchangeRates();
    
    if (newRates) {
        ratesCache = {
            rates: newRates,
            timestamp: now,
            base: 'EUR'
        };
        // Update money.ts cache for synchronous access
        setDynamicRatesCache(newRates);
        return newRates;
    }
    
    // If fetch failed, use cached rates even if stale, or fallback to fixed
    if (ratesCache) {
        console.warn('Using stale cached exchange rates');
        setDynamicRatesCache(ratesCache.rates);
        return ratesCache.rates;
    }
    
    // Final fallback: fixed rates
    console.warn('Using fallback fixed exchange rates');
    setDynamicRatesCache(FIXED_FALLBACK_RATES);
    return FIXED_FALLBACK_RATES;
}

/**
 * Get exchange rate between two currencies
 * This function will use cached or fetch rates as needed
 */
export async function getExchangeRate(from: Currency, to: Currency): Promise<number> {
    if (from === to) return 1;
    
    const rates = await getExchangeRates();
    
    // If base is EUR, we need to convert via EUR
    // rates contain multipliers: 1 EUR = rates[BGN] BGN, etc.
    
    if (from === 'EUR') {
        return rates[to] || FIXED_FALLBACK_RATES[to] || 1;
    }
    
    if (to === 'EUR') {
        return 1 / (rates[from] || FIXED_FALLBACK_RATES[from] || 1);
    }
    
    // Convert via EUR: from -> EUR -> to
    const fromToEUR = rates[from] ? 1 / rates[from] : (1 / (FIXED_FALLBACK_RATES[from] || 1));
    const eurToTo = rates[to] || FIXED_FALLBACK_RATES[to] || 1;
    
    return fromToEUR * eurToTo;
}

/**
 * Preload exchange rates (call this early in app lifecycle)
 */
export function preloadExchangeRates(): void {
    getExchangeRates().catch(err => {
        console.warn('Failed to preload exchange rates:', err);
    });
}

/**
 * Clear exchange rates cache (useful for testing or forced refresh)
 */
export function clearExchangeRatesCache(): void {
    ratesCache = null;
}

