import { ResidenceResult, TaxFacts, TaxProfile } from './types';

export function determineResidence(profile: TaxProfile, facts: TaxFacts): ResidenceResult {
    const reasons: string[] = [];

    // Criterion 1: 183 Days
    if (facts.daysInBulgaria > 183) {
        reasons.push(`Physical presence in Bulgaria (${facts.daysInBulgaria} days) > 183 days.`);
        return {
            status: 'RESIDENT',
            confidence: 'HIGH',
            reasons
        };
    }

    // Criterion 2: Center of Vital Interests
    if (profile.centerOfVitalInterests === 'BG') {
        reasons.push('Center of Vital Interests declared as Bulgaria.');
        return {
            status: 'RESIDENT',
            confidence: 'MEDIUM',
            reasons
        };
    } 
    
    if (profile.centerOfVitalInterests === 'ABROAD') {
        reasons.push('Physical presence < 183 days and Center of Vital Interests is abroad.');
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
