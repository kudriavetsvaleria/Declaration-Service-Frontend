/**
 * Exchange rate service — fetches rates via the backend proxy.
 *
 * Previously called api.frankfurter.app and bank.gov.ua directly from the browser,
 * which was blocked by CORS. Now all requests go through /api/v1/exchange-rates
 * so there are no cross-origin issues.
 *
 * Rates are cached in localStorage per (baseCurrency + taxYear) for 24 hours.
 * On any error, returns null — callers fall back to static config.
 */

const CACHE_KEY = 'ds_exchange_rates_v2';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CacheStore {
    [key: string]: { rates: Record<string, number>; timestamp: number };
}

function loadCache(): CacheStore {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        return raw ? (JSON.parse(raw) as CacheStore) : {};
    } catch {
        return {};
    }
}

function saveCache(cache: CacheStore): void {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
        // Silently ignore storage errors (private browsing, quota exceeded, etc.)
    }
}

function cacheKey(base: string, year: number): string {
    return `${base}_${year}`;
}

const BASE_CURRENCY_MAP: Record<string, string> = {
    DE: 'EUR', FR: 'EUR', ES: 'EUR',
    PL: 'PLN',
    UA: 'UAH',
    BG: 'BGN',
};

/**
 * Fetch exchange rates for a country and tax year via the backend proxy.
 * Returns rates in the country's base currency.
 * Results are cached 24 h in localStorage.
 * Returns null on any error — callers should fall back to static config.
 */
export async function fetchDynamicRates(
    countryCode: string,
    taxYear: number
): Promise<Record<string, number> | null> {
    const base = BASE_CURRENCY_MAP[countryCode.toUpperCase()];
    if (!base) return null;

    const key = cacheKey(base, taxYear);
    const cache = loadCache();
    const entry = cache[key];
    if (entry && Date.now() - entry.timestamp < CACHE_TTL_MS) {
        return entry.rates;
    }

    try {
        const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || 'http://localhost:5069';
        const url = `${apiBase}/api/v1/exchange-rates?base_currency=${base}&year=${taxYear}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });

        if (!res.ok) throw new Error(`Backend exchange rates ${res.status}`);

        const data = (await res.json()) as Record<string, number>;

        cache[key] = { rates: data, timestamp: Date.now() };
        saveCache(cache);
        return data;
    } catch (err) {
        console.warn(`[exchangeRateService] Failed to fetch rates for ${countryCode} ${taxYear}:`, err);
        return null;
    }
}

/** Clear all cached rates (e.g., for testing or manual refresh). */
export function clearRateCache(): void {
    try { localStorage.removeItem(CACHE_KEY); } catch {}
}
