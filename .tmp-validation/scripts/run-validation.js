import { ALL_VALIDATION_CASES } from "../src/lib/tax/test-registry";
import { getCountryTaxSystem } from "../src/lib/tax/core/country-registry";
function evaluate() {
    const rows = ALL_VALIDATION_CASES.map((testCase) => {
        const calc = getCountryTaxSystem(testCase.countryCode).calculateTax(testCase.profile);
        const system = calc.estimatedTaxBGN;
        const manual = testCase.manual.estimatedTax;
        const delta = Number((system - manual).toFixed(2));
        const absDelta = Math.abs(delta);
        const status = absDelta <= testCase.manual.tolerance
            ? "PASS"
            : absDelta <= testCase.manual.tolerance * 2
                ? "WARN"
                : "FAIL";
        return {
            id: testCase.id,
            country: testCase.countryCode,
            year: testCase.taxYear,
            title: testCase.title,
            manual,
            system: Number(system.toFixed(2)),
            delta,
            tolerance: testCase.manual.tolerance,
            status,
        };
    });
    const byCountry = new Map();
    rows.forEach((r) => {
        const arr = byCountry.get(r.country) || [];
        arr.push(r);
        byCountry.set(r.country, arr);
    });
    for (const [country, entries] of byCountry.entries()) {
        const pass = entries.filter((r) => r.status === "PASS").length;
        const warn = entries.filter((r) => r.status === "WARN").length;
        const fail = entries.filter((r) => r.status === "FAIL").length;
        console.log(`\n=== ${country} ===`);
        console.log(`PASS=${pass} WARN=${warn} FAIL=${fail} TOTAL=${entries.length}`);
        entries
            .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
            .forEach((r) => {
            console.log(`[${r.status}] ${r.country} ${r.year} ${r.id} delta=${r.delta} system=${r.system} manual=${r.manual} tol=${r.tolerance} :: ${r.title}`);
        });
    }
    const totalFail = rows.filter((r) => r.status === "FAIL").length;
    process.exitCode = totalFail > 0 ? 1 : 0;
}
evaluate();
