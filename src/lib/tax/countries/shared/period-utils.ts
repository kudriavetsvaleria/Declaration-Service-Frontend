import { TaxProfile } from '../../types';

function daysInYear(taxYear: number): number {
    return taxYear % 4 === 0 && (taxYear % 100 !== 0 || taxYear % 400 === 0) ? 366 : 365;
}

/**
 * Returns total days the user spent in the given country across all residence periods
 * that fall within the selected tax year.
 *
 * Periods outside the tax year are ignored; periods that partially overlap are clamped
 * to Jan 1 – Dec 31 of the tax year.
 */
export function getDaysInCountry(profile: TaxProfile, countryCode: string): number {
    const cc = countryCode.toUpperCase();
    const yearStart = new Date(profile.taxYear, 0, 1).getTime();   // Jan 1
    const yearEnd   = new Date(profile.taxYear, 11, 31).getTime();  // Dec 31
    let days = 0;
    for (const period of profile.residencePeriods) {
        if ((period.country || '').toUpperCase() !== cc) continue;
        const start = new Date(period.start);
        const end   = new Date(period.end);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) continue;
        // Clamp to tax year boundaries
        const clampedStart = Math.max(start.getTime(), yearStart);
        const clampedEnd   = Math.min(end.getTime(),   yearEnd);
        if (clampedStart > clampedEnd) continue; // no overlap with tax year
        days += Math.round((clampedEnd - clampedStart) / 86_400_000) + 1;
    }
    return days;
}

/**
 * Returns true if the user qualifies as a tax resident of the given country.
 *
 * Priority order (mirrors OECD Model Convention Art. 4 tie-breakers):
 *  1. ≥183 days physical presence in the tax year.
 *  2. PERMANENT_RESIDENCE status → permanent home available → resident.
 *  3. Center of vital interests explicitly set to this country.
 *
 * WORK_PERMIT / TEMPORARY_RESIDENCE / TEMPORARY_PROTECTION alone do NOT
 * establish residency — days rule still applies.
 */
export function isTaxResident(profile: TaxProfile, countryCode: string): boolean {
    const cc = countryCode.toUpperCase();

    // Rule 1: physical presence
    if (getDaysInCountry(profile, cc) >= 183) return true;

    // Rule 2: permanent residence document implies a permanent home
    const statusType = profile.residenceStatus?.type;
    if (statusType === 'PERMANENT_RESIDENCE') return true;

    // Rule 3: user explicitly declared center of vital interests here
    if ((profile.centerOfVitalInterests || '').toUpperCase() === cc) return true;

    return false;
}

/**
 * Returns true if the income should be included in a country's tax base.
 * For residents: all income (worldwide).
 * For non-residents: only income sourced from that country.
 *
 * When workCountry is provided (physical place where work is performed),
 * DTT Art. 15 / Art. 7 logic applies for non-residents:
 *   - work performed IN the tax country → in scope (country of performance taxes)
 *   - work performed OUTSIDE the tax country (even if employer/client is there) → out of scope
 *
 * Logic for sourceCountry:
 *   - empty/undefined → assume it matches the residence country (default source)
 *   - explicitly set → compare to taxCountry
 */
export function isIncomeInScope(
    incomeSourceCountry: string | undefined,
    taxCountry: string,
    isResident: boolean,
    workCountry?: string,
): boolean {
    if (isResident) return true;

    const cc  = taxCountry.toUpperCase();
    const src = (incomeSourceCountry || taxCountry).toUpperCase();

    // DTT override: physical place of work determines taxation rights for non-residents
    if (workCountry) {
        const wc = workCountry.toUpperCase();
        if (wc === cc) return true;   // work performed here → this country taxes
        if (src === cc) return false; // employer/client here but work done abroad → not taxed here
    }

    return src === cc;
}

/**
 * Returns the fraction of the tax year the user spent in the given country (0–1).
 * Used to prorate YEAR-period incomes - if the user was there the full year the result is 1.0.
 *
 * Only days that fall within the selected tax year are counted; periods from other years
 * are clamped to the tax year boundaries and do not inflate the fraction.
 */
export function getResidenceFraction(profile: TaxProfile, countryCode: string): number {
    // getDaysInCountry already clamps to the tax year
    const days = getDaysInCountry(profile, countryCode);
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
