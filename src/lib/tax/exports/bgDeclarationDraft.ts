import { ObligationResult, ResidenceResult, TaxProfile } from '../types';
import { TaxCalculationResult } from '../calculations';

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatMoney(amount: number, currency: string): string {
    return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function displayAmount(profile: TaxProfile, amount: number, currency: string): number {
    if (profile.residencePeriods[0]?.country === 'BG' && profile.taxYear >= 2026 && currency === 'EUR') {
        return amount / 1.95583;
    }

    return amount;
}

function incomeRows(profile: TaxProfile): string {
    if (profile.incomes.length === 0) {
        return '<tr><td colspan="5" style="padding:8px;border:1px solid #ddd;">No declared income sources.</td></tr>';
    }

    return profile.incomes
        .map((income, index) => {
            return `<tr>
<td style="padding:8px;border:1px solid #ddd;">${index + 1}</td>
<td style="padding:8px;border:1px solid #ddd;">${escapeHtml(income.category)}</td>
<td style="padding:8px;border:1px solid #ddd;">${escapeHtml((income.sourceCountry || '').toUpperCase())}</td>
<td style="padding:8px;border:1px solid #ddd;text-align:right;">${formatMoney(displayAmount(profile, income.grossAmount || 0, income.currency || 'EUR'), income.currency || 'EUR')}</td>
<td style="padding:8px;border:1px solid #ddd;text-align:right;">${formatMoney(displayAmount(profile, income.taxWithheld || 0, income.currency || 'EUR'), income.currency || 'EUR')}</td>
</tr>`;
        })
        .join('');
}

function deductionRows(profile: TaxProfile, calc: TaxCalculationResult, currency: string): string {
    const rows: Array<{ label: string; value: number }> = [
        { label: 'Children', value: calc.deductions.children },
        { label: 'Disability', value: calc.deductions.disability },
        { label: 'Mortgage', value: calc.deductions.mortgage },
        { label: 'Education', value: calc.deductions.education },
        { label: 'Voluntary contributions', value: calc.deductions.voluntary },
        { label: 'Donations', value: calc.deductions.donations },
        { label: 'Renovation', value: calc.deductions.renovation }
    ].filter((row) => row.value > 0);

    if (rows.length === 0) {
        return '<tr><td colspan="2" style="padding:8px;border:1px solid #ddd;">No deductions declared.</td></tr>';
    }

    return rows
        .map((row) => `<tr><td style="padding:8px;border:1px solid #ddd;">${escapeHtml(row.label)}</td><td style="padding:8px;border:1px solid #ddd;text-align:right;">${formatMoney(displayAmount(profile, row.value, currency), currency)}</td></tr>`)
        .join('');
}

export function buildBulgariaDeclarationDraftHtml(
    profile: TaxProfile,
    calc: TaxCalculationResult,
    residence: ResidenceResult,
    obligations: ObligationResult,
    currency: string
): string {
    const period = profile.residencePeriods[0];
    const today = new Date().toISOString().slice(0, 10);

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Bulgaria Tax Declaration Draft ${profile.taxYear}</title>
<style>
body { font-family: Arial, sans-serif; margin: 24px; color: #111; }
h1, h2 { margin: 0 0 8px; }
small { color: #444; }
.section { margin-top: 20px; }
table { border-collapse: collapse; width: 100%; margin-top: 8px; }
th { background: #f3f4f6; text-align: left; padding: 8px; border: 1px solid #ddd; }
.note { background: #fff7ed; border: 1px solid #fdba74; padding: 12px; margin-top: 16px; }
</style>
</head>
<body>
<h1>Annual Tax Declaration Draft (Bulgaria)</h1>
<small>Prepared on ${escapeHtml(today)}. Tax year: ${profile.taxYear}. Country code: BG.</small>

<div class="note">
<strong>Important:</strong> This is an auto-generated draft for review and download. It is not an official NRA electronic filing document by itself.
Use NRA portal/e-services for final official submission under Art. 50 ZDDFl.
</div>

<div class="section">
<h2>1. Residence and filing status</h2>
<table>
<tr><th>Field</th><th>Value</th></tr>
<tr><td>Residence period</td><td>${period ? `${escapeHtml(period.start)} to ${escapeHtml(period.end)}` : 'Not specified'}</td></tr>
<tr><td>Residence status</td><td>${escapeHtml(residence.status)}</td></tr>
<tr><td>Residence confidence</td><td>${escapeHtml(residence.confidence)}</td></tr>
<tr><td>Filing verdict</td><td>${escapeHtml(obligations.verdict)}</td></tr>
</table>
</div>

<div class="section">
<h2>2. Income sources</h2>
<table>
<tr>
<th>#</th>
<th>Category</th>
<th>Source country</th>
<th>Gross amount</th>
<th>Tax withheld</th>
</tr>
${incomeRows(profile)}
</table>
</div>

<div class="section">
<h2>3. Deductions</h2>
<table>
<tr><th>Type</th><th>Amount</th></tr>
${deductionRows(profile, calc, currency)}
<tr><td style="padding:8px;border:1px solid #ddd;"><strong>Total deductions</strong></td><td style="padding:8px;border:1px solid #ddd;text-align:right;"><strong>${formatMoney(calc.deductions.total, currency)}</strong></td></tr>
</table>
</div>

<div class="section">
<h2>4. Tax calculation summary</h2>
<table>
<tr><th>Metric</th><th>Value</th></tr>
<tr><td>Total gross income</td><td>${formatMoney(displayAmount(profile, calc.totalIncomeBGN, currency), currency)}</td></tr>
<tr><td>Taxable income</td><td>${formatMoney(displayAmount(profile, calc.totalTaxableIncomeBGN, currency), currency)}</td></tr>
<tr><td>Estimated tax</td><td>${formatMoney(displayAmount(profile, calc.estimatedTaxBGN, currency), currency)}</td></tr>
<tr><td>Tax already paid</td><td>${formatMoney(displayAmount(profile, calc.taxPaidBGN, currency), currency)}</td></tr>
<tr><td>Final tax due</td><td><strong>${formatMoney(displayAmount(profile, calc.finalTaxDue ?? calc.remainingTaxBGN, currency), currency)}</strong></td></tr>
</table>
</div>

<div class="section">
<small>Declaration-Service draft export. Keep this file with your supporting documents.</small>
</div>
</body>
</html>`;
}

export function downloadBulgariaDeclarationDraft(
    profile: TaxProfile,
    calc: TaxCalculationResult,
    residence: ResidenceResult,
    obligations: ObligationResult,
    currency: string
): void {
    const html = buildBulgariaDeclarationDraftHtml(profile, calc, residence, obligations, currency);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const fileName = `bg-tax-declaration-draft-${profile.taxYear}.html`;

    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
