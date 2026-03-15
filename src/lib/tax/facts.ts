import { TaxFacts, TaxProfile } from './types';
import { differenceInDays, parseISO, isWithinInterval } from 'date-fns';

/**
 * Determines the effective work country for a specific date.
 * Rules v3.1.1a:
 * 1. If explicit overrides exists -> use it (logic outside, here we assume date-based lookup)
 * 2. If !mismatch -> use residence country for that date
 * 3. If mismatch -> use workPeriods
 * 4. Fallback -> undefined
 */
export function getEffectiveWorkCountry(profile: TaxProfile, dateStr: string): string | undefined {
    const date = parseISO(dateStr);

    // 1. Explicit override passed in? (This helper is generic, caller handles income-specific override)

    // 2. Mismatch Logic
    if (profile.hasWorkLocationMismatch) {
        const period = profile.workPeriods.find(p =>
            isWithinInterval(date, { start: parseISO(p.start), end: parseISO(p.end) })
        );
        return period?.country;
    } else {
        const period = profile.residencePeriods.find(p =>
            isWithinInterval(date, { start: parseISO(p.start), end: parseISO(p.end) })
        );
        return period?.country;
    }
}

export function deriveFacts(profile: TaxProfile): TaxFacts {
    const selectedCountry = profile.residencePeriods[0]?.country || 'BG';

    // 1. Calculate days in selected country (stored in legacy daysInBulgaria field for compatibility)
    let daysInSelectedCountry = 0;
    profile.residencePeriods.forEach(p => {
        if (p.country === selectedCountry) {
            const start = parseISO(p.start);
            const end = parseISO(p.end);
            daysInSelectedCountry += differenceInDays(end, start) + 1; // Inclusive
        }
    });

    // 2. Income analysis
    const hasForeignIncome = profile.incomes.some(i => (i.sourceCountry || '').toUpperCase() !== selectedCountry);

    const selfInsuredCategories = ['FREELANCE', 'BUSINESS', 'RENT', 'OTHER']; // Simplified
    const mayBeSelfInsured = profile.incomes.some(i => selfInsuredCategories.includes(i.category));

    // 3. Status
    const isSelfInsured = profile.isSelfInsured === 'YES';

    return {
        daysInBulgaria: daysInSelectedCountry,
        hasForeignIncome,
        mayBeSelfInsured,
        isSelfInsured
    };
}
