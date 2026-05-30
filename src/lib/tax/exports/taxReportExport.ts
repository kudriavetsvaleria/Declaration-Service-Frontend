import { ObligationResult, ResidenceResult, TaxProfile } from '../types';
import { TaxCalculationResult } from '../calculations';

// ─── Country meta ─────────────────────────────────────────────────────────────

interface CountryMeta {
    name: string;
    nameLocal: string;
    taxAuthority: string;
    formName: string;
    formCode: string;
    portalName: string;
    portalUrl: string;
    deadline: string;
    instructions: string[];
}

const COUNTRY_META: Record<string, CountryMeta> = {
    BG: {
        name: 'Болгарія',
        nameLocal: 'България',
        taxAuthority: 'Национална агенция за приходите (НАП)',
        formName: 'Декларація по чл. 50 ЗДДФЛ',
        formCode: 'НАП-ФЛ-2024',
        portalName: 'НАП - inetdec.nra.bg',
        portalUrl: 'https://inetdec.nra.bg/',
        deadline: '30 квітня наступного року',
        instructions: [
            'Увійдіть на портал НАП через ПІН або електронний підпис.',
            'Оберіть "Подати Декларацію по чл. 50 ЗДДФЛ".',
            'Перенесіть суми доходу з таблиці нижче до відповідних додатків (Annexe 1–8).',
            'Вкажіть утриманий податок та заявлені вирахування.',
            'Перевірте розраховану суму і підпишіть декларацію електронно.',
        ],
    },
    PL: {
        name: 'Польща',
        nameLocal: 'Polska',
        taxAuthority: 'Krajowa Administracja Skarbowa (KAS)',
        formName: 'PIT-37 / PIT-36 / PIT-38',
        formCode: 'KAS-PIT-2024',
        portalName: 'e-Urząd Skarbowy - podatki.gov.pl',
        portalUrl: 'https://e-urzadskarbowy.gov.pl/',
        deadline: '30 квітня наступного року',
        instructions: [
            'Увійдіть на портал e-Urząd Skarbowy через профіль довіреної особи або PESEL.',
            'Дохід від роботи → форма PIT-37; від бізнесу / фрілансу → PIT-36; від інвестицій → PIT-38.',
            'Портал автоматично завантажує дані від роботодавців - перевірте їх.',
            'Додайте іноземні доходи вручну у відповідному додатку PIT/ZG.',
            'Вкажіть вирахування (діти, пенсія IKZE/IKE, пожертви тощо).',
            'Підпишіть декларацію та надішліть онлайн.',
        ],
    },
    UA: {
        name: 'Україна',
        nameLocal: 'Україна',
        taxAuthority: 'Державна податкова служба України (ДПС)',
        formName: 'Декларація про майновий стан і доходи',
        formCode: 'ДПС-F0100115',
        portalName: 'Кабінет платника - cabinet.tax.gov.ua',
        portalUrl: 'https://cabinet.tax.gov.ua/',
        deadline: '1 травня наступного року (або через Дію)',
        instructions: [
            'Увійдіть до "Кабінет платника" або застосунку Дія з BankID / КЕП.',
            'Оберіть "Декларація про майновий стан і доходи" за відповідний рік.',
            'Заповніть розділ про доходи: зарплата, дивіденди, продаж майна тощо.',
            'Для ФОП: вкажіть групу, єдиний податок та ЄСВ.',
            'Додайте відомості про закордонні доходи та сплачені там податки.',
            'Вкажіть вирахування (інвалідність, освіта, пожертви).',
            'Підпишіть і надішліть декларацію.',
        ],
    },
    DE: {
        name: 'Німеччина',
        nameLocal: 'Deutschland',
        taxAuthority: 'Bundeszentralamt für Steuern (BZSt)',
        formName: 'Einkommensteuererklärung',
        formCode: 'ESt 1 A – 2024',
        portalName: 'ELSTER - elster.de',
        portalUrl: 'https://www.elster.de/',
        deadline: '31 липня наступного року (з консультантом - до 28 лютого через рік)',
        instructions: [
            'Зареєструйтесь або увійдіть до ELSTER (потрібна попередня реєстрація поштою).',
            'Оберіть "Einkommensteuererklärung" за відповідний рік.',
            'Anlage N - дохід від найму (Einkünfte aus nichtselbständiger Arbeit).',
            'Anlage KAP - доходи від капіталу (дивіденди, відсотки).',
            'Anlage AUS - закордонні доходи та надбавки.',
            'Перевірте автоматично заповнені дані від роботодавця (Lohnsteuerbescheinigung).',
            'Вкажіть вирахування: профвитрати, інвалідність, пожертви.',
            'Підпишіть та надішліть декларацію.',
        ],
    },
    FR: {
        name: 'Франція',
        nameLocal: 'France',
        taxAuthority: 'Direction générale des Finances publiques (DGFiP)',
        formName: 'Déclaration de revenus',
        formCode: 'Formulaire 2042 – 2024',
        portalName: 'impots.gouv.fr',
        portalUrl: 'https://www.impots.gouv.fr/',
        deadline: 'Травень–червень (конкретна дата залежить від департаменту)',
        instructions: [
            'Увійдіть на портал impots.gouv.fr з France Connect або особистим паролем.',
            'Оберіть "Déclarer mes revenus" - дані найманих працівників вже попередньо заповнені.',
            'Перевірте суми в рубриках 1AJ/1BJ (зарплата) та 2DC (дивіденди).',
            'Додайте закордонні доходи у додаток 2047.',
            'Перевірте кількість "parts fiscales" (сімейний коефіцієнт).',
            'Вкажіть вирахування: інвалідність, пенсійні внески, пожертви.',
            'Підтвердьте і надішліть декларацію.',
        ],
    },
    ES: {
        name: 'Іспанія',
        nameLocal: 'España',
        taxAuthority: 'Agencia Estatal de Administración Tributaria (AEAT)',
        formName: 'Declaración del IRPF',
        formCode: 'Modelo 100 – 2024',
        portalName: 'Agencia Tributaria - sede.agenciatributaria.gob.es',
        portalUrl: 'https://sede.agenciatributaria.gob.es/',
        deadline: '30 червня наступного року',
        instructions: [
            'Увійдіть на Renta Web через Cl@ve PIN, DNI-e або сертифікат.',
            'AEAT підготує "borrador" (чернетку) - перевірте всі дані.',
            'Вкажіть автономну спільноту (comunidad autónoma) для коректного tramo autonómico.',
            'Перевірте доходи від нерухомості, дивідендів та продажу активів.',
            'Заявіть вирахування: іпотека, діти, інвалідність, пожертви.',
            'Підтвердьте та подайте декларацію.',
        ],
    },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function esc(value: string | number): string {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function fmt(amount: number, currency: string): string {
    const formatted = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${formatted} ${currency}`;
}

function genRef(countryCode: string, taxYear: number): string {
    const ts = Date.now().toString(36).toUpperCase().slice(-6);
    return `DS-${countryCode}-${taxYear}-${ts}`;
}

const INCOME_LABELS: Record<string, string> = {
    EMPLOYMENT: 'Зайнятість', RENT: 'Оренда нерухомості', DIVIDEND: 'Дивіденди',
    INTEREST: 'Відсотки', BUSINESS: 'Підприємницька діяльність', FREELANCE: 'Фріланс',
    PENSION: 'Пенсія', PROPERTY_SALE: 'Продаж нерухомості', ROYALTY: 'Роялті', OTHER: 'Інше',
};

const DEDUCTION_LABELS: Record<string, string> = {
    children: 'Вирахування на дітей',
    disability: 'Вирахування за інвалідністю',
    mortgage: 'Вирахування іпотечних відсотків',
    education: 'Витрати на освіту',
    voluntary: 'Добровільні страхові внески',
    donations: 'Пожертви на благодійність',
    renovation: 'Витрати на ремонт житла',
};

const SECTION_LABELS: Record<string, string> = {
    income: 'Дохід', deduction: 'Вирахування', tax: 'Податок',
    social: 'Соц. внески', credit: 'Залік податку', fop: 'ФОП',
    payment: 'Утриманий податок', summary: 'Підсумок',
};

// ─── HTML builder ─────────────────────────────────────────────────────────────

export function buildTaxReportHtml(
    profile: TaxProfile,
    calc: TaxCalculationResult,
    residence: ResidenceResult,
    obligations: ObligationResult,
    currency: string
): string {
    const countryCode = profile.residencePeriods[0]?.country ?? 'BG';
    const meta = COUNTRY_META[countryCode] ?? COUNTRY_META['BG'];
    const today = new Date().toLocaleDateString('uk-UA', { day: '2-digit', month: 'long', year: 'numeric' });
    const refNumber = genRef(countryCode, profile.taxYear);

    const displayMultiplier = countryCode === 'BG' && profile.taxYear >= 2026 ? 1 / 1.95583 : 1;
    const da = (v: number) => v * displayMultiplier;

    const finalTaxDue = Math.max(0, calc.finalTaxDue ?? calc.remainingTaxBGN ?? 0);
    const overpayment = Math.max(0, calc.overpayment ?? 0);
    const hasOverpay = overpayment > 0.005;
    const isZero = !hasOverpay && finalTaxDue < 0.005;

    const verdictMap: Record<string, string> = {
        MUST_FILE: 'Обов\'язково', LIKELY_MUST_FILE: 'Ймовірно необхідно',
        LIKELY_NO_FILE: 'Не обов\'язково', UNCERTAIN: 'Невизначено',
    };
    const residenceMap: Record<string, string> = {
        RESIDENT: 'Резидент', NON_RESIDENT: 'Нерезидент', UNCERTAIN: 'Невизначено',
    };

    // Income rows
    const incomeRows = profile.incomes.length === 0
        ? '<tr><td colspan="5" class="empty-cell">Дохід не задекларовано</td></tr>'
        : profile.incomes.map((inc, i) => {
            const pm = inc.period === 'MONTH' ? Math.min(12, Math.max(1, inc.monthsActive ?? 12)) : 1;
            const annual = (inc.grossAmount ?? 0) * pm;
            const withheld = inc.taxWithheld ?? 0;
            return `<tr>
              <td class="idx">${i + 1}</td>
              <td>${esc(INCOME_LABELS[inc.category] ?? inc.category)}</td>
              <td class="center">${esc(inc.sourceCountry ?? '-')}</td>
              <td class="right mono">${fmt(annual, inc.currency ?? currency)}</td>
              <td class="right mono">${withheld > 0 ? fmt(withheld, inc.currency ?? currency) : '-'}</td>
            </tr>`;
          }).join('');

    // Deduction rows
    const dedKeys = ['children', 'disability', 'mortgage', 'education', 'voluntary', 'donations', 'renovation'] as const;
    const activeDeds = dedKeys.filter(k => (calc.deductions[k] ?? 0) > 0.005);
    const dedRows = activeDeds.length === 0
        ? '<tr><td colspan="2" class="empty-cell">Вирахування не заявлено</td></tr>'
        : activeDeds.map((k, i) =>
            `<tr><td class="idx">${i + 1}</td><td>${esc(DEDUCTION_LABELS[k])}</td><td class="right mono">${fmt(da(calc.deductions[k]!), currency)}</td></tr>`
          ).join('') +
          `<tr class="subtotal-row"><td></td><td><strong>Всього вирахувань</strong></td><td class="right mono"><strong>${fmt(da(calc.deductions.total), currency)}</strong></td></tr>`;

    // Calculation breakdown rows
    const breakdownRows = (calc.breakdown ?? []).length === 0
        ? '<tr><td colspan="5" class="empty-cell">Розбивка недоступна</td></tr>'
        : (calc.breakdown ?? []).map((item, i) => {
            const sectionLabel = SECTION_LABELS[item.section] ?? esc(item.section);
            const rateStr = typeof item.rate === 'number' ? `${(item.rate * 100).toFixed(2)}%` : '-';
            const baseStr = typeof item.base === 'number' ? fmt(item.base, item.currency ?? currency) : '-';
            const noteStr = item.note ? `<br/><span class="note-text">${esc(item.note)}</span>` : '';
            return `<tr>
              <td class="idx">${i + 1}</td>
              <td><span class="tag">${esc(sectionLabel)}</span></td>
              <td>${esc(item.label)}${noteStr}</td>
              <td class="right mono">${rateStr}</td>
              <td class="right mono">${baseStr}</td>
              <td class="right mono fw-bold">${fmt(item.amount, item.currency ?? currency)}</td>
            </tr>`;
          }).join('');

    // Next steps
    const stepsHtml = meta.instructions.map((step, i) =>
        `<li><span class="step-badge">${i + 1}</span><span>${esc(step)}</span></li>`
    ).join('');

    return `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Попередній податковий розрахунок - ${esc(meta.name)} ${profile.taxYear}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,Helvetica,sans-serif;font-size:12.5px;color:#222;background:#fff;line-height:1.5}
.page{max-width:800px;margin:0 auto;padding:40px 48px}

/* Header */
.hd{border-bottom:2px solid #222;padding-bottom:10px;margin-bottom:18px}
.hd-top{display:flex;justify-content:space-between;align-items:flex-end}
.hd-org{font-size:11px;color:#555;margin-bottom:3px}
.hd-title{font-size:16px;font-weight:700;color:#222}
.hd-ref{font-size:10.5px;color:#666;text-align:right;line-height:1.7}

/* Meta grid */
.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:0;border:1px solid #ccc;margin-bottom:18px}
.meta-cell{padding:6px 10px;border-right:1px solid #ccc}
.meta-cell:nth-child(3),.meta-cell:nth-child(6){border-right:none}
.meta-cell:nth-child(4),.meta-cell:nth-child(5),.meta-cell:nth-child(6){border-top:1px solid #ccc}
.m-label{font-size:10px;color:#777;margin-bottom:1px;text-transform:uppercase;letter-spacing:.03em}
.m-value{font-size:12px;font-weight:600}

/* Result box */
.result{border:1px solid #ccc;padding:14px 16px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;gap:24px}
.res-main .res-label{font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#666;margin-bottom:4px}
.res-main .res-amount{font-size:22px;font-weight:700;font-family:'Courier New',monospace;letter-spacing:-.5px}
.res-main .res-note{font-size:11px;color:#555;margin-top:4px}
.res-table{flex:1;max-width:420px}
.res-table table{width:100%;border-collapse:collapse;font-size:11.5px}
.res-table td{padding:3px 6px;border-bottom:1px solid #eee}
.res-table tr:last-child td{border-bottom:none;font-weight:700}
.res-table .rv{text-align:right;font-family:'Courier New',monospace;font-size:11px}

/* Section heading */
.sec-h{margin:0 0 8px;padding:5px 0;border-bottom:1px solid #999;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#333;display:flex;gap:8px;align-items:baseline}
.sec-h .n{color:#888;font-weight:400}
.sec-wrap{margin-bottom:22px}

/* Tables */
table{width:100%;border-collapse:collapse;font-size:11.5px}
th{background:#f0f0f0;font-weight:600;padding:6px 8px;text-align:left;border:1px solid #ccc;font-size:11px}
td{padding:5px 8px;border-bottom:1px solid #e8e8e8;vertical-align:top}
tbody tr:last-child td{border-bottom:1px solid #ccc}
.right{text-align:right}
.center{text-align:center}
.mono{font-family:'Courier New',monospace;font-size:11px}
.idx{color:#bbb;text-align:center;width:24px}
.empty{color:#aaa;font-style:italic;text-align:center;padding:10px}
.subtotal td{background:#f7f7f7;font-weight:600;border-top:1px solid #ccc}
.cat{font-size:10px;background:#eee;color:#555;padding:1px 5px;border-radius:2px;font-weight:600;text-transform:uppercase;white-space:nowrap}
.note{font-size:10.5px;color:#888;font-style:italic}

/* Summary */
.sum-table{width:100%;border-collapse:collapse;border:1px solid #ccc;font-size:12px}
.sum-table td{padding:6px 10px;border-bottom:1px solid #e8e8e8}
.sum-table tr:last-child td{border-bottom:none;font-weight:700;background:#f0f0f0}
.sum-table .rv{text-align:right;font-family:'Courier New',monospace;font-size:11.5px}

/* Steps */
.portal-line{font-size:11.5px;margin-bottom:10px}
.portal-line a{color:#222;text-decoration:underline}
ol.steps{margin:0;padding-left:20px}
ol.steps li{font-size:11.5px;padding:3px 0;border-bottom:1px solid #eee;color:#333}
ol.steps li:last-child{border-bottom:none}

/* Disclaimer */
.disc{margin-top:22px;padding:10px 12px;border:1px solid #ccc;background:#fafafa;font-size:10.5px;color:#555;line-height:1.6}

/* Footer */
.foot{margin-top:20px;padding-top:8px;border-top:1px solid #ccc;display:flex;justify-content:space-between;font-size:10px;color:#999}

@media print{
  body{font-size:11px}
  .page{padding:20px 24px;max-width:100%}
  a{color:#222!important}
}
@media(max-width:600px){
  .page{padding:20px 14px}
  .hd-top{flex-direction:column;gap:8px}
  .hd-ref{text-align:left}
  .meta{grid-template-columns:repeat(2,1fr)}
  .meta-cell:nth-child(3){border-right:1px solid #ccc}
  .meta-cell:nth-child(2),.meta-cell:nth-child(4),.meta-cell:nth-child(6){border-right:none}
  .meta-cell:nth-child(3){border-top:1px solid #ccc}
  .result{flex-direction:column;gap:12px}
  .res-table{max-width:100%;width:100%}
  .res-main .res-amount{font-size:18px}
  table{font-size:10px}
  th,td{padding:4px 5px}
  .mono{font-size:9.5px}
  .sum-table{font-size:11px}
  .sum-table td{padding:5px 7px}
}
</style>
</head>
<body>
<div class="page">

<div class="hd">
  <div class="hd-top">
    <div>
      <div class="hd-org">${esc(meta.taxAuthority)}</div>
      <div class="hd-title">Попередній розрахунок податкових зобов'язань</div>
    </div>
    <div class="hd-ref">
      Реф. № ${esc(refNumber)}<br/>
      Форма: ${esc(meta.formCode)}<br/>
      Дата: ${esc(today)}
    </div>
  </div>
</div>

<div class="meta">
  <div class="meta-cell"><div class="m-label">Країна</div><div class="m-value">${esc(meta.name)}</div></div>
  <div class="meta-cell"><div class="m-label">Податковий рік</div><div class="m-value">${profile.taxYear}</div></div>
  <div class="meta-cell"><div class="m-label">Валюта</div><div class="m-value">${esc(currency)}</div></div>
  <div class="meta-cell"><div class="m-label">Статус резидента</div><div class="m-value">${esc(residenceMap[residence.status] ?? residence.status)}</div></div>
  <div class="meta-cell"><div class="m-label">Обов'язок подачі</div><div class="m-value">${esc(verdictMap[obligations.verdict] ?? obligations.verdict)}</div></div>
  <div class="meta-cell"><div class="m-label">Строк подання</div><div class="m-value">${esc(meta.deadline)}</div></div>
</div>

<div class="result">
  <div class="res-main">
    <div class="res-label">Орієнтовний податок до сплати</div>
    <div class="res-amount">${esc(hasOverpay ? `+${fmt(da(overpayment), currency)}` : fmt(da(finalTaxDue), currency))}</div>
    <div class="res-note">${hasOverpay ? 'Переплата - можливе повернення коштів' : isZero ? 'Додатковий податок відсутній' : 'Належить до сплати до бюджету'}</div>
  </div>
  <div class="res-table">
    <table>
      <tr><td>Загальний дохід</td><td class="rv">${fmt(da(calc.totalIncomeBGN), currency)}</td></tr>
      <tr><td>Оподатковуваний дохід</td><td class="rv">${fmt(da(calc.totalTaxableIncomeBGN), currency)}</td></tr>
      <tr><td>Нарахований податок</td><td class="rv">${fmt(da(calc.estimatedTaxBGN), currency)}</td></tr>
      <tr><td>Утримано / сплачено</td><td class="rv">&minus;${fmt(da(calc.taxPaidBGN), currency)}</td></tr>
      ${calc.earlyFilingDiscount > 0 ? `<tr><td>Знижка за ранню подачу</td><td class="rv">&minus;${fmt(da(calc.earlyFilingDiscount), currency)}</td></tr>` : ''}
      <tr><td>${hasOverpay ? 'Переплата' : 'До сплати'}</td><td class="rv">${hasOverpay ? '+' : ''}${fmt(da(hasOverpay ? overpayment : finalTaxDue), currency)}</td></tr>
    </table>
  </div>
</div>

<div class="sec-wrap">
  <div class="sec-h"><span class="n">1.</span> Джерела доходу</div>
  <table>
    <thead><tr><th class="idx">#</th><th>Категорія</th><th class="center" style="width:80px">Країна</th><th class="right" style="width:150px">Річна сума</th><th class="right" style="width:130px">Утримано</th></tr></thead>
    <tbody>${incomeRows}</tbody>
  </table>
</div>

<div class="sec-wrap">
  <div class="sec-h"><span class="n">2.</span> Вирахування та пільги</div>
  <table>
    <thead><tr><th class="idx">#</th><th>Вид вирахування</th><th class="right" style="width:150px">Сума, ${esc(currency)}</th></tr></thead>
    <tbody>${dedRows}</tbody>
  </table>
</div>

<div class="sec-wrap">
  <div class="sec-h"><span class="n">3.</span> Покрокова розбивка розрахунку</div>
  <table>
    <thead><tr><th class="idx">#</th><th style="width:80px">Розділ</th><th>Показник</th><th class="right" style="width:60px">Ставка</th><th class="right" style="width:130px">База</th><th class="right" style="width:130px">Сума</th></tr></thead>
    <tbody>${breakdownRows}</tbody>
  </table>
</div>

<div class="sec-wrap">
  <div class="sec-h"><span class="n">4.</span> Зведений підсумок</div>
  <table class="sum-table">
    <tr><td>Загальний брутто-дохід</td><td class="rv">${fmt(da(calc.totalIncomeBGN), currency)}</td></tr>
    <tr><td>Всього вирахувань</td><td class="rv">&minus;${fmt(da(calc.deductions.total), currency)}</td></tr>
    <tr><td>Оподатковуваний дохід</td><td class="rv">${fmt(da(calc.totalTaxableIncomeBGN), currency)}</td></tr>
    <tr><td>Нарахований податок</td><td class="rv">${fmt(da(calc.estimatedTaxBGN), currency)}</td></tr>
    ${calc.dividendTax > 0 ? `<tr><td>&nbsp;&nbsp;у т.ч. з дивідендів</td><td class="rv">${fmt(da(calc.dividendTax), currency)}</td></tr>` : ''}
    ${(calc.interestTax ?? 0) > 0 ? `<tr><td>&nbsp;&nbsp;у т.ч. з відсотків</td><td class="rv">${fmt(da(calc.interestTax!), currency)}</td></tr>` : ''}
    ${(calc.propertySaleTax ?? 0) > 0 ? `<tr><td>&nbsp;&nbsp;у т.ч. з продажу майна</td><td class="rv">${fmt(da(calc.propertySaleTax!), currency)}</td></tr>` : ''}
    <tr><td>Утримано / сплачено раніше</td><td class="rv">&minus;${fmt(da(calc.taxPaidBGN), currency)}</td></tr>
    ${calc.earlyFilingDiscount > 0 ? `<tr><td>Знижка за дострокову подачу</td><td class="rv">&minus;${fmt(da(calc.earlyFilingDiscount), currency)}</td></tr>` : ''}
    <tr><td><strong>${hasOverpay ? 'Переплата (до повернення)' : 'Сума до сплати до бюджету'}</strong></td><td class="rv"><strong>${hasOverpay ? `+${fmt(da(overpayment), currency)}` : fmt(da(finalTaxDue), currency)}</strong></td></tr>
  </table>
</div>

<div class="sec-wrap">
  <div class="sec-h"><span class="n">5.</span> Подання офіційної декларації</div>
  <div class="portal-line">Портал: <a href="${esc(meta.portalUrl)}" target="_blank">${esc(meta.portalName)}</a></div>
  <ol class="steps">${meta.instructions.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
</div>

<div class="disc">
  <strong>Застереження.</strong> Цей документ є попереднім автоматизованим розрахунком і не є офіційною декларацією.
  Кінцеві суми можуть відрізнятися залежно від індивідуальних обставин. Для офіційного подання використовуйте портал органу доходів.
  У складних випадках рекомендується звернення до ліцензованого податкового консультанта.
</div>

<div class="foot">
  <span>DeclarationService &mdash; попередній розрахунок, не є офіційним документом</span>
  <span>${esc(refNumber)} &nbsp;|&nbsp; ${esc(today)}</span>
</div>

</div>
</body>
</html>`;
}

// ─── Download ─────────────────────────────────────────────────────────────────

export function downloadTaxReport(
    profile: TaxProfile,
    calc: TaxCalculationResult,
    residence: ResidenceResult,
    obligations: ObligationResult,
    currency: string
): void {
    const html = buildTaxReportHtml(profile, calc, residence, obligations, currency);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const countryCode = (profile.residencePeriods[0]?.country ?? 'xx').toLowerCase();
    const fileName = `tax-report-${countryCode}-${profile.taxYear}.html`;

    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

export function printTaxReportAsPdf(
    profile: TaxProfile,
    calc: TaxCalculationResult,
    residence: ResidenceResult,
    obligations: ObligationResult,
    currency: string
): void {
    const html = buildTaxReportHtml(profile, calc, residence, obligations, currency);
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.addEventListener('load', () => {
        win.focus();
        win.print();
    });
}
