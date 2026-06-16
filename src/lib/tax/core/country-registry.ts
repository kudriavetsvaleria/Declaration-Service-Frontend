import type { CountryTaxSystem } from './country-interface';

// ── Synchronous static data (safe to import eagerly) ──────────────────────────

const COUNTRY_META: Record<string, { name: string; currency: string }> = {
    BG: { name: 'Bulgaria',  currency: 'BGN' },
    PL: { name: 'Poland',    currency: 'PLN' },
    DE: { name: 'Germany',   currency: 'EUR' },
    ES: { name: 'Spain',     currency: 'EUR' },
    FR: { name: 'France',    currency: 'EUR' },
    UA: { name: 'Ukraine',   currency: 'UAH' },
};

// ── Runtime module cache ───────────────────────────────────────────────────────

const _cache = new Map<string, CountryTaxSystem>();

function normalizeCountryCode(code: string): string {
    const n = (code || '').toUpperCase();
    return n === 'CZ' ? 'UA' : n; // backward-compat for old saved drafts
}

async function loadCountryModule(code: string): Promise<CountryTaxSystem> {
    if (_cache.has(code)) return _cache.get(code)!;

    let mod: { default?: CountryTaxSystem } & Record<string, CountryTaxSystem>;
    switch (code) {
        case 'BG': mod = await import('../countries/bg') as typeof mod; break;
        case 'PL': mod = await import('../countries/pl') as typeof mod; break;
        case 'DE': mod = await import('../countries/de') as typeof mod; break;
        case 'ES': mod = await import('../countries/es') as typeof mod; break;
        case 'FR': mod = await import('../countries/fr') as typeof mod; break;
        case 'UA': mod = await import('../countries/ua') as typeof mod; break;
        default:
            throw new Error(`Tax system for country '${code}' not found. Supported: ${Object.keys(COUNTRY_META).join(', ')}`);
    }

    // Each country module exports a named *_TAX_SYSTEM constant.
    const system: CountryTaxSystem =
        (mod as Record<string, CountryTaxSystem>)[`${code}_TAX_SYSTEM`] ?? Object.values(mod)[0];

    _cache.set(code, system);
    return system;
}

// ── Public async API ───────────────────────────────────────────────────────────

/** Async — loads and caches the country module on first call. */
export async function getCountryTaxSystemAsync(countryCode: string): Promise<CountryTaxSystem> {
    return loadCountryModule(normalizeCountryCode(countryCode));
}

/**
 * Sync — returns cached system. Throws if not yet loaded.
 * Use only after a preceding `getCountryTaxSystemAsync` call.
 */
export function getCountryTaxSystem(countryCode: string): CountryTaxSystem {
    const code = normalizeCountryCode(countryCode);
    const system = _cache.get(code);
    if (!system) {
        throw new Error(
            `Tax system for '${code}' not yet loaded. Call getCountryTaxSystemAsync first.`
        );
    }
    return system;
}

/** Preload a country module in the background (fire-and-forget). */
export function preloadCountry(countryCode: string): void {
    void loadCountryModule(normalizeCountryCode(countryCode));
}

// ── Lightweight sync helpers (no module loading needed) ───────────────────────

export function getSupportedCountries(): string[] {
    return Object.keys(COUNTRY_META);
}

export function isCountrySupported(countryCode: string): boolean {
    return normalizeCountryCode(countryCode) in COUNTRY_META;
}

export function getCountryName(countryCode: string): string {
    return COUNTRY_META[normalizeCountryCode(countryCode)]?.name ?? countryCode;
}

export function getCountryCurrency(countryCode: string, taxYear?: number): string {
    const code = normalizeCountryCode(countryCode);
    if (code === 'BG' && typeof taxYear === 'number' && taxYear >= 2026) return 'EUR';
    return COUNTRY_META[code]?.currency ?? 'EUR';
}
