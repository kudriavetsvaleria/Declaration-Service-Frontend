/**
 * Module-level exchange rate override store.
 *
 * Usage:
 *   rateStore.set(rates);          // inject before calculation
 *   taxSystem.calculateTax(profile);
 *   rateStore.clear();             // restore defaults
 *
 * Each country's toXXX() function calls rateStore.getRate() to resolve
 * the final rate with this priority:
 *   1. Dynamic rates fetched from Frankfurter + NBU (most accurate)
 *   2. Static config rate passed by the caller (e.g. DE_TAX_CONFIG.exchangeRates)
 */

let _rates: Record<string, number> | null = null;

export const rateStore = {
    /** Inject dynamic rates before running any calculation. */
    set(rates: Record<string, number>): void {
        _rates = rates;
    },

    /**
     * Resolve the exchange rate for a currency.
     * @param currency    Source currency code (e.g. 'UAH', 'PLN').
     * @param configRate  Static fallback from the country config.
     * @returns Dynamic rate if loaded, otherwise configRate.
     */
    getRate(currency: string | undefined, configRate: number): number {
        if (!currency || !_rates) return configRate;
        return _rates[currency] ?? configRate;
    },

    /** Clear the store after calculation to avoid stale data. */
    clear(): void {
        _rates = null;
    },

    hasRates(): boolean {
        return _rates !== null;
    },
};
