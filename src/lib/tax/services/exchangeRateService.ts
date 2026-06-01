/**
 * Dynamic exchange rate service.
 *
 * Sources (both free, no API key):
 *  - Frankfurter (https://api.frankfurter.app) — ECB data for EUR↔PLN/USD/GBP/CZK
 *  - NBU (https://bank.gov.ua)                  — official UAH rates
 *
 * For past tax years: uses mid-year rate (July 1) as a close approximation of
 * the annual average, which is what most tax authorities use.
 * For the current year: uses the latest available rate.
 *
 * Rates are cached in localStorage per (baseCurrency + taxYear) for 24 hours.
 */

// ── Cache helpers ──────────────────────────────────────────────────────────────

const CACHE_KEY = 'ds_exchange_rates_v1';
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

// ── Frankfurter API ────────────────────────────────────────────────────────────

/**
 * Fetch EUR-based rates from Frankfurter (ECB).
 * Returns { EUR: 1, PLN: <PLN per 1 EUR>, USD: <USD per 1 EUR>, GBP: ..., CZK: ... }
 */
async function fetchFrankfurterEURRates(taxYear: number): Promise<Record<string, number>> {
    const currentYear = new Date().getFullYear();
    // For past complete years use mid-year (July 1) as approximation of annual average.
    // Frankfurter returns the nearest business day automatically.
    const date = taxYear < currentYear ? `${taxYear}-07-01` : 'latest';
    const url = `https://api.frankfurter.app/${date}?from=EUR&to=PLN,USD,GBP,CZK`;

    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Frankfurter ${res.status}`);
    const data = (await res.json()) as { rates: Record<string, number> };
    return { EUR: 1, ...data.rates };
}

// ── NBU API ────────────────────────────────────────────────────────────────────

/**
 * Fetch the annual average UAH/EUR rate from NBU.
 * Returns: number of UAH per 1 EUR.
 *
 * For past complete years: average of all daily rates for that year.
 * For the current year: latest published rate.
 */
async function fetchNBUUahPerEur(taxYear: number): Promise<number> {
    const currentYear = new Date().getFullYear();

    if (taxYear < currentYear) {
        // Annual average — all daily rates for the year
        const url = `https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=EUR&year=${taxYear}&json`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`NBU ${res.status}`);
        const data = (await res.json()) as Array<{ rate: number }>;
        if (!data.length) throw new Error('NBU returned empty array');
        return data.reduce((sum, d) => sum + d.rate, 0) / data.length;
    } else {
        // Latest rate for the current year
        const url = `https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=EUR&json`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`NBU ${res.status}`);
        const data = (await res.json()) as Array<{ rate: number }>;
        if (!data.length) throw new Error('NBU returned empty array');
        return data[0].rate;
    }
}

// ── Rate builders per base currency ───────────────────────────────────────────

/**
 * Rates for DE / FR / ES (EUR base).
 * Values are "EUR per 1 unit of foreign currency" (toEUR conversion).
 * Example: { EUR: 1, PLN: 0.234, USD: 0.935, GBP: 1.175, CZK: 0.040, UAH: 0.0194 }
 */
async function buildEURRates(
    eurRates: Record<string, number>,
    uahPerEur: number
): Promise<Record<string, number>> {
    const result: Record<string, number> = { EUR: 1 };
    for (const [cur, rate] of Object.entries(eurRates)) {
        if (cur === 'EUR') continue;
        result[cur] = 1 / rate; // invert: X-per-EUR → EUR-per-X
    }
    result['UAH'] = 1 / uahPerEur;
    return result;
}

/**
 * Rates for PL (PLN base).
 * Values are "PLN per 1 unit of foreign currency" (toPLN conversion).
 * Example: { PLN: 1, EUR: 4.28, USD: 3.97, GBP: 5.03, UAH: 0.097 }
 */
async function buildPLNRates(
    eurRates: Record<string, number>,
    uahPerEur: number
): Promise<Record<string, number>> {
    const plnPerEur = eurRates['PLN'] || 4.3;
    return {
        PLN: 1,
        EUR: plnPerEur,
        USD: plnPerEur / (eurRates['USD'] || 1.08),
        GBP: plnPerEur / (eurRates['GBP'] || 0.853),
        CZK: plnPerEur / (eurRates['CZK'] || 25.3),
        UAH: plnPerEur / uahPerEur,
    };
}

/**
 * Rates for UA (UAH base).
 * Values are "UAH per 1 unit of foreign currency" (toUAH conversion).
 * Example: { UAH: 1, EUR: 51.6, USD: 41.3, GBP: 65.2, PLN: 12.1, CZK: 2.0 }
 */
async function buildUAHRates(
    eurRates: Record<string, number>,
    uahPerEur: number
): Promise<Record<string, number>> {
    return {
        UAH: 1,
        EUR: uahPerEur,
        USD: uahPerEur / (eurRates['USD'] || 1.08),
        GBP: uahPerEur / (eurRates['GBP'] || 0.853),
        PLN: uahPerEur / (eurRates['PLN'] || 4.3),
        CZK: uahPerEur / (eurRates['CZK'] || 25.3),
    };
}

/**
 * Rates for BG (BGN base). EUR/BGN peg is fixed (1 EUR = 1.95583 BGN).
 * Values are "BGN per 1 unit of foreign currency" (toBGN conversion).
 * Example: { BGN: 1, EUR: 1.956, USD: 1.81, GBP: 2.29, PLN: 0.456, UAH: 0.038 }
 */
async function buildBGNRates(
    eurRates: Record<string, number>,
    uahPerEur: number
): Promise<Record<string, number>> {
    const EUR_BGN = 1.95583; // Fixed since 1999 (currency board)
    return {
        BGN: 1,
        EUR: EUR_BGN,
        USD: EUR_BGN / (eurRates['USD'] || 1.08),
        GBP: EUR_BGN / (eurRates['GBP'] || 0.853),
        PLN: EUR_BGN / (eurRates['PLN'] || 4.3),
        CZK: EUR_BGN / (eurRates['CZK'] || 25.3),
        UAH: EUR_BGN / uahPerEur,
    };
}

// ── Public API ─────────────────────────────────────────────────────────────────

const BASE_CURRENCY_MAP: Record<string, string> = {
    DE: 'EUR', FR: 'EUR', ES: 'EUR',
    PL: 'PLN',
    UA: 'UAH',
    BG: 'BGN',
};

/**
 * Fetch dynamic exchange rates for a country and tax year.
 * Returns rates optimised for that country's base currency.
 * Results are cached 24 h in localStorage.
 *
 * On any network error, returns null — callers should fall back to static config.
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
        const [eurRates, uahPerEur] = await Promise.all([
            fetchFrankfurterEURRates(taxYear),
            fetchNBUUahPerEur(taxYear),
        ]);

        let rates: Record<string, number>;
        switch (base) {
            case 'EUR': rates = await buildEURRates(eurRates, uahPerEur); break;
            case 'PLN': rates = await buildPLNRates(eurRates, uahPerEur); break;
            case 'UAH': rates = await buildUAHRates(eurRates, uahPerEur); break;
            case 'BGN': rates = await buildBGNRates(eurRates, uahPerEur); break;
            default: return null;
        }

        cache[key] = { rates, timestamp: Date.now() };
        saveCache(cache);
        return rates;
    } catch (err) {
        console.warn(`[exchangeRateService] Failed to fetch rates for ${countryCode} ${taxYear}:`, err);
        return null;
    }
}

/** Clear all cached rates (e.g., for testing or manual refresh). */
export function clearRateCache(): void {
    try { localStorage.removeItem(CACHE_KEY); } catch {}
}
