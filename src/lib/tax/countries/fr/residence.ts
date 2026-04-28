import { differenceInDays, parseISO } from 'date-fns';
import { ResidenceResult, TaxFacts, TaxProfile } from '../../types';
import { FR_TAX_CONFIG } from './config';

function calculateDaysInFrance(profile: TaxProfile): number {
    let days = 0;
    profile.residencePeriods.forEach((period) => {
        if (period.country === 'FR') {
            const start = parseISO(period.start);
            const end = parseISO(period.end);
            days += differenceInDays(end, start) + 1;
        }
    });
    return days;
}

export function determineResidenceFR(profile: TaxProfile, _facts: TaxFacts): ResidenceResult {
    const reasons: string[] = [];
    const daysInFrance = calculateDaysInFrance(profile);

    if (profile.centerOfVitalInterests === 'FR') {
        reasons.push('Center of personal/economic interests declared as France.');
        return { status: 'RESIDENT', confidence: 'HIGH', reasons };
    }

    if (daysInFrance >= FR_TAX_CONFIG.thresholds.daysIndicator) {
        reasons.push(`Principal place of stay appears to be France (${daysInFrance} days).`);
        return { status: 'RESIDENT', confidence: 'MEDIUM', reasons };
    }

    if (profile.centerOfVitalInterests === 'ABROAD' && daysInFrance < FR_TAX_CONFIG.thresholds.daysIndicator) {
        reasons.push('Center of interests declared abroad and no principal-stay indicator in France.');
        return { status: 'NON_RESIDENT', confidence: 'MEDIUM', reasons };
    }

    reasons.push('Residence may depend on treaty tie-breaker (home, vital interests, habitual abode, nationality).');
    return { status: 'UNCERTAIN', confidence: 'LOW', reasons };
}
