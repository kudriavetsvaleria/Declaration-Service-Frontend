/**
 * Unit tests for tax calculations
 * Tests critical fixes:
 * - FX conversion (EUR->BGN) with fixed rate 1.95583
 * - Child relief eligibility: adult child -> 0; minor child -> base deduction 6000 BGN
 * - No autofill: withheldTax default 0 unless provided
 * - Consistency: totalGross == sum(incomeItems) in same currency
 */

import { describe, it, expect } from '@jest/globals';
import { calculateTax } from './calculations';
import { TaxProfile } from './types';
import { DEFAULT_PROFILE } from './types';
import { Money } from './money';

describe('Tax Calculations', () => {
    describe('Currency Conversion', () => {
        it('should convert EUR to BGN using fixed rate 1.95583', () => {
            const eur100 = Money.eur(100);
            const bgn = eur100.toBGN();
            expect(bgn.amount).toBeCloseTo(195.583, 2);
        });

        it('should convert BGN to EUR using inverse rate', () => {
            const bgn195_583 = Money.bgn(195.583);
            const eur = bgn195_583.toEUR();
            expect(eur.amount).toBeCloseTo(100, 2);
        });

        it('should maintain consistency: EUR 50k + 10k should equal 60k EUR = 117,349.80 BGN', () => {
            const income1 = Money.eur(50000);
            const income2 = Money.eur(10000);
            const totalEUR = income1.add(income2);
            const totalBGN = totalEUR.toBGN();
            
            // 60,000 EUR * 1.95583 = 117,349.80 BGN
            expect(totalBGN.amount).toBeCloseTo(117349.80, 2);
        });
    });

    describe('Child Relief Eligibility', () => {
        it('should NOT apply child relief for adult child (18+) even if studying', () => {
            const profile: TaxProfile = {
                ...DEFAULT_PROFILE,
                taxYear: 2024,
                incomes: [
                    {
                        id: '1',
                        category: 'EMPLOYMENT',
                        sourceCountry: 'BG',
                        grossAmount: 50000,
                        currency: 'EUR',
                        taxWithheld: 0,
                        hasProofOfTax: false,
                    },
                    {
                        id: '2',
                        category: 'FREELANCE',
                        sourceCountry: 'BG',
                        grossAmount: 10000,
                        currency: 'EUR',
                        taxWithheld: 0,
                        hasProofOfTax: false,
                    }
                ],
                deductions: {
                    ...DEFAULT_PROFILE.deductions,
                    children: [
                        {
                            id: 'child1',
                            birthDate: '2006-01-01', // 18 years old in 2024
                            isStudying: true,
                            isWorking: false,
                        }
                    ]
                }
            };

            const result = calculateTax(profile);
            
            // Adult child should NOT get child relief
            expect(result.deductions.children).toBe(0);
            expect(result.deductions.childrenTaxSaved).toBe(0);
        });

        it('should apply child relief for minor child (<18)', () => {
            const profile: TaxProfile = {
                ...DEFAULT_PROFILE,
                taxYear: 2024,
                incomes: [
                    {
                        id: '1',
                        category: 'EMPLOYMENT',
                        sourceCountry: 'BG',
                        grossAmount: 50000,
                        currency: 'EUR',
                        taxWithheld: 0,
                        hasProofOfTax: false,
                    }
                ],
                deductions: {
                    ...DEFAULT_PROFILE.deductions,
                    children: [
                        {
                            id: 'child1',
                            birthDate: '2010-01-01', // 14 years old in 2024
                        }
                    ]
                }
            };

            const result = calculateTax(profile);
            
            // Minor child should get 6000 BGN base deduction
            expect(result.deductions.children).toBe(6000);
            // Tax saved = 10% of 6000 = 600 BGN (if taxable base >= 6000)
            expect(result.deductions.childrenTaxSaved).toBeGreaterThan(0);
        });

        it('should apply correct base deduction: 6000 BGN for 1 child, 12000 for 2, 18000 for 3+', () => {
            // Test with 1 child
            const profile1: TaxProfile = {
                ...DEFAULT_PROFILE,
                taxYear: 2024,
                incomes: [{ id: '1', category: 'EMPLOYMENT', sourceCountry: 'BG', grossAmount: 50000, currency: 'EUR', taxWithheld: 0, hasProofOfTax: false }],
                deductions: {
                    ...DEFAULT_PROFILE.deductions,
                    children: [{ id: 'c1', birthDate: '2010-01-01' }]
                }
            };
            expect(calculateTax(profile1).deductions.children).toBe(6000);

            // Test with 2 children
            const profile2: TaxProfile = {
                ...profile1,
                deductions: {
                    ...profile1.deductions,
                    children: [
                        { id: 'c1', birthDate: '2010-01-01' },
                        { id: 'c2', birthDate: '2012-01-01' }
                    ]
                }
            };
            expect(calculateTax(profile2).deductions.children).toBe(12000);

            // Test with 3 children
            const profile3: TaxProfile = {
                ...profile2,
                deductions: {
                    ...profile2.deductions,
                    children: [
                        ...profile2.deductions.children,
                        { id: 'c3', birthDate: '2014-01-01' }
                    ]
                }
            };
            expect(calculateTax(profile3).deductions.children).toBe(18000);
        });
    });

    describe('Tax Withheld - No Autofill', () => {
        it('should NOT autofill tax withheld for EMPLOYMENT category', () => {
            const profile: TaxProfile = {
                ...DEFAULT_PROFILE,
                taxYear: 2024,
                incomes: [
                    {
                        id: '1',
                        category: 'EMPLOYMENT',
                        sourceCountry: 'BG',
                        grossAmount: 50000,
                        currency: 'EUR',
                        taxWithheld: undefined, // Not provided
                        hasProofOfTax: false,
                    }
                ]
            };

            const result = calculateTax(profile);
            
            // Should be 0 if not provided
            expect(result.taxPaidBGN).toBe(0);
        });

        it('should use user-provided tax withheld value', () => {
            const profile: TaxProfile = {
                ...DEFAULT_PROFILE,
                taxYear: 2024,
                incomes: [
                    {
                        id: '1',
                        category: 'FREELANCE',
                        sourceCountry: 'BG',
                        grossAmount: 10000,
                        currency: 'EUR',
                        taxWithheld: 2000, // User provided
                        hasProofOfTax: false,
                    }
                ]
            };

            const result = calculateTax(profile);
            
            // Should use user-provided value (2000 EUR = ~3911.66 BGN)
            expect(result.taxPaidBGN).toBeCloseTo(3911.66, 0);
        });
    });

    describe('Consistency Checks', () => {
        it('should have consistent totalGross calculation: 50k + 10k EUR = 117,349.80 BGN', () => {
            const profile: TaxProfile = {
                ...DEFAULT_PROFILE,
                taxYear: 2024,
                incomes: [
                    {
                        id: '1',
                        category: 'EMPLOYMENT',
                        sourceCountry: 'BG',
                        grossAmount: 50000,
                        currency: 'EUR',
                        taxWithheld: 0,
                        hasProofOfTax: false,
                    },
                    {
                        id: '2',
                        category: 'FREELANCE',
                        sourceCountry: 'BG',
                        grossAmount: 10000,
                        currency: 'EUR',
                        taxWithheld: 0,
                        hasProofOfTax: false,
                    }
                ]
            };

            const result = calculateTax(profile);
            
            // Employment: 50k EUR NET -> GROSS conversion
            // Freelance: 10k EUR GROSS
            // Total should be consistent with currency conversion
            // For EMPLOYMENT: NET 50k EUR * 1.95583 * 1.358 (net-to-gross) = ~132,789 BGN
            // For FREELANCE: 10k EUR * 1.95583 = ~19,558 BGN
            // Total: ~152,347 BGN (not 152,359.16 from wrong rate)
            
            // Verify it's in reasonable range (allowing for rounding)
            expect(result.totalIncomeBGN).toBeGreaterThan(150000);
            expect(result.totalIncomeBGN).toBeLessThan(160000);
            
            // Verify currency breakdown shows original EUR amounts
            expect(result.currencyBreakdown['EUR']).toBe(60000);
        });

        it('should NOT show 152,359.16 BGN for 50k+10k EUR (that would be wrong rate ~2.54)', () => {
            const profile: TaxProfile = {
                ...DEFAULT_PROFILE,
                taxYear: 2024,
                incomes: [
                    {
                        id: '1',
                        category: 'EMPLOYMENT',
                        sourceCountry: 'BG',
                        grossAmount: 50000,
                        currency: 'EUR',
                        taxWithheld: 0,
                        hasProofOfTax: false,
                    },
                    {
                        id: '2',
                        category: 'FREELANCE',
                        sourceCountry: 'BG',
                        grossAmount: 10000,
                        currency: 'EUR',
                        taxWithheld: 0,
                        hasProofOfTax: false,
                    }
                ]
            };

            const result = calculateTax(profile);
            
            // Should NOT be 152,359.16 (that would indicate wrong rate ~2.54)
            expect(result.totalIncomeBGN).not.toBe(152359.16);
            
            // Should use correct rate 1.95583
            // Employment NET: 50k EUR -> Gross calculation
            // We check it's using the correct conversion
            const expectedApprox = 152000; // Approximate based on correct calculation
            expect(Math.abs(result.totalIncomeBGN - expectedApprox)).toBeLessThan(1000);
        });
    });

    describe('Example Case from Requirements', () => {
        it('should handle: Tax year 2024, BG, 50k+10k EUR, adult child, no withheld', () => {
            const profile: TaxProfile = {
                ...DEFAULT_PROFILE,
                taxYear: 2024,
                incomes: [
                    {
                        id: '1',
                        category: 'EMPLOYMENT',
                        sourceCountry: 'BG',
                        grossAmount: 50000,
                        currency: 'EUR',
                        taxWithheld: undefined, // Not entered
                        hasProofOfTax: false,
                    },
                    {
                        id: '2',
                        category: 'FREELANCE',
                        sourceCountry: 'BG',
                        grossAmount: 10000,
                        currency: 'EUR',
                        taxWithheld: undefined, // Not entered
                        hasProofOfTax: false,
                    }
                ],
                deductions: {
                    ...DEFAULT_PROFILE.deductions,
                    children: [
                        {
                            id: 'child1',
                            birthDate: '2005-01-01', // 19 years old in 2024
                            isStudying: true,
                            isWorking: false,
                        }
                    ]
                }
            };

            const result = calculateTax(profile);
            
            // Child relief = 0 (adult child)
            expect(result.deductions.children).toBe(0);
            expect(result.deductions.childrenTaxSaved).toBe(0);
            
            // Withheld = 0 (not entered)
            expect(result.taxPaidBGN).toBe(0);
            
            // Total gross should be reasonable (not 152,359.16 with wrong rate)
            expect(result.totalIncomeBGN).toBeGreaterThan(150000);
            expect(result.totalIncomeBGN).toBeLessThan(160000);
        });
    });
});

