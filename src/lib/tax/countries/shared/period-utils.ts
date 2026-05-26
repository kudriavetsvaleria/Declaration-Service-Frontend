import { TaxProfile } from '../../types';

function daysInYear(taxYear: number): number {
    return taxYear % 4 === 0 && (taxYear % 100 !== 0 || taxYear % 400 === 0) ? 366 : 365;
}

/**
 * Returns total days the user spent in the given country across all residence periods.
 */
export function getDaysInCountry(profile: TaxProfile, countryCode: string): number {
    const cc = countryCode.toUpperCase();
    let days = 0;
    for (const period of profile.residencePeriods) {
        if ((period.country || '').toUpperCase() !== cc) continue;
        const start = new Date(period.start);
        const end = new Date(period.end);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) continue;
        days += Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
    }
    return days;
}

/**
 * Returns true if the user qualifies as a tax resident of the given country.
 * The standard OECD/EU rule: ≥183 days presence in the tax year.
 */
export function isTaxResident(profile: TaxProfile, countryCode: string): boolean {
    return getDaysInCountry(profile, countryCode) >= 183;
}

/**
 * Returns true if the income should be included in a country's tax base.
 * For residents: all income (worldwide).
 * For non-residents: only income sourced from that country.
 *
 * Logic for sourceCountry:
 *   - empty/undefined → assume it matches the residence country (default source)
 *   - explicitly set → compare to taxCountry
 */
export function isIncomeInScope(
    incomeSourceCountry: string | undefined,
    taxCountry: string,
    isResident: boolean,
): boolean {
    if (isResident) return true;
    const src = (incomeSourceCountry || taxCountry).toUpperCase();
    return src === taxCountry.toUpperCase();
}

/**
 * Returns the fraction of the tax year the user spent in the given country (0–1).
 * Used to prorate YEAR-period incomes — if the user was there the full year the result is 1.0.
 */
export function getResidenceFraction(profile: TaxProfile, countryCode: string): number {
    const cc = countryCode.toUpperCase();
    let days = 0;
    for (const period of profile.residencePeriods) {
        if ((period.country || '').toUpperCase() !== cc) continue;
        const start = new Date(period.start);
        const end = new Date(period.end);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) continue;
        // +1 because both start and end day count as days of presence
        days += Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
    }
    const total = daysInYear(profile.taxYear);
    return Math.min(1, Math.max(0, days / total));
}

/**
 * Convert a gross income amount to its annual equivalent.
 * MONTH: multiply by monthsActive (1–12).
 * YEAR: multiply by the fraction of the year spent in the residence country.
 */
export function toAnnualAmount(
    grossAmount: number,
    period: 'MONTH' | 'YEAR' | undefined,
    monthsActive: number | undefined,
    yearFraction: number,
): number {
    if (period === 'MONTH') {
        return (grossAmount || 0) * Math.min(12, Math.max(1, monthsActive || 12));
    }
    return (grossAmount || 0) * yearFraction;
}
