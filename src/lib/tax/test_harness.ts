import { deriveFacts } from './facts';
import { determineResidence } from './residence';
import { determineObligations } from './obligations';
import { TaxProfile, TaxFacts, ResidenceResult, ObligationResult, RiskFlags } from './types';

function runTest(name: string, profilePartial: Partial<TaxProfile>, expected: any) {
    console.log(`\n--- TEST: ${name} ---`);

    const profile: TaxProfile = {
        meta: { version: '3.1.1a' },
        taxYear: 2024,
        residencePeriods: [],
        hasWorkLocationMismatch: false,
        workPeriods: [],
        centerOfVitalInterests: 'UNCERTAIN',
        isSelfInsured: 'NO',
        employers: [],
        incomes: [],
        documents: [],
        triggers: { loans: { givenTotal: 0, receivedTotal: 0, outstandingTotal: 0 }, foreignShares: false, foreignProperty: false },
        submissionIntent: 'INSTRUCTIONS',
        ...profilePartial
    };

    const facts: TaxFacts = deriveFacts(profile);
    const residence: ResidenceResult = determineResidence(profile, facts);
    const obligations: ObligationResult = determineObligations(profile, facts, residence);

    // Validation
    let passed = true;

    // Check Residence
    if (expected.residence) {
        if (residence.status !== expected.residence.status) { console.error(`FAIL Residence: Expected ${expected.residence.status}, got ${residence.status}`); passed = false; }
        if (residence.confidence !== expected.residence.confidence) { console.error(`FAIL ResConf: Expected ${expected.residence.confidence}, got ${residence.confidence}`); passed = false; }
    }

    // Check Obligations
    if (expected.obligations) {
        if (obligations.verdict !== expected.obligations.verdict) { console.error(`FAIL Verdict: Expected ${expected.obligations.verdict}, got ${obligations.verdict}`); passed = false; }
        if (expected.obligations.riskFlags) {
            (Object.keys(expected.obligations.riskFlags) as Array<keyof RiskFlags>).forEach(k => {
                const expectedVal = expected.obligations.riskFlags[k];
                const actualVal = obligations.riskFlags[k];
                if (actualVal !== expectedVal) {
                    console.error(`FAIL Risk[${k}]: Expected ${expectedVal}, got ${actualVal}`); passed = false;
                }
            });
        }
    }

    if (passed) console.log("PASS ✅");
    else console.log("FAIL ❌");
}

// 1. Resident > 183 days
runTest('Resident > 183 days', {
    residencePeriods: [{ country: 'BG', start: '2024-01-01', end: '2024-07-01' }, { country: 'BG', start: '2024-07-02', end: '2024-12-31' }] // > 183
}, { residence: { status: 'RESIDENT', confidence: 'HIGH' } });

// 2. < 183 days + Vital Interests BG
runTest('Resident (Vital Interests)', {
    residencePeriods: [{ country: 'BG', start: '2024-01-01', end: '2024-02-01' }],
    centerOfVitalInterests: 'BG'
}, { residence: { status: 'RESIDENT', confidence: 'MEDIUM' } });

// 3. Uncertain
runTest('Uncertain Residence', {
    residencePeriods: [{ country: 'BG', start: '2024-01-01', end: '2024-02-01' }],
    centerOfVitalInterests: 'UNCERTAIN'
}, { residence: { status: 'UNCERTAIN', confidence: 'LOW' } });

// 4. Resident + Freelance
runTest('Resident + Freelance', {
    residencePeriods: [{ country: 'BG', start: '2024-01-01', end: '2024-12-31' }],
    incomes: [{ category: 'FREELANCE', sourceCountry: 'BG', grossAmount: 1000, taxWithheld: 0, hasProofOfTax: false, id: '1' }]
}, { obligations: { verdict: 'MUST_FILE' } });

// 5. Resident + Foreign Income
runTest('Resident + Foreign Income (Risk)', {
    residencePeriods: [{ country: 'BG', start: '2024-01-01', end: '2024-12-31' }],
    incomes: [{ category: 'EMPLOYMENT', sourceCountry: 'USA', workCountry: 'BG', grossAmount: 50000, taxWithheld: 0, hasProofOfTax: false, id: '1' }]
}, {
    obligations: { verdict: 'LIKELY_MUST_FILE', riskFlags: { sourceRuleNeedsVerification: true } }
});

// 6. Loans > Threshold
runTest('Loans Exceeded', {
    residencePeriods: [{ country: 'BG', start: '2024-01-01', end: '2024-12-31' }],
    triggers: { loans: { givenTotal: 15000, receivedTotal: 0, outstandingTotal: 0 }, foreignShares: false, foreignProperty: false }
}, { obligations: { verdict: 'LIKELY_MUST_FILE', riskFlags: { loanThresholdsExceeded: true } } });

// 7. Foreign shares
runTest('Foreign Assets', {
    residencePeriods: [{ country: 'BG', start: '2024-01-01', end: '2024-12-31' }],
    triggers: { loans: { givenTotal: 0, receivedTotal: 0, outstandingTotal: 0 }, foreignShares: true, foreignProperty: false }
}, { obligations: { verdict: 'LIKELY_MUST_FILE', riskFlags: { foreignAssetDisclosure: true } } });

// 8. Clean Local
runTest('Clean Local Employment', {
    residencePeriods: [{ country: 'BG', start: '2024-01-01', end: '2024-12-31' }],
    employers: [{ id: '1', name: 'BG Corp', country: 'BG', isBgEmployer: true, didEqualization: true }],
    incomes: [{ category: 'EMPLOYMENT', sourceCountry: 'BG', grossAmount: 20000, taxWithheld: 2000, hasProofOfTax: true, id: '1' }]
}, { obligations: { verdict: 'LIKELY_NO_FILE' } });
