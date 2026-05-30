/**
 * DTT (Double Taxation Treaty) analysis for Ukrainian citizens in EU countries.
 *
 * Key OECD Model Convention articles implemented:
 *   Art. 4  - Tax Residence tie-breaker
 *   Art. 15 - Dependent personal services (employment income)
 *   Art. 10/11/12 - Dividends / Interest / Royalties withholding limits
 *   Art. 23 - Elimination of double taxation (credit or exemption method)
 *
 * Practical scenarios covered:
 *   1. Ukrainian resident employed by a local EU employer → taxed in EU
 *   2. Ukrainian resident working remotely for a Ukrainian employer in EU country → may be treaty-exempt
 *   3. Ukrainian with Temporary Protection status
 *   4. Dual-resident tie-breaker analysis
 *   5. Passive income (dividends, interest, royalties) withholding relief
 */

import { TaxProfile } from '../types';
import { getTreaty, UkraineTreaty } from './ukraine-eu-treaties';
import { getCurrentLanguage } from '@/i18n/currentLanguage';

function l(uk: string, en: string): string {
    return getCurrentLanguage() === 'uk' ? uk : en;
}

export type DttScenario =
    | 'RESIDENT_LOCAL_EMPLOYER'       // >183 days or local employer → pay local tax
    | 'REMOTE_WORKER_UA_EMPLOYER'     // <183 days, Ukrainian employer, no PE → may be exempt
    | 'TEMPORARY_PROTECTION'          // Special EU temporary protection status
    | 'PASSIVE_INCOME_ONLY'           // Only dividends/interest/royalties
    | 'DUAL_RESIDENT_TIEBREAKER'      // Both countries claim residency
    | 'UA_RESIDENT_FOREIGN_INCOME'    // Ukrainian resident with EU income
    | 'UNKNOWN';

export type DttTaxOutcome =
    | 'PAY_HOST_COUNTRY_ONLY'         // All tax due in the EU country, Ukraine exempts
    | 'PAY_HOST_COUNTRY_CREDIT_UA'    // Pay in EU, Ukraine credits it against Ukrainian tax
    | 'PAY_UA_ONLY'                   // Only Ukrainian tax (remote work, <183 days, UA employer)
    | 'SPLIT_LIABILITY'               // Both countries have taxing rights
    | 'CONSULT_SPECIALIST'            // Too complex for automated determination
    | 'UNKNOWN';

export interface DttIncomeAnalysis {
    incomeId: string;
    category: string;
    sourceCountry: string;
    /** Whether the treaty limits withholding on this income type */
    withholdingLimitApplies: boolean;
    /** Treaty-limited withholding rate (null if not applicable) */
    treatyWithholdingRate: number | null;
    /** Effective domestic rate (may be lower) */
    domesticWithholdingRate: number | null;
    /** Whether user may be overpaying withholding tax (can claim refund) */
    potentialOverwithholding: boolean;
}

export interface DttResult {
    hostCountry: string;
    treaty: UkraineTreaty | null;
    hasTreaty: boolean;

    /** Primary scenario that applies to this user */
    scenario: DttScenario;

    /** Tax outcome recommendation */
    taxOutcome: DttTaxOutcome;

    /** How Ukraine eliminates double taxation for this user */
    ukraineRelieveMethod: 'CREDIT' | 'EXEMPTION' | 'NONE';

    /** Days in host country (from residencePeriods) */
    daysInHostCountry: number;

    /** Whether Art. 15 183-day exception potentially applies */
    art15ExceptionPossible: boolean;

    /** Per-income analysis for passive income withholding */
    incomeAnalysis: DttIncomeAnalysis[];

    /** Human-readable explanation for each conclusion */
    reasons: string[];

    /** Warnings requiring professional advice */
    warnings: string[];

    /** Whether user should consult a tax professional */
    requiresProfessionalAdvice: boolean;
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function countDaysInCountry(profile: TaxProfile, countryCode: string): number {
    const cc = countryCode.toUpperCase();
    let days = 0;
    for (const period of profile.residencePeriods) {
        if (period.country.toUpperCase() !== cc) continue;
        const start = new Date(period.start);
        const end = new Date(period.end);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) continue;
        const diff = Math.round((end.getTime() - start.getTime()) / 86_400_000);
        days += Math.max(0, diff);
    }
    return days;
}

function hasLocalEmployer(profile: TaxProfile, hostCountry: string): boolean {
    const cc = hostCountry.toUpperCase();
    return profile.employers.some(e => (e.country || '').toUpperCase() === cc);
}

function hasEmploymentIncomeFromCountry(profile: TaxProfile, hostCountry: string): boolean {
    const cc = hostCountry.toUpperCase();
    return profile.incomes.some(
        i => i.category === 'EMPLOYMENT' && (i.sourceCountry || '').toUpperCase() === cc
    );
}

function hasOnlyPassiveIncome(profile: TaxProfile, hostCountry: string): boolean {
    const cc = hostCountry.toUpperCase();
    const fromHost = profile.incomes.filter(i => (i.sourceCountry || '').toUpperCase() === cc);
    if (fromHost.length === 0) return false;
    return fromHost.every(i => ['DIVIDEND', 'INTEREST', 'ROYALTY'].includes(i.category));
}

/** Domestic withholding rates for dividends, interest, royalties (flat-tax countries) */
const DOMESTIC_WITHHOLDING: Record<string, { dividend: number; interest: number; royalty: number }> = {
    BG: { dividend: 0.05, interest: 0.10, royalty: 0.10 },
    PL: { dividend: 0.19, interest: 0.19, royalty: 0.20 },
    DE: { dividend: 0.25, interest: 0.25, royalty: 0.15 },
    FR: { dividend: 0.128, interest: 0.128, royalty: 0.33 },
    ES: { dividend: 0.19, interest: 0.19, royalty: 0.24 },
};

function analyzePassiveIncome(
    profile: TaxProfile,
    hostCountry: string,
    treaty: UkraineTreaty
): DttIncomeAnalysis[] {
    const cc = hostCountry.toUpperCase();
    const domestic = DOMESTIC_WITHHOLDING[cc];

    return profile.incomes
        .filter(i => (i.sourceCountry || '').toUpperCase() === cc &&
            ['DIVIDEND', 'INTEREST', 'ROYALTY'].includes(i.category))
        .map(i => {
            let treatyRate: number | null = null;
            let domRate: number | null = null;
            let overWithheld = false;

            if (i.category === 'DIVIDEND') {
                treatyRate = treaty.dividendWithholdingRate / 100;
                domRate = domestic?.dividend ?? null;
            } else if (i.category === 'INTEREST') {
                treatyRate = treaty.interestWithholdingRate / 100;
                domRate = domestic?.interest ?? null;
            } else if (i.category === 'ROYALTY') {
                treatyRate = treaty.royaltiesWithholdingRate / 100;
                domRate = domestic?.royalty ?? null;
            }

            if (treatyRate !== null && domRate !== null) {
                overWithheld = domRate > treatyRate;
            }

            return {
                incomeId: i.id,
                category: i.category,
                sourceCountry: i.sourceCountry,
                withholdingLimitApplies: treatyRate !== null,
                treatyWithholdingRate: treatyRate,
                domesticWithholdingRate: domRate,
                potentialOverwithholding: overWithheld
            };
        });
}

// ─────────────────────────────────────────────
// Main analysis function
// ─────────────────────────────────────────────

/**
 * Analyses the DTT situation for a Ukrainian citizen in an EU host country.
 *
 * @param profile   The user's TaxProfile
 * @param hostCountry  ISO-2 code of the EU country where they lived/worked
 */
export function analyzeDTT(profile: TaxProfile, hostCountry: string): DttResult {
    const cc = hostCountry.toUpperCase();
    const treaty = getTreaty(cc);
    const reasons: string[] = [];
    const warnings: string[] = [];

    if (!treaty) {
        return {
            hostCountry: cc,
            treaty: null,
            hasTreaty: false,
            scenario: 'UNKNOWN',
            taxOutcome: 'CONSULT_SPECIALIST',
            ukraineRelieveMethod: 'NONE',
            daysInHostCountry: countDaysInCountry(profile, cc),
            art15ExceptionPossible: false,
            incomeAnalysis: [],
            reasons: [l(`Даних ДПО для України–${cc} не знайдено. Перевірте вручну.`, `No DTT data found for Ukraine–${cc}. Please verify manually.`)],
            warnings: [l('Дані договору відсутні. Зверніться до податкового фахівця.', 'Treaty data missing. Consult a tax professional.')],
            requiresProfessionalAdvice: true
        };
    }

    const daysInHost = countDaysInCountry(profile, cc);
    const localEmployer = hasLocalEmployer(profile, cc);
    const employmentFromHost = hasEmploymentIncomeFromCountry(profile, cc);
    const onlyPassive = hasOnlyPassiveIncome(profile, cc);
    const isTemporaryProtection = profile.residenceStatus?.type === 'TEMPORARY_PROTECTION';
    const incomeAnalysis = analyzePassiveIncome(profile, cc, treaty);
    let requiresPro = false;

    reasons.push(l(`ДПО Україна–${treaty.hostCountryName} чинний з ${treaty.inForceYear} р.`, `Ukraine–${treaty.hostCountryName} DTT in force since ${treaty.inForceYear}.`));

    // ── Scenario 1: Temporary Protection ──────────────────────────────────
    if (isTemporaryProtection) {
        reasons.push(l('Користувач має статус тимчасового захисту (EU Directive 2001/55/EC).', 'User holds Temporary Protection (EU Directive 2001/55/EC) status.'));
        reasons.push(l(`Днів у ${treaty.hostCountryName}: ${daysInHost}.`, `Days in ${treaty.hostCountryName}: ${daysInHost}.`));

        if (daysInHost >= 183) {
            reasons.push(l(
                `Фізична присутність ≥183 днів → ймовірно податковий резидент ${treaty.hostCountryName} за внутрішнім законодавством.`,
                `Physical presence ≥183 days → likely tax resident in ${treaty.hostCountryName} under domestic law.`
            ));
            reasons.push(l(
                `Як резидент: трудовий дохід оподатковується в країні перебування. Україна застосовує метод ${treaty.ukraineRelieveMethod} для усунення подвійного оподаткування.`,
                `As resident: employment income is taxable in host country. Ukraine uses ${treaty.ukraineRelieveMethod} method to eliminate double taxation.`
            ));
            warnings.push(l(
                'Особи під тимчасовим захистом можуть зберігати статус податкового резидента України згідно з українським законодавством ' +
                '(ст. 14.1.213 ПКУ). Це створює ситуацію подвійного резидентства. ' +
                'Для визначення остаточного резидентства необхідно застосувати тест центру інтересів (ст. 4 ДПО). ' +
                'Рекомендується консультація фахівця.',
                'Temporary Protection holders may retain Ukrainian tax residency under Ukrainian domestic law ' +
                '(Art. 14.1.213 of the Tax Code of Ukraine). This creates a dual-residency situation. ' +
                'The DTT tie-breaker rules (Art. 4) must be applied to determine final residency. ' +
                'Professional advice is strongly recommended.'
            ));
            requiresPro = true;

            return {
                hostCountry: cc,
                treaty,
                hasTreaty: true,
                scenario: 'TEMPORARY_PROTECTION',
                taxOutcome: treaty.ukraineRelieveMethod === 'EXEMPTION'
                    ? 'PAY_HOST_COUNTRY_ONLY'
                    : 'PAY_HOST_COUNTRY_CREDIT_UA',
                ukraineRelieveMethod: treaty.ukraineRelieveMethod,
                daysInHostCountry: daysInHost,
                art15ExceptionPossible: false,
                incomeAnalysis,
                reasons,
                warnings,
                requiresProfessionalAdvice: requiresPro
            };
        } else {
            reasons.push(l(
                `Фізична присутність <183 днів. Резидентство у ${treaty.hostCountryName} невизначено. Перевірте тест центру інтересів.`,
                `Physical presence <183 days. Residency in ${treaty.hostCountryName} uncertain. Check center of vital interests test.`
            ));
            warnings.push(l(
                'Особи під тимчасовим захистом з менш ніж 183 днями перебування можуть не визнаватися резидентами, зберігаючи українське резидентство. ' +
                'Дохід від роботи у країні перебування все одно оподатковується там (ст. 15).',
                'Temporary Protection holders with <183 days in the host country may still be ' +
                'considered non-resident there, retaining Ukrainian tax residency. ' +
                'Income from work performed in the host country is still taxable there (Art. 15).'
            ));
            requiresPro = true;
        }
    }

    // ── Scenario 2: Passive income only ───────────────────────────────────
    if (onlyPassive && !employmentFromHost) {
        reasons.push(l(
            `Усі доходи з ${treaty.hostCountryName} є пасивними (дивіденди/відсотки/роялті).`,
            `All income from ${treaty.hostCountryName} is passive (dividends/interest/royalties).`
        ));
        for (const ia of incomeAnalysis) {
            if (ia.potentialOverwithholding) {
                reasons.push(l(
                    `${ia.category}: внутрішня ставка ${((ia.domesticWithholdingRate ?? 0) * 100).toFixed(0)}% перевищує ліміт ДПО ${((ia.treatyWithholdingRate ?? 0) * 100).toFixed(0)}%. Можливе повернення надміру утриманого податку.`,
                    `${ia.category}: domestic rate ${((ia.domesticWithholdingRate ?? 0) * 100).toFixed(0)}% exceeds treaty limit ${((ia.treatyWithholdingRate ?? 0) * 100).toFixed(0)}%. You may claim a refund of the excess withholding tax.`
                ));
            } else {
                reasons.push(l(
                    `${ia.category}: ліміт утримання за ДПО ${((ia.treatyWithholdingRate ?? 0) * 100).toFixed(0)}% застосовується; внутрішня ставка не перевищує ліміт.`,
                    `${ia.category}: treaty withholding limit ${((ia.treatyWithholdingRate ?? 0) * 100).toFixed(0)}% applies; domestic rate is already within treaty limits.`
                ));
            }
        }

        return {
            hostCountry: cc,
            treaty,
            hasTreaty: true,
            scenario: 'PASSIVE_INCOME_ONLY',
            taxOutcome: 'PAY_HOST_COUNTRY_CREDIT_UA',
            ukraineRelieveMethod: treaty.ukraineRelieveMethod,
            daysInHostCountry: daysInHost,
            art15ExceptionPossible: false,
            incomeAnalysis,
            reasons,
            warnings,
            requiresProfessionalAdvice: false
        };
    }

    // ── Scenario 3: Art. 15 employment income analysis ────────────────────
    if (employmentFromHost || localEmployer) {
        reasons.push(l(
            `Дохід від зайнятості / місцевий роботодавець виявлені в ${treaty.hostCountryName}.`,
            `Employment income / local employer detected in ${treaty.hostCountryName}.`
        ));
        reasons.push(l(
            `Днів у ${treaty.hostCountryName}: ${daysInHost}.`,
            `Days in ${treaty.hostCountryName}: ${daysInHost}.`
        ));

        if (localEmployer) {
            // Art. 15 para 1: when employer is resident in source country,
            // the 183-day exception (para 2) does NOT apply - source country can always tax.
            reasons.push(l(
                `Роботодавець є резидентом ${treaty.hostCountryName} → виняток ст. 15 п. 2 ` +
                'НЕ застосовується. Дохід від зайнятості оподатковується в країні перебування незалежно від кількості днів.',
                `Employer is resident in ${treaty.hostCountryName} → Art. 15 para 2 exception ` +
                'does NOT apply. Employment income is taxable in the host country regardless of days spent.'
            ));

            const outcome: DttTaxOutcome = treaty.ukraineRelieveMethod === 'EXEMPTION'
                ? 'PAY_HOST_COUNTRY_ONLY'
                : 'PAY_HOST_COUNTRY_CREDIT_UA';

            reasons.push(l(
                `Україна застосовує метод ${treaty.ukraineRelieveMethod}: ` +
                (treaty.ukraineRelieveMethod === 'EXEMPTION'
                    ? `дохід, оподаткований у ${treaty.hostCountryName}, звільняється від українського податку.`
                    : `податок, сплачений у ${treaty.hostCountryName}, може бути зарахований проти українського податкового зобов'язання.`),
                `Ukraine uses ${treaty.ukraineRelieveMethod} method: ` +
                (treaty.ukraineRelieveMethod === 'EXEMPTION'
                    ? `income taxed in ${treaty.hostCountryName} is exempt from Ukrainian tax.`
                    : `tax paid in ${treaty.hostCountryName} can be credited against Ukrainian tax liability.`)
            ));

            return {
                hostCountry: cc,
                treaty,
                hasTreaty: true,
                scenario: 'RESIDENT_LOCAL_EMPLOYER',
                taxOutcome: outcome,
                ukraineRelieveMethod: treaty.ukraineRelieveMethod,
                daysInHostCountry: daysInHost,
                art15ExceptionPossible: false,
                incomeAnalysis,
                reasons,
                warnings,
                requiresProfessionalAdvice: false
            };
        }

        // No local employer - check Art. 15 para 2 exception
        // Exception applies when ALL three conditions are met:
        //   (a) <183 days in source country in any 12-month period
        //   (b) remuneration paid by employer NOT resident in source country
        //   (c) cost not borne by PE/fixed base in source country

        const art15Possible = daysInHost < 183 && !localEmployer;

        if (art15Possible) {
            reasons.push(l(
                `Днів у ${treaty.hostCountryName} < 183, і роботодавець не є там резидентом. ` +
                'Виняток ст. 15 п. 2 може застосовуватись: дохід від зайнятості оподатковується ЛИШЕ в Україні.',
                `Days in ${treaty.hostCountryName} < 183 and employer is not resident there. ` +
                'Art. 15 para 2 exception may apply: employment income taxable ONLY in Ukraine.'
            ));
            warnings.push(l(
                'Виняток ст. 15 п. 2 також вимагає, щоб витрати на винагороду НЕ несло ' +
                `постійне представництво роботодавця в ${treaty.hostCountryName}. ` +
                'Уточніть це у свого роботодавця, перш ніж дійти висновку про відсутність місцевого податку.',
                'Art. 15 para 2 exception requires also that the cost of remuneration is NOT borne by ' +
                `a permanent establishment of the employer in ${treaty.hostCountryName}. ` +
                'Verify this with your employer before concluding no local tax is due.'
            ));

            return {
                hostCountry: cc,
                treaty,
                hasTreaty: true,
                scenario: 'REMOTE_WORKER_UA_EMPLOYER',
                taxOutcome: 'PAY_UA_ONLY',
                ukraineRelieveMethod: treaty.ukraineRelieveMethod,
                daysInHostCountry: daysInHost,
                art15ExceptionPossible: true,
                incomeAnalysis,
                reasons,
                warnings,
                requiresProfessionalAdvice: true
            };
        }

        // >183 days, no local employer
        reasons.push(l(
            `Днів у ${treaty.hostCountryName} ≥ 183. ` +
            `Ймовірно, ви є податковим резидентом ${treaty.hostCountryName} → дохід від зайнятості оподатковується там.`,
            `Days in ${treaty.hostCountryName} ≥ 183. ` +
            `Likely tax resident in ${treaty.hostCountryName} → employment income taxable there.`
        ));
        reasons.push(l(
            `Україна застосовує метод ${treaty.ukraineRelieveMethod} для усунення подвійного оподаткування.`,
            `Ukraine uses ${treaty.ukraineRelieveMethod} method for relief.`
        ));

        return {
            hostCountry: cc,
            treaty,
            hasTreaty: true,
            scenario: 'UA_RESIDENT_FOREIGN_INCOME',
            taxOutcome: treaty.ukraineRelieveMethod === 'EXEMPTION'
                ? 'PAY_HOST_COUNTRY_ONLY'
                : 'PAY_HOST_COUNTRY_CREDIT_UA',
            ukraineRelieveMethod: treaty.ukraineRelieveMethod,
            daysInHostCountry: daysInHost,
            art15ExceptionPossible: false,
            incomeAnalysis,
            reasons,
            warnings,
            requiresProfessionalAdvice: false
        };
    }

    // ── Fallback ───────────────────────────────────────────────────────────
    warnings.push(l(
        'Неможливо визначити конкретний сценарій ДПО. Будь ласка, перегляньте дані про доходи.',
        'Unable to determine a specific DTT scenario. Please review income data.'
    ));
    return {
        hostCountry: cc,
        treaty,
        hasTreaty: true,
        scenario: 'UNKNOWN',
        taxOutcome: 'CONSULT_SPECIALIST',
        ukraineRelieveMethod: treaty.ukraineRelieveMethod,
        daysInHostCountry: daysInHost,
        art15ExceptionPossible: false,
        incomeAnalysis,
        reasons,
        warnings,
        requiresProfessionalAdvice: true
    };
}
