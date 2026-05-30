import { differenceInDays, parseISO } from 'date-fns';
import { ResidenceResult, TaxFacts, TaxProfile } from '../../types';
import { UA_TAX_CONFIG } from './config';
import { getCurrentLanguage } from '@/i18n/currentLanguage';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

function calculateDaysInUkraine(profile: TaxProfile): number {
    let days = 0;
    profile.residencePeriods.forEach((period) => {
        if ((period.country || '').toUpperCase() === 'UA') {
            const start = parseISO(period.start);
            const end = parseISO(period.end);
            days += differenceInDays(end, start) + 1;
        }
    });
    return days;
}

export function determineResidenceUA(profile: TaxProfile, _facts: TaxFacts): ResidenceResult {
    const reasons: string[] = [];
    const daysInUkraine = calculateDaysInUkraine(profile);
    const daysThreshold = UA_TAX_CONFIG.thresholds.daysThreshold;

    if (profile.centerOfVitalInterests?.toUpperCase() === 'UA') {
        reasons.push(l(
            'Центр життєвих інтересів задекларований в Україні (сімейні/майнові/економічні зв\'язки).',
            'Center of vital interests declared in Ukraine (family/home/economic ties).'
        ));
        return { status: 'RESIDENT', confidence: 'HIGH', reasons };
    }

    if (daysInUkraine >= daysThreshold) {
        reasons.push(l(
            `Фізична присутність в Україні (${daysInUkraine} днів) відповідає правилу ${daysThreshold} днів.`,
            `Physical presence in Ukraine (${daysInUkraine} days) meets the ${daysThreshold}-day rule.`
        ));
        return { status: 'RESIDENT', confidence: 'HIGH', reasons };
    }

    if (profile.residenceStatus?.type === 'PERMANENT_RESIDENCE') {
        reasons.push(l(
            'Статус постійного проживання свідчить про стабільний зв\'язок з Україною для цілей оподаткування.',
            'Permanent residence status indicates stable tax residence nexus with Ukraine.'
        ));
        return { status: 'RESIDENT', confidence: 'MEDIUM', reasons };
    }

    if (profile.centerOfVitalInterests?.toUpperCase() === 'ABROAD' && daysInUkraine < daysThreshold) {
        reasons.push(l(
            'Центр життєвих інтересів задекларований за кордоном і поріг 183 днів в Україні не досягнутий.',
            'Center of vital interests declared abroad and 183-day threshold in Ukraine is not met.'
        ));
        return { status: 'NON_RESIDENT', confidence: 'MEDIUM', reasons };
    }

    reasons.push(l(
        'Показники для автоматичного визначення резидентства є неповними.',
        'Residence tie-breaker indicators are incomplete for a decisive automatic result.'
    ));
    return { status: 'UNCERTAIN', confidence: 'LOW', reasons };
}
