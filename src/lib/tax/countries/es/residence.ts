import { differenceInDays, parseISO } from 'date-fns';
import { ResidenceResult, TaxFacts, TaxProfile } from '../../types';
import { getCurrentLanguage } from '@/i18n/currentLanguage';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

function calculateDaysInSpain(profile: TaxProfile): number {
    let days = 0;
    profile.residencePeriods.forEach((period) => {
        if (period.country === 'ES') {
            const start = parseISO(period.start);
            const end = parseISO(period.end);
            days += differenceInDays(end, start) + 1;
        }
    });
    return days;
}

export function determineResidenceES(profile: TaxProfile, _facts: TaxFacts): ResidenceResult {
    const reasons: string[] = [];
    const daysInSpain = calculateDaysInSpain(profile);

    if (daysInSpain > 183) {
        reasons.push(l(
            `Фізична присутність в Іспанії (${daysInSpain} днів) перевищує поріг 183 днів.`,
            `Physical presence in Spain (${daysInSpain} days) exceeds 183-day threshold.`
        ));
        return { status: 'RESIDENT', confidence: 'HIGH', reasons };
    }

    if (profile.centerOfVitalInterests === 'ES') {
        reasons.push(l(
            'Центр основних економічних/особистих інтересів задекларований як Іспанія.',
            'Center of main economic/personal interests declared as Spain.'
        ));
        return { status: 'RESIDENT', confidence: 'MEDIUM', reasons };
    }

    if (profile.centerOfVitalInterests === 'ABROAD' && daysInSpain <= 183) {
        reasons.push(l(
            'Присутність не перевищує 183 днів і центр інтересів задекларований за кордоном.',
            'No >183-day presence and center of interests declared abroad.'
        ));
        return { status: 'NON_RESIDENT', confidence: 'MEDIUM', reasons };
    }

    reasons.push(l(
        'Недостатньо даних для остаточного визначення резидентства за ДПО.',
        'Insufficient data for final treaty tie-breaker residence determination.'
    ));
    return { status: 'UNCERTAIN', confidence: 'LOW', reasons };
}
