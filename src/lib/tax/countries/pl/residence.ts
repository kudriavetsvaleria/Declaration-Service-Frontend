// Poland Residence Rules
import { ResidenceResult, TaxFacts, TaxProfile } from '../../types';
import { PL_RESIDENCE_RULES } from './config';
import { differenceInDays, parseISO } from 'date-fns';

/**
 * Calculate days spent in Poland
 */
function calculateDaysInPoland(profile: TaxProfile): number {
    let days = 0;
    profile.residencePeriods.forEach(p => {
        if (p.country === 'PL') {
            const start = parseISO(p.start);
            const end = parseISO(p.end);
            days += differenceInDays(end, start) + 1; // Inclusive
        }
    });
    return days;
}

/**
 * Determine tax residence status for Poland
 */
export function determineResidencePL(profile: TaxProfile, _facts: TaxFacts): ResidenceResult {
    const reasons: string[] = [];

    // Criterion 1: 183 Days
    const daysThreshold = PL_RESIDENCE_RULES.daysThreshold;
    // Calculate days in Poland from profile
    const daysInPoland = calculateDaysInPoland(profile);
    if (daysInPoland > daysThreshold) {
        reasons.push(`Physical presence in Poland (${daysInPoland} days) > ${daysThreshold} days.`);
        return {
            status: 'RESIDENT',
            confidence: 'HIGH',
            reasons
        };
    }

    // Criterion 2: Center of Vital Interests
    if (profile.centerOfVitalInterests === 'PL') {
        reasons.push('Center of Vital Interests declared as Poland.');
        return {
            status: 'RESIDENT',
            confidence: 'MEDIUM',
            reasons
        };
    } 
    
    if (profile.centerOfVitalInterests && profile.centerOfVitalInterests !== 'PL') {
        const location = profile.centerOfVitalInterests === 'ABROAD'
            ? 'abroad'
            : `in ${profile.centerOfVitalInterests}`;
        reasons.push(`Physical presence < ${daysThreshold} days and Center of Vital Interests is ${location}.`);
        return {
            status: 'NON_RESIDENT',
            confidence: 'MEDIUM',
            reasons
        };
    }

    // Fallback
    reasons.push('Insufficient data to determine center of vital interests.');
    return {
        status: 'UNCERTAIN',
        confidence: 'LOW',
        reasons
    };
}
