import { differenceInDays, parseISO } from 'date-fns';
import { ResidenceResult, TaxFacts, TaxProfile } from '../../types';
import { DE_TAX_CONFIG } from './config';
import { getCurrentLanguage } from '@/i18n/currentLanguage';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

function calculateDaysInGermany(profile: TaxProfile): number {
    let days = 0;
    profile.residencePeriods.forEach((period) => {
        if (period.country === 'DE') {
            const start = parseISO(period.start);
            const end = parseISO(period.end);
            days += differenceInDays(end, start) + 1;
        }
    });
    return days;
}

export function determineResidenceDE(profile: TaxProfile, _facts: TaxFacts): ResidenceResult {
    const reasons: string[] = [];
    const daysInGermany = calculateDaysInGermany(profile);
    const daysThreshold = DE_TAX_CONFIG.thresholds.daysThreshold;

    if (daysInGermany >= daysThreshold) {
        reasons.push(l(
            `Фізична присутність у Німеччині (${daysInGermany} днів) досягає/перевищує поріг ~6 місяців постійного проживання.`,
            `Physical presence in Germany (${daysInGermany} days) is at/above ~6-month habitual-abode threshold.`
        ));
        return { status: 'RESIDENT', confidence: 'HIGH', reasons };
    }

    if (profile.centerOfVitalInterests === 'DE') {
        reasons.push(l(
            'Центр життєвих інтересів задекларований як Німеччина.',
            'Center of vital interests declared as Germany.'
        ));
        return { status: 'RESIDENT', confidence: 'MEDIUM', reasons };
    }

    if (profile.centerOfVitalInterests === 'ABROAD' && daysInGermany < daysThreshold) {
        reasons.push(l(
            'Центр життєвих інтересів задекларований за кордоном і поріг постійного проживання в Німеччині не досягнутий.',
            'Center of vital interests declared abroad and no habitual abode threshold reached in Germany.'
        ));
        return { status: 'NON_RESIDENT', confidence: 'MEDIUM', reasons };
    }

    reasons.push(l(
        'Недостатньо даних для остаточного визначення резидентства.',
        'Insufficient data for final tie-breaker residence decision.'
    ));
    return { status: 'UNCERTAIN', confidence: 'LOW', reasons };
}
