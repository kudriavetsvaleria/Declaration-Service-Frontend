import { describe, it, expect } from 'vitest';
import { getNextStep, getTreeNodes } from './flow';
import { DEFAULT_PROFILE, TaxProfile } from '../tax/types';

describe('Wizard Flow Logic', () => {

    it('returns null for next step at the end', () => {
        expect(getNextStep('summary', DEFAULT_PROFILE)).toBe(null);
    });

    it('navigates correctly through residence steps', () => {
        expect(getNextStep('residence_country', DEFAULT_PROFILE)).toBe('residence_dates');
        expect(getNextStep('residence_dates', DEFAULT_PROFILE)).toBe('work_mismatch_check');
    });

    it('skips work_mismatch_details if flag is false', () => {
        const profile: TaxProfile = { ...DEFAULT_PROFILE, hasWorkLocationMismatch: false };
        // Sequence: check -> work_mismatch_details (conditional) -> income_intro

        // From check, since mismatch is false, it should skip 'work_mismatch_details' and go to 'income_intro'
        expect(getNextStep('work_mismatch_check', profile)).toBe('income_intro');
    });

    it('shows work_mismatch_details if flag is true', () => {
        const profile: TaxProfile = { ...DEFAULT_PROFILE, hasWorkLocationMismatch: true };
        expect(getNextStep('work_mismatch_check', profile)).toBe('work_mismatch_details');
    });

    it('calculates tree nodes correctly', () => {
        const profile: TaxProfile = { ...DEFAULT_PROFILE };
        const nodes = getTreeNodes('residence_dates', profile);

        // country: completed (since dates is current, country is before it)
        // dates: current
        // mismatch_check: next

        const countryNode = nodes.find(n => n.id === 'residence_country');
        expect(countryNode?.status).toBe('completed');

        const datesNode = nodes.find(n => n.id === 'residence_dates');
        expect(datesNode?.status).toBe('current');

        const checkNode = nodes.find(n => n.id === 'work_mismatch_check');
        expect(checkNode?.status).toBe('next');
    });
});
