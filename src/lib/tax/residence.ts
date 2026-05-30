import { ResidenceResult, TaxFacts, TaxProfile } from './types';
import { getCurrentLanguage } from '@/i18n/currentLanguage';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

export function determineResidence(profile: TaxProfile, facts: TaxFacts): ResidenceResult {
    const reasons: string[] = [];

    // Criterion 1: 183 Days
    if (facts.daysInBulgaria > 183) {
        reasons.push(l(
            `Фізична присутність у Болгарії (${facts.daysInBulgaria} днів) > 183 днів.`,
            `Physical presence in Bulgaria (${facts.daysInBulgaria} days) > 183 days.`
        ));
        return {
            status: 'RESIDENT',
            confidence: 'HIGH',
            reasons
        };
    }

    // Criterion 2: Center of Vital Interests
    if (profile.centerOfVitalInterests === 'BG') {
        reasons.push(l(
            'Центр життєвих інтересів задекларований як Болгарія.',
            'Center of Vital Interests declared as Bulgaria.'
        ));
        return {
            status: 'RESIDENT',
            confidence: 'MEDIUM',
            reasons
        };
    }

    if (profile.centerOfVitalInterests === 'ABROAD') {
        reasons.push(l(
            'Фізична присутність < 183 днів і центр життєвих інтересів знаходиться за кордоном.',
            'Physical presence < 183 days and Center of Vital Interests is abroad.'
        ));
        return {
            status: 'NON_RESIDENT',
            confidence: 'MEDIUM',
            reasons
        };
    }

    // Fallback
    reasons.push(l(
        'Недостатньо даних для визначення центру життєвих інтересів.',
        'Insufficient data to determine center of vital interests.'
    ));
    return {
        status: 'UNCERTAIN',
        confidence: 'LOW',
        reasons
    };
}
