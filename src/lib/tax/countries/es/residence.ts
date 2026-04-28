import { differenceInDays, parseISO } from 'date-fns';
import { ResidenceResult, TaxFacts, TaxProfile } from '../../types';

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
        reasons.push(`Physical presence in Spain (${daysInSpain} days) exceeds 183-day threshold.`);
        return { status: 'RESIDENT', confidence: 'HIGH', reasons };
    }

    if (profile.centerOfVitalInterests === 'ES') {
        reasons.push('Center of main economic/personal interests declared as Spain.');
        return { status: 'RESIDENT', confidence: 'MEDIUM', reasons };
    }

    if (profile.centerOfVitalInterests === 'ABROAD' && daysInSpain <= 183) {
        reasons.push('No >183-day presence and center of interests declared abroad.');
        return { status: 'NON_RESIDENT', confidence: 'MEDIUM', reasons };
    }

    reasons.push('Insufficient data for final treaty tie-breaker residence determination.');
    return { status: 'UNCERTAIN', confidence: 'LOW', reasons };
}
