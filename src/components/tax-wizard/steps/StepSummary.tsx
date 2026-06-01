import React, { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { setCurrentLanguage } from '@/i18n/currentLanguage';
import { useTheme } from '@/hooks/useTheme';
import { StepProps, StepId } from '@/lib/wizard/types';
import { Badge } from '@/components/ui/badge';
import { deriveFacts } from '@/lib/tax/facts';
import { getCountryTaxSystem } from '@/lib/tax/core/country-registry';
import { ObligationResult, ResidenceResult } from '@/lib/tax/types';
import { fetchDynamicRates } from '@/lib/tax/services/exchangeRateService';
import { rateStore } from '@/lib/tax/services/rateStore';
import { TaxCalculationResult } from '@/lib/tax/calculations';
import { Calculator, AlertCircle, Info, AlertTriangle, TrendingDown, FileText, MapPin, ClipboardList, Download, ChevronRight, Scale } from 'lucide-react';
import { calculateTax as calculateTaxBackend } from '@/api/declarations';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import { downloadTaxReport, printTaxReportAsPdf } from '@/lib/tax/exports/taxReportExport';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getCountryCurrency } from '@/lib/tax/core/country-registry';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

// Static fallback rates — only used when live rates are unavailable.
// Keyed as "base-currency per 1 unit" (same direction as rateStore output per country).
const STATIC_RATES_BY_COUNTRY: Record<string, Record<string, number>> = {
    UA:  { UAH: 1,       EUR: 45.5,   USD: 41.7,  GBP: 52.9,  PLN: 10.7,  CZK: 1.8,   BGN: 23.3  },
    PL:  { PLN: 1,       EUR: 4.28,   USD: 3.97,  GBP: 5.03,  UAH: 0.097, CZK: 0.17,  BGN: 2.19  },
    DE:  { EUR: 1,       USD: 0.926,  GBP: 0.853, PLN: 0.234, UAH: 0.022, CZK: 0.040, BGN: 0.511 },
    FR:  { EUR: 1,       USD: 0.926,  GBP: 0.853, PLN: 0.234, UAH: 0.022, CZK: 0.040, BGN: 0.511 },
    ES:  { EUR: 1,       USD: 0.926,  GBP: 0.853, PLN: 0.234, UAH: 0.022, CZK: 0.040, BGN: 0.511 },
    BG:  { BGN: 1,       EUR: 1.956,  USD: 1.80,  GBP: 2.31,  PLN: 0.45,  UAH: 0.045, CZK: 0.078 },
};
// Alias for legacy references
const STATIC_DISPLAY_RATES = STATIC_RATES_BY_COUNTRY['BG'];

// ─── Static label maps ────────────────────────────────────────────────────────

const INCOME_CATEGORY_LABELS: Record<string, { uk: string; en: string }> = {
    EMPLOYMENT:    { uk: 'Зайнятість',        en: 'Employment' },
    RENT:          { uk: 'Оренда',             en: 'Rent' },
    DIVIDEND:      { uk: 'Дивіденди',          en: 'Dividends' },
    INTEREST:      { uk: 'Відсотки',           en: 'Interest' },
    BUSINESS:      { uk: 'Бізнес',             en: 'Business' },
    FREELANCE:     { uk: 'Фріланс',            en: 'Freelance' },
    PENSION:       { uk: 'Пенсія',             en: 'Pension' },
    PROPERTY_SALE: { uk: 'Продаж нерухомості', en: 'Property Sale' },
    ROYALTY:       { uk: 'Роялті',             en: 'Royalty' },
    OTHER:         { uk: 'Інше',               en: 'Other' },
};

const SECTION_LABELS: Record<string, { uk: string; en: string }> = {
    income:    { uk: 'Дохід',       en: 'Income' },
    deduction: { uk: 'Вирахування', en: 'Deduction' },
    tax:       { uk: 'Податок',     en: 'Tax' },
    social:    { uk: 'Соціальні',   en: 'Social' },
    fop:          { uk: 'ФОП',            en: 'FOP' },
    selfemployed: { uk: 'Самозайнятість', en: 'Self-employed' },
    credit:    { uk: 'Залік',       en: 'Credit' },
    payment:   { uk: 'Оплата',      en: 'Payment' },
    summary:   { uk: 'Підсумок',    en: 'Summary' },
};

// ─── Verdict / confidence badge helpers ───────────────────────────────────────

// ─── Component ────────────────────────────────────────────────────────────────

export const StepSummary: React.FC<StepProps> = ({ profile, onJump }) => {
    const { t, language } = useLanguage();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const verdictLabel = (verdict: string) =>
        t(`wizard.summary.verdict.${verdict}`) || verdict;
    const residenceLabel = (status: string) =>
        t(`wizard.summary.status.${status}`) || status;
    const confidenceLabel = (level: string) =>
        t(`wizard.summary.confidence.${level}`) || level;
    const getFilingRecommendationText = (verdict: string) =>
        t(`wizard.summary.filingRecommendation.${verdict}`) || verdict;

    const translateCategory = (cat: string): string => {
        const entry = INCOME_CATEGORY_LABELS[cat];
        if (!entry) return cat;
        return language === 'uk' ? entry.uk : entry.en;
    };

    const translateSection = (sec: string): string => {
        const entry = SECTION_LABELS[sec];
        if (!entry) return sec;
        return language === 'uk' ? entry.uk : entry.en;
    };

    const [residence, setResidence] = useState<ResidenceResult | null>(null);
    const [obligations, setObligations] = useState<ObligationResult | null>(null);
    const [calc, setCalc] = useState<TaxCalculationResult | null>(null);
    const [showResult, setShowResult] = useState(false);
    const [currency, setCurrency] = useState<string>('EUR');
    const [savedRates, setSavedRates] = useState<Record<string, number> | null>(null);
    const [isCalculating, setIsCalculating] = useState(false);
    const [usingLocalFallback, setUsingLocalFallback] = useState(false);
    const [backendError, setBackendError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        setCurrentLanguage(language);

        const run = async () => {
            const facts = deriveFacts(profile);
            const countryCode = profile.residencePeriods[0]?.country || 'BG';
            const taxSystem = getCountryTaxSystem(countryCode);
            const displayCurrency = getCountryCurrency(countryCode, profile.taxYear);
            const res = taxSystem.determineResidence(profile, facts);

            if (!active) return;
            setResidence(res);
            setObligations(taxSystem.determineObligations(profile, facts, res));
            setCurrency(displayCurrency);

            // Fetch dynamic rates (non-blocking — fall back to static config on failure)
            const rates = await fetchDynamicRates(countryCode, profile.taxYear);
            if (!active) return;
            if (rates) {
                rateStore.set(rates);
                setSavedRates(rates);
            }
            setCalc(taxSystem.calculateTax(profile));
            rateStore.clear();
        };

        void run();
        return () => { active = false; };
    }, [profile, language]);

    // Currency switcher — must be declared BEFORE any early returns (Rules of Hooks).
    // Show when there are incomes in 2+ currencies (uses static rates if live rates not loaded yet).
    const switcherCurrencies = useMemo(() => {
        if (!calc) return [];
        const cc = profile.residencePeriods[0]?.country || 'BG';
        const primary = getCountryCurrency(cc, profile.taxYear);
        return [...new Set([primary, ...Object.keys(calc.currencyBreakdown)])];
    }, [calc, profile.residencePeriods, profile.taxYear]);

    if (!residence || !obligations || !calc) {
        return <div className="p-8 text-center text-muted-foreground">{t('common.loading') || 'Підготовка даних...'}</div>;
    }

    const formatAmount = (value: number): string => {
        if (!Number.isFinite(value)) return '0.00';
        return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    // effectiveRates[X] = "base-currency per 1 X" (e.g. 45.5 UAH per 1 EUR for UA).
    // Priority: live rates from NBU/Frankfurter → per-country static fallback.
    const effectiveRates: Record<string, number> = (() => {
        if (savedRates) return savedRates;
        const cc = (profile.residencePeriods[0]?.country || 'BG').toUpperCase();
        return STATIC_RATES_BY_COUNTRY[cc] ?? STATIC_RATES_BY_COUNTRY['BG'];
    })();

    // displayAmount converts a base-currency value to the selected display currency.
    const displayAmount = (baseValue: number): number => {
        const rate = effectiveRates[currency];
        if (!rate || rate === 0) return baseValue;
        return baseValue / rate;
    };

    const normalizedFinalTaxDue = Math.max(0, Number(((calc.finalTaxDue ?? calc.remainingTaxBGN ?? 0) + Number.EPSILON).toFixed(2)));
    const normalizedOverpayment = Math.max(0, Number(((calc.overpayment || 0) + Number.EPSILON).toFixed(2)));
    const breakdown = calc.breakdown || [];

    const formatPercent = (value?: number): string => {
        if (typeof value !== 'number' || !Number.isFinite(value)) return '';
        return `${(value * 100).toFixed(2)}%`;
    };

    const runCalculation = async () => {
        setCurrentLanguage(language);
        setIsCalculating(true);
        setUsingLocalFallback(false);
        setBackendError(null);
        const countryCode = profile.residencePeriods[0]?.country || 'BG';

        // Pre-fetch dynamic exchange rates; fall back silently on error
        const rates = await fetchDynamicRates(countryCode, profile.taxYear);
        if (rates) {
            rateStore.set(rates);
            setSavedRates(rates);
        }

        try {
            const backendResult = await calculateTaxBackend(profile, countryCode);
            // Backend may return raw foreign-currency amounts in currencyBreakdown.
            // Override with frontend-computed base-currency breakdown for consistent display.
            const localCalc = getCountryTaxSystem(countryCode).calculateTax(profile);
            setCalc({ ...backendResult, currencyBreakdown: localCalc.currencyBreakdown });
        } catch (err) {
            const taxSystem = getCountryTaxSystem(countryCode);
            setCalc(taxSystem.calculateTax(profile));
            setUsingLocalFallback(true);
            setBackendError(err instanceof Error ? err.message : 'Сервер недоступний');
        } finally {
            rateStore.clear();
            setIsCalculating(false);
            setShowResult(true);
        }
    };

    const onCalculate = () => { void runCalculation(); };
    const onRetryBackend = () => { void runCalculation(); };

    // ── Pre-calculation validation ─────────────────────────────────────────────
    type ValidationIssue = { stepId: StepId; label: string; description: string };
    const validationIssues: ValidationIssue[] = [];

    // Self-employed/FOP users declare income via selfEmployedRevenue / fopAnnualRevenue
    // instead of the income_list step — so skip the income_list validation for them.
    const hasSelfEmployedIncome =
        (profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE' && (profile.selfEmployedRevenue ?? 0) > 0) ||
        (profile.entrepreneurStatus === 'FOP' && (profile.fopAnnualRevenue ?? 0) > 0);

    if (!hasSelfEmployedIncome && profile.incomes.length === 0) {
        validationIssues.push({
            stepId: 'income_list',
            label: t('wizard.summary.validation.incomeSourceLabel') || 'Income Sources',
            description: t('wizard.summary.validation.incomeSourceDesc') || 'Select at least one income source to declare',
        });
    } else if (!hasSelfEmployedIncome && profile.incomes.every(i => !i.grossAmount || i.grossAmount === 0)) {
        validationIssues.push({
            stepId: 'income_list',
            label: t('wizard.summary.validation.incomeAmountLabel') || 'Income Amounts',
            description: t('wizard.summary.validation.incomeAmountDesc') || 'Enter a non-zero gross amount for at least one income source',
        });
    }
    const canCalculate = validationIssues.length === 0;

    const countryCode = profile.residencePeriods[0]?.country || 'BG';
    const mainPitForm = obligations.annexes.find(a => a === 'PIT-28' || a === 'PIT-36' || a === 'PIT-37');

    // ── Foreign asset disclosure banner ───────────────────────────────────────
    // Shown when user declared income (RENT / DIVIDEND / INTEREST) from a country
    // different from their residence country. Does NOT affect tax calculation —
    // only reminds about possible separate disclosure forms required in each country.
    const foreignAssetIncomeCategories = ['RENT', 'DIVIDEND', 'INTEREST'] as const;
    const hasForeignAssetIncome = profile.incomes.some(
        i => foreignAssetIncomeCategories.includes(i.category as any) &&
             (i.sourceCountry || '').toUpperCase() !== countryCode.toUpperCase()
    );
    const foreignDisclosureInfo: Record<string, { form: string; threshold: string; note: string }> = {
        ES: { form: 'Modelo 720',      threshold: '> 50 000 EUR',   note: 'Декларування іноземних активів (рахунки, цінні папери, нерухомість). Термін: 31 березня.' },
        BG: { form: 'Приложение 8',    threshold: 'будь-яка сума',  note: 'Доходи від іноземних джерел декларуються в Додатку 8 до форми ГДД-5.' },
        FR: { form: 'Formulaire 3916', threshold: 'будь-який рахунок', note: 'Іноземні банківські рахунки та активи — Formulaire 3916-bis (щорічно разом з 2042).' },
        DE: { form: 'Anlage AUS',      threshold: 'будь-яка сума',  note: 'Іноземні доходи (оренда, дивіденди) декларуються в Anlage AUS до Einkommensteuererklärung.' },
        PL: { form: 'PIT/ZG',          threshold: 'будь-яка сума',  note: 'Іноземні доходи декларуються в додатку PIT/ZG до PIT-36. Рахунки за кордоном — банківська звітність СТРЦ.' },
        UA: { form: 'Додаток Ф3',      threshold: 'будь-яка сума',  note: 'Іноземні доходи та активи декларуються у Додатку Ф3 до річної декларації про майновий стан (ПДФО).' },
    };
    const disclosureInfo = foreignDisclosureInfo[countryCode];

    // ── Skipped deductions hints ───────────────────────────────────────────────
    type DeductionHint = { stepId: StepId; label: string; description: string };
    const skippedHints: DeductionHint[] = [];
    if (countryCode === 'BG') {
        if (profile.deductions.children.length === 0)
            skippedHints.push({ stepId: 'deductions_children', label: t('wizard.summary.hints.bgChildrenLabel'), description: t('wizard.summary.hints.bgChildrenDesc') });
        if (!profile.deductions.hasDisability)
            skippedHints.push({ stepId: 'deductions_disability', label: t('wizard.summary.hints.bgDisabilityLabel'), description: t('wizard.summary.hints.bgDisabilityDesc') });
        if (!profile.deductions.mortgageInterest.hasMortgage)
            skippedHints.push({ stepId: 'deductions_mortgage', label: t('wizard.summary.hints.bgMortgageLabel'), description: t('wizard.summary.hints.bgMortgageDesc') });
        if (!profile.deductions.education.hasEducationExpenses)
            skippedHints.push({ stepId: 'deductions_education', label: t('wizard.summary.hints.bgEducationLabel'), description: t('wizard.summary.hints.bgEducationDesc') });
        if (profile.deductions.voluntaryContributions.pension === 0 && profile.deductions.voluntaryContributions.health === 0)
            skippedHints.push({ stepId: 'deductions_voluntary', label: t('wizard.summary.hints.bgVoluntaryLabel'), description: t('wizard.summary.hints.bgVoluntaryDesc') });
        if (profile.deductions.donations.length === 0)
            skippedHints.push({ stepId: 'deductions_donations', label: t('wizard.summary.hints.bgDonationsLabel'), description: t('wizard.summary.hints.bgDonationsDesc') });
        if (!profile.deductions.homeRenovation.hasRenovation)
            skippedHints.push({ stepId: 'deductions_renovation', label: t('wizard.summary.hints.bgRenovationLabel'), description: t('wizard.summary.hints.bgRenovationDesc') });
    } else if (countryCode === 'PL') {
        if (profile.deductions.children.length === 0)
            skippedHints.push({ stepId: 'deductions_children', label: t('wizard.summary.hints.plChildrenLabel'), description: t('wizard.summary.hints.plChildrenDesc') });
        if (!profile.deductions.hasDisability)
            skippedHints.push({ stepId: 'deductions_disability', label: t('wizard.summary.hints.plDisabilityLabel'), description: t('wizard.summary.hints.plDisabilityDesc') });
        if (!profile.deductions.medical?.hasMedicalExpenses)
            skippedHints.push({ stepId: 'deductions_medical', label: t('wizard.summary.hints.plMedicalLabel'), description: t('wizard.summary.hints.plMedicalDesc') });
        if (!profile.deductions.pension?.hasPensionContributions)
            skippedHints.push({ stepId: 'deductions_pension', label: t('wizard.summary.hints.plPensionLabel'), description: t('wizard.summary.hints.plPensionDesc') });
    }
    const regimeLabel = profile.taxRegime === 'FLAT_RATE'
        ? '19%'
        : profile.taxRegime === 'LUMP_SUM'
            ? `${((profile.lumpSumRate || 0.085) * 100).toFixed(1)}%`
            : '12%/32%';
    const incomeTaxRateLabel = countryCode === 'PL'
        ? regimeLabel
        : t('wizard.summary.progressive') || 'progressive';

    // ── Shared: income + residence review tables (used in 2 places) ─────────
    const InputDataTables = () => (
        <div className="space-y-4">
            {/* Residence */}
            <div className="border rounded-md overflow-hidden">
                <div className="bg-muted/40 px-4 py-2.5 border-b flex justify-between items-center">
                    <h4 className="font-medium text-foreground text-sm">{t('wizard.summary.residencePeriod') || 'Проживання та період'}</h4>
                    <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground hover:text-foreground" onClick={() => onJump && onJump('residence_dates')}>
                        {t('common.edit') || 'Редагувати'}
                    </Button>
                </div>
                <div className="p-4 text-sm text-muted-foreground space-y-2">
                    <div className="flex justify-between">
                        <span>{t('wizard.summary.taxYear') || 'Податковий рік'}:</span>
                        <span className="font-medium text-foreground">{profile.taxYear}</span>
                    </div>
                    {profile.residencePeriods.map((p, i) => (
                        <div key={i} className="flex justify-between">
                            <span>{t(`countryNames.${p.country}`) || (() => { try { return getCountryTaxSystem(p.country).countryName; } catch { return p.country; } })()}:</span>
                            <span className="font-mono text-foreground">{p.start} - {p.end}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Incomes */}
            <div className="border rounded-md overflow-hidden">
                <div className="bg-muted/40 px-4 py-2.5 border-b flex justify-between items-center">
                    <h4 className="font-medium text-foreground text-sm">{t('wizard.summary.incomeSources') || 'Джерела доходу'}</h4>
                    <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground hover:text-foreground" onClick={() => onJump && onJump('income_list')}>
                        {t('common.edit') || 'Редагувати'}
                    </Button>
                </div>
                <div className="divide-y divide-border/40">
                    {profile.incomes.length === 0 ? (
                        <p className="text-center text-muted-foreground py-4 text-sm">{t('wizard.summary.noIncome') || 'Дохід не задекларовано.'}</p>
                    ) : profile.incomes.map((inc, i) => {
                        const period = inc.period || 'YEAR';
                        const months = period === 'MONTH' ? Math.min(12, Math.max(1, inc.monthsActive || 12)) : 1;
                        const annualAmount = (inc.grossAmount || 0) * months;
                        return (
                            <div key={i} className="flex items-center justify-between px-4 py-2.5 gap-4">
                                <div className="flex items-center gap-3 min-w-0">
                                    <span className="text-sm text-foreground font-medium">{translateCategory(inc.category)}</span>
                                    <span className="text-xs text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded font-mono">{inc.sourceCountry}</span>
                                </div>
                                <div className="text-right shrink-0">
                                    <div className="text-sm font-mono font-semibold text-foreground">
                                        {annualAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs font-normal text-muted-foreground">{inc.currency}</span>
                                    </div>
                                    {period === 'MONTH' && (
                                        <div className="text-[11px] text-muted-foreground font-normal">
                                            {(inc.grossAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} × {months} {t('wizard.income.period.month') || 'міс.'}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );

    return (
        <div className="space-y-6 animate-in fade-in duration-500 max-w-3xl mx-auto">

            {/* ── Page header ─────────────────────────────────────────────── */}
            <div className="text-center">
                <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                    {t('wizard.summary.title') || 'Підтвердити та розрахувати'}
                </h2>
                <p className="text-muted-foreground mt-1.5 text-sm">
                    {t('wizard.summary.subtitle') || 'Перевірте дані та натисніть «Розрахувати».'}
                </p>
            </div>

            {/* ── BEFORE CALCULATION: data review + calculate button ───────── */}
            {!showResult && (
                <>
                    <InputDataTables />

                    {skippedHints.length > 0 && (
                        <div className="w-full border border-blue-500/25 bg-blue-500/5 rounded-md overflow-hidden">
                            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-blue-500/15 bg-blue-500/8">
                                <Info className="w-4 h-4 text-blue-400 shrink-0" />
                                <div>
                                    <p className="text-sm font-semibold text-blue-500 dark:text-blue-400">
                                        {t('wizard.summary.skippedDeductionsTitle')}
                                    </p>
                                    <p className="text-xs text-blue-500/70 dark:text-blue-400/70 mt-0.5">
                                        {t('wizard.summary.skippedDeductionsSubtitle')}
                                    </p>
                                </div>
                            </div>
                            <div className="divide-y divide-blue-500/10">
                                {skippedHints.map((hint) => (
                                    <div key={hint.stepId} className="flex items-center gap-3 px-4 py-3">
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-foreground">{hint.label}</p>
                                            <p className="text-xs text-muted-foreground mt-0.5">{hint.description}</p>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="shrink-0 h-7 text-xs text-blue-500 dark:text-blue-400 hover:text-blue-600 hover:bg-blue-500/10"
                                            onClick={() => onJump && onJump(hint.stepId)}
                                        >
                                            {t('wizard.summary.fillIn')}
                                            <ChevronRight className="w-3 h-3 ml-1" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Foreign asset disclosure banner */}
                    {hasForeignAssetIncome && disclosureInfo && (
                        <div className="w-full border border-amber-500/30 bg-amber-500/5 rounded-md overflow-hidden">
                            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-amber-500/20 bg-amber-500/10">
                                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                                <div>
                                    <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                                        Окрема форма розкриття іноземних активів — {disclosureInfo.form}
                                    </p>
                                    <p className="text-xs text-amber-600/70 dark:text-amber-400/70 mt-0.5">
                                        Не впливає на суму розрахованого податку, але може бути обов'язковою до подачі
                                    </p>
                                </div>
                            </div>
                            <div className="px-4 py-3 text-sm text-foreground">
                                <p className="text-xs leading-relaxed text-muted-foreground">{disclosureInfo.note}</p>
                                <p className="text-xs mt-1.5 text-muted-foreground">
                                    Поріг: <span className="font-medium text-foreground">{disclosureInfo.threshold}</span>
                                </p>
                            </div>
                        </div>
                    )}

                    <div className="flex flex-col items-center pt-4 pb-8 space-y-4">
                        {/* Validation gate */}
                        {!canCalculate && (
                            <div className="w-full max-w-lg border border-amber-500/30 bg-amber-500/5 rounded-md overflow-hidden">
                                <div className="flex items-center gap-2.5 px-4 py-3 border-b border-amber-500/20 bg-amber-500/10">
                                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                                    <div>
                                        <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                                            {t('wizard.summary.validation.title') || 'Required fields are missing'}
                                        </p>
                                        <p className="text-xs text-amber-600/70 dark:text-amber-400/70 mt-0.5">
                                            {t('wizard.summary.validation.subtitle') || 'Before calculating, complete the following steps:'}
                                        </p>
                                    </div>
                                </div>
                                <div className="divide-y divide-amber-500/10">
                                    {validationIssues.map((issue, idx) => (
                                        <div key={issue.stepId} className="flex items-center gap-3 px-4 py-3">
                                            <span className="flex-shrink-0 w-5 h-5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-500 text-xs font-bold flex items-center justify-center">
                                                {idx + 1}
                                            </span>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-foreground">{issue.label}</p>
                                                <p className="text-xs text-muted-foreground mt-0.5">{issue.description}</p>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="shrink-0 h-7 text-xs text-amber-600 dark:text-amber-400 hover:text-amber-700 hover:bg-amber-500/10"
                                                onClick={() => onJump && onJump(issue.stepId)}
                                            >
                                                {t('wizard.summary.validation.goToStep') || 'Fill in'}
                                                <ChevronRight className="w-3 h-3 ml-1" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Confirmation note - only shown when valid */}
                        {canCalculate && (
                            <div className="flex items-start gap-3 p-4 bg-muted/30 border rounded-md text-sm text-muted-foreground max-w-lg">
                                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-muted-foreground/60" />
                                <p>{t('wizard.summary.confirmData') || 'Натискаючи нижче, ви підтверджуєте, що введені дані повні для обраного періоду.'}</p>
                            </div>
                        )}

                        <Button
                            size="lg"
                            className="w-full sm:w-auto h-auto py-4 px-6 sm:py-5 sm:px-8 text-base font-medium whitespace-normal text-center"
                            onClick={onCalculate}
                            disabled={isCalculating || !canCalculate}
                        >
                            <Calculator className="w-5 h-5 shrink-0" />
                            {isCalculating
                                ? (t('wizard.summary.calculating') || 'Розраховується...')
                                : (t('wizard.summary.calculateButton') || 'Розрахувати податкові зобов\'язання')}
                        </Button>
                    </div>
                </>
            )}

            {/* ── AFTER CALCULATION ────────────────────────────────────────── */}
            {showResult && (
                <div className="space-y-5 animate-in slide-in-from-bottom-4 duration-500">

                    {/* ══ ZONE 1: Hero result card ════════════════════════════ */}
                    <div
                        className="rounded-xl shadow-xl p-6"
                        style={{
                            border: isDark ? '1px solid rgb(51,65,85)' : '1px solid rgba(37,99,235,0.20)',
                            background: isDark
                                ? 'linear-gradient(135deg, #0f172a, #1e293b, #0f172a)'
                                : 'linear-gradient(135deg, #eff6ff, #f8fafc, #eff6ff)',
                        }}
                    >
                        {/* Amount */}
                        <p style={{ color: isDark ? 'rgba(148,163,184,0.80)' : 'rgba(15,23,42,0.45)' }}
                           className="text-xs uppercase tracking-widest font-semibold text-center mb-3">
                            {t('wizard.summary.estimatedTaxDue') || 'Орієнтовний податок до сплати'}
                        </p>

                        <div className="text-center mb-4">
                            <div className="flex items-baseline justify-center gap-2">
                                <span
                                    className="text-4xl font-bold tracking-tight"
                                    style={{ color: isDark ? '#f1f5f9' : '#0f172a' }}
                                >
                                    {normalizedOverpayment > 0
                                        ? `+${formatAmount(displayAmount(normalizedOverpayment))}`
                                        : formatAmount(displayAmount(normalizedFinalTaxDue))}
                                </span>
                                <span className="text-lg font-medium" style={{ color: isDark ? '#94a3b8' : '#475569' }}>{currency}</span>
                            </div>
                            {normalizedOverpayment > 0 ? (
                                <p className="text-xs mt-1" style={{ color: isDark ? '#94a3b8' : 'rgba(15,23,42,0.50)' }}>
                                    {t('wizard.summary.taxOverpayment') || 'Переплата - можливе повернення від органу'}
                                </p>
                            ) : normalizedFinalTaxDue === 0 ? (
                                <p className="text-xs mt-1" style={{ color: isDark ? '#94a3b8' : 'rgba(15,23,42,0.50)' }}>
                                    {t('wizard.summary.noAdditionalTaxDue') || 'Додатковий податок відсутній'}
                                </p>
                            ) : calc.taxPaidBGN > 0 && normalizedFinalTaxDue > 0 ? (
                                <p className="text-xs mt-1" style={{ color: isDark ? '#94a3b8' : 'rgba(15,23,42,0.50)' }}>
                                    {t('wizard.summary.remainingToPay')}
                                </p>
                            ) : calc.earlyFilingDiscount > 0 ? (
                                <p className="text-xs mt-1" style={{ color: isDark ? '#94a3b8' : 'rgba(15,23,42,0.50)' }}>
                                    {t('wizard.summary.earlyFilingDiscount') || 'Знижка за ранню подачу'}: −{formatAmount(displayAmount(calc.earlyFilingDiscount))} {currency}
                                </p>
                            ) : null}
                        </div>

                        {calc.taxPaidBGN > 0 && (
                            <div className="mt-3 pt-3 space-y-1.5"
                                 style={{ borderTop: isDark ? '1px solid rgb(51,65,85)' : '1px solid rgba(37,99,235,0.15)' }}>
                                <div className="flex justify-between items-center text-xs"
                                     style={{ color: isDark ? '#94a3b8' : 'rgba(15,23,42,0.55)' }}>
                                    <span>{t('wizard.summary.totalTaxCalculated')}</span>
                                    <span className="font-mono">{formatAmount(displayAmount(calc.estimatedTaxBGN))} {currency}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs"
                                     style={{ color: isDark ? '#4ade80' : '#16a34a' }}>
                                    <span>{t('wizard.summary.alreadyWithheld')}</span>
                                    <span className="font-mono">−{formatAmount(displayAmount(calc.taxPaidBGN))} {currency}</span>
                                </div>
                            </div>
                        )}

                        {/* ── Currency switcher inside hero card ── */}
                        {switcherCurrencies.length > 1 && (
                            <div className="flex justify-center gap-2 mt-4 pt-4"
                                 style={{ borderTop: isDark ? '1px solid rgb(51,65,85)' : '1px solid rgba(37,99,235,0.15)' }}>
                                {switcherCurrencies.map(curr => (
                                    <button
                                        key={curr}
                                        type="button"
                                        onClick={() => setCurrency(curr)}
                                        className={`px-5 py-2 rounded-lg text-sm font-mono font-bold tracking-wide transition-all duration-200 ${
                                            currency === curr
                                                ? isDark
                                                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/50 shadow-sm shadow-blue-500/20'
                                                    : 'bg-blue-600/10 text-blue-700 border border-blue-600/40 shadow-sm'
                                                : isDark
                                                    ? 'bg-white/5 text-slate-400 border border-white/10 hover:bg-white/10 hover:text-slate-200'
                                                    : 'bg-black/5 text-slate-500 border border-black/10 hover:bg-black/10 hover:text-slate-700'
                                        }`}
                                    >
                                        {curr}
                                    </button>
                                ))}
                            </div>
                        )}

                    </div>

                    {/* ══ ZONE 2: Accordion ═══════════════════════════════════ */}
                    <Accordion type="multiple" defaultValue={['calc']} className="space-y-2">

                        {/* ── 1. Деталі розрахунку ────────────────────────── */}
                        <AccordionItem value="calc" className="border rounded-lg overflow-hidden">
                            <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 [&[data-state=open]]:bg-muted/30">
                                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                    <TrendingDown className="w-4 h-4 text-muted-foreground" />
                                    {t('wizard.summary.calcDetails')}
                                </span>
                            </AccordionTrigger>
                            <AccordionContent className="px-4 pb-5 pt-2">

                                {/* Local fallback warning */}
                                {usingLocalFallback && (
                                    <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
                                        <div className="flex items-start gap-2">
                                            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                                            <div className="flex-1 space-y-1.5">
                                                <p className="font-semibold text-amber-300 text-xs">
                                                    {t('wizard.summary.localFallbackTitle') || 'Локальний розрахунок - сервер недоступний'}
                                                </p>
                                                <p className="text-amber-400/80 text-xs">
                                                    {t('wizard.summary.localFallback') || 'Результати розраховані локально і можуть відрізнятися від офіційного серверного розрахунку.'}
                                                </p>
                                                {backendError && (
                                                    <p className="text-xs text-amber-500 font-mono bg-amber-900/30 rounded px-2 py-1">{backendError}</p>
                                                )}
                                                <button
                                                    onClick={onRetryBackend}
                                                    disabled={isCalculating}
                                                    className="text-xs font-medium text-amber-300 underline underline-offset-2 hover:text-amber-200 disabled:opacity-50"
                                                >
                                                    {isCalculating ? 'Розраховується...' : (t('wizard.summary.retryBackend') || 'Повторити серверний розрахунок')}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Row helper */}
                                {(() => {
                                    const Row = ({ label, hint, value, color = 'text-foreground', bold = false }: {
                                        label: React.ReactNode; hint?: string; value: string; color?: string; bold?: boolean;
                                    }) => (
                                        <div className="flex justify-between items-center py-1.5">
                                            <span className="text-sm text-muted-foreground">
                                                {label}
                                                {hint && <span className="text-xs text-muted-foreground/55 ml-1.5">{hint}</span>}
                                            </span>
                                            <span className={`font-mono text-sm ${bold ? 'font-semibold' : 'font-medium'} ${color} whitespace-nowrap`}>
                                                {value} <span className="text-xs text-muted-foreground font-normal">{currency}</span>
                                            </span>
                                        </div>
                                    );
                                    const TotalRow = ({ label, value, color = 'text-green-400' }: { label: string; value: string; color?: string }) => (
                                        <div className={`flex justify-between items-center py-1.5 px-3 mt-1 rounded border ${color === 'text-green-400' ? 'bg-green-500/10 border-green-500/20' : 'bg-muted/30 border-border/40'}`}>
                                            <span className={`text-sm font-semibold ${color}`}>{label}</span>
                                            <span className={`font-mono text-sm font-bold ${color} whitespace-nowrap`}>
                                                {value} <span className="text-xs font-normal">{currency}</span>
                                            </span>
                                        </div>
                                    );
                                    const SectionHeader = ({ label }: { label: string }) => (
                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 mt-4 first:mt-0">{label}</p>
                                    );

                                    return (
                                        <div className="space-y-0 divide-y divide-border/30">

                                            {/* Income summary */}
                                            <div className="pb-3">
                                                <SectionHeader label={t('wizard.summary.incomeSummary') || 'Підсумок доходу'} />
                                                <div className="flex justify-between items-center py-1.5">
                                                    <span className="text-sm text-muted-foreground inline-flex items-center gap-1.5">
                                                        {t('wizard.summary.totalGrossIncome') || 'Загальний брутто-дохід'}
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <button type="button" className="text-muted-foreground/50 hover:text-muted-foreground" aria-label="info">
                                                                    <Info className="w-3.5 h-3.5" />
                                                                </button>
                                                            </TooltipTrigger>
                                                            <TooltipContent className="max-w-xs text-xs leading-relaxed">
                                                                {t('wizard.summary.totalGrossIncomeHelp') || 'Сумарний річний дохід до податків.'}
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    </span>
                                                    <span className="font-mono text-sm font-semibold text-foreground whitespace-nowrap">
                                                        {formatAmount(displayAmount(calc.totalIncomeBGN))} <span className="text-xs text-muted-foreground font-normal">{currency}</span>
                                                    </span>
                                                </div>
                                                {Object.keys(calc.currencyBreakdown).length > 1 && (
                                                    <div className="mt-1 ml-3 space-y-0.5">
                                                        {Object.entries(calc.currencyBreakdown).map(([curr, baseAmount]) => {
                                                            // All countries now store amounts in their base currency (EUR for DE/FR/ES,
                                                            // PLN for PL, BGN for BG, UAH for UA) — same rates used in calculation.
                                                            // Universal formula: baseAmount / effectiveRates[displayCurrency]
                                                            // effectiveRates[X] = "base per 1 X", so dividing converts base → X.
                                                            const dstRate = effectiveRates[currency] ?? 1;
                                                            const displayValue = dstRate > 0 ? baseAmount / dstRate : baseAmount;
                                                            return (
                                                                <div key={curr} className="flex justify-between text-xs text-muted-foreground/70">
                                                                    <span>{curr}</span>
                                                                    <span className="font-mono">{formatAmount(displayValue)} <span className="text-[10px]">{currency}</span></span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Tax calculation */}
                                            <div className="py-3">
                                                <SectionHeader label={t('wizard.summary.taxCalculation') || 'Розрахунок податку'} />
                                                <Row label={t('wizard.summary.taxableIncome') || 'Оподатковуваний дохід'} value={formatAmount(displayAmount(calc.totalTaxableIncomeBGN))} />
                                                <Row label={t('wizard.summary.incomeTax') || 'Податок на дохід'} hint={incomeTaxRateLabel} value={formatAmount(displayAmount(calc.estimatedTaxBGN))} />
                                                {calc.taxPaidBGN > 0 && (
                                                    <TotalRow
                                                        label={t('wizard.summary.taxAlreadyPaid') || 'Податок вже сплачено/утримано'}
                                                        value={`−${formatAmount(displayAmount(calc.taxPaidBGN))}`}
                                                    />
                                                )}
                                            </div>

                                            {/* Social contributions */}
                                            {(calc.socialSecurityBGN > 0 || calc.healthInsuranceBGN > 0) && (
                                                <div className="py-3">
                                                    <SectionHeader label={t('wizard.summary.socialContributions') || 'Соціальні внески'} />
                                                    {calc.socialSecurityBGN > 0 && (
                                                        <Row
                                                            label={countryCode === 'PL' ? t('wizard.summary.zusLabel') : t('wizard.summary.socialSecurityLabel')}
                                                            hint={countryCode === 'PL' ? '11.26%' : '13.18%'}
                                                            value={`−${formatAmount(displayAmount(calc.socialSecurityBGN))}`}
                                                            color="text-red-400"
                                                        />
                                                    )}
                                                    {calc.healthInsuranceBGN > 0 && (
                                                        <Row
                                                            label={t('wizard.summary.healthInsuranceLabel')}
                                                            hint={countryCode === 'PL' ? '9%' : '3.2%'}
                                                            value={`−${formatAmount(displayAmount(calc.healthInsuranceBGN))}`}
                                                            color="text-red-400"
                                                        />
                                                    )}
                                                </div>
                                            )}

                                            {/* Deductions */}
                                            {calc.deductions && calc.deductions.total > 0 && (
                                                <div className="py-3">
                                                    <SectionHeader label={t('wizard.summary.totalDeductions') || 'Податкові пільги'} />
                                                    {calc.deductions.children > 0 && <Row label={t('wizard.deductions.childrenTitle') || 'Пільга на дітей'} value={`−${formatAmount(displayAmount(calc.deductions.children))}`} color="text-green-400" />}
                                                    {calc.deductions.disability > 0 && <Row label={t('wizard.deductions.disabilityTitle') || 'Пільга з інвалідності'} value={`−${formatAmount(displayAmount(calc.deductions.disability))}`} color="text-green-400" />}
                                                    {calc.deductions.mortgage > 0 && <Row label={t('wizard.deductions.mortgageTitle') || 'Іпотечні відсотки'} value={`−${formatAmount(displayAmount(calc.deductions.mortgage))}`} color="text-green-400" />}
                                                    {calc.deductions.education > 0 && <Row label={t('wizard.deductions.educationTitle') || 'Витрати на навчання'} value={`−${formatAmount(displayAmount(calc.deductions.education))}`} color="text-green-400" />}
                                                    {calc.deductions.voluntary > 0 && <Row label={t('wizard.deductions.voluntaryTitle') || 'Добровільні внески'} value={`−${formatAmount(displayAmount(calc.deductions.voluntary))}`} color="text-green-400" />}
                                                    {calc.deductions.donations > 0 && <Row label={t('wizard.deductions.donationsTitle') || 'Благодійні пожертви'} value={`−${formatAmount(displayAmount(calc.deductions.donations))}`} color="text-green-400" />}
                                                    {calc.deductions.renovation > 0 && <Row label={t('wizard.deductions.renovationTitle') || 'Ремонт житла'} value={`−${formatAmount(displayAmount(calc.deductions.renovation))}`} color="text-green-400" />}
                                                    <TotalRow label={t('wizard.summary.totalDeductionsLabel')} value={`−${formatAmount(displayAmount(calc.deductions.total))}`} />
                                                </div>
                                            )}

                                            {/* Special income taxes */}
                                            {(calc.dividendTax > 0 || calc.rentTax > 0 || (calc.interestTax ?? 0) > 0 || (calc.propertySaleTax ?? 0) > 0) && (
                                                <div className="py-3">
                                                    <SectionHeader label={t('wizard.summary.specialIncomeTaxes') || 'Податки на спеціальні доходи'} />
                                                    {calc.dividendTax > 0 && <Row label={t('wizard.summary.dividendTax') || 'Дивіденди'} hint={countryCode === 'PL' ? '19%' : '5%'} value={formatAmount(displayAmount(calc.dividendTax))} />}
                                                    {calc.rentTax > 0 && <Row label={t('wizard.summary.rentTax') || 'Оренда'} hint={countryCode === 'PL' ? `${((profile.lumpSumRate || 0.085) * 100).toFixed(1)}%` : '10%'} value={formatAmount(displayAmount(calc.rentTax))} />}
                                                    {(calc.interestTax ?? 0) > 0 && <Row label={t('wizard.summary.interestTax') || 'Відсотки'} hint={countryCode === 'PL' ? '19%' : '10%'} value={formatAmount(displayAmount(calc.interestTax ?? 0))} />}
                                                    {(calc.propertySaleTax ?? 0) > 0 && <Row label={t('wizard.summary.propertySaleTax') || 'Продаж майна'} hint={countryCode === 'PL' ? '19%' : '10%'} value={formatAmount(displayAmount(calc.propertySaleTax ?? 0))} />}
                                                </div>
                                            )}

                                        </div>
                                    );
                                })()}

                                {/* ЄСВ informational block - Ukraine only */}
                                {(() => {
                                    if (countryCode !== 'UA') return null;
                                    const uaEmployerIncomes = profile.incomes.filter(inc =>
                                        ['EMPLOYMENT', 'PENSION'].includes(inc.category) &&
                                        (inc.sourceCountry || countryCode).toUpperCase() === 'UA'
                                    );
                                    if (uaEmployerIncomes.length === 0) return null;
                                    const totalEsv = uaEmployerIncomes.reduce((sum, inc) => {
                                        const months = (inc.period || 'YEAR') === 'MONTH'
                                            ? Math.min(12, Math.max(1, inc.monthsActive || 12))
                                            : 1;
                                        const annual = (inc.grossAmount || 0) * months;
                                        return inc.currency === 'UAH' ? sum + annual * 0.22 : sum;
                                    }, 0);
                                    if (totalEsv === 0) return null;
                                    const esvPaid = uaEmployerIncomes.some(inc => inc.esvPaid === true);
                                    return (
                                        <div className="mb-4 pb-4 border-b border-border/50">
                                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                                                {t('wizard.summary.additionalInfo')}
                                            </p>
                                            <div className={`flex items-start gap-2.5 p-3 rounded-lg ${esvPaid ? 'bg-green-500/10 border border-green-500/25' : 'bg-blue-500/10 border border-blue-500/20'}`}>
                                                <Info className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${esvPaid ? 'text-green-400' : 'text-blue-400'}`} />
                                                <div className="flex-1">
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-sm text-foreground">
                                                            {t('wizard.summary.usvEstimate')}
                                                            {esvPaid && (
                                                                <span className="ml-2 text-xs font-semibold text-green-400 uppercase tracking-wide">
                                                                    ✓ {language === 'uk' ? 'сплачено' : 'paid'}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <span className={`font-mono text-sm font-semibold ${esvPaid ? 'text-green-400' : 'text-foreground'}`}>
                                                            ~{formatAmount(totalEsv)} UAH
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground mt-1">
                                                        {esvPaid
                                                            ? (language === 'uk' ? 'Роботодавець нарахував та сплатив ЄСВ за вас.' : 'Your employer calculated and paid the SSC on your behalf.')
                                                            : t('wizard.summary.usvNote')
                                                        }
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })()}

                                {/* Step-by-step breakdown (collapsible subsection) */}
                                {breakdown.length > 0 && (
                                    <div className="mt-4 pt-4 border-t border-border/50">
                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                                            {t('wizard.summary.detailedBreakdown') || 'Покрокова розбивка'}
                                        </p>
                                        <div className="space-y-2">
                                            {breakdown.map((item, index) => (
                                                <div key={`${item.section}-${index}`} className="rounded-md border border-border/50 bg-muted/20 p-3">
                                                    <div className="flex items-start justify-between gap-4">
                                                        <div className="min-w-0">
                                                            <div className="text-sm font-medium text-foreground">{item.label}</div>
                                                            <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                                                                <span className="italic">{translateSection(item.section)}</span>
                                                                {typeof item.base === 'number' && (
                                                                    <span>{displayAmount(item.base).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency} {t('wizard.summary.base') || 'база'}</span>
                                                                )}
                                                                {item.rate !== undefined && item.rate > 0 && item.rate <= 1 && <span>{formatPercent(item.rate)}</span>}
                                                            </div>
                                                            {item.note && <p className="text-xs text-muted-foreground/70 mt-1">{item.note}</p>}
                                                        </div>
                                                        <div className="text-sm font-mono font-semibold text-foreground whitespace-nowrap shrink-0">
                                                            {formatAmount(displayAmount(item.amount))} <span className="text-xs text-muted-foreground font-normal">{currency}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </AccordionContent>
                        </AccordionItem>

                        {/* ── 2. Обов'язок подачі ──────────────────────────── */}
                        <AccordionItem value="filing" className="border rounded-lg overflow-hidden">
                            <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 [&[data-state=open]]:bg-muted/30">
                                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                    <FileText className="w-4 h-4 text-muted-foreground" />
                                    {t('wizard.summary.filingObligationTitle')}
                                </span>
                            </AccordionTrigger>
                            <AccordionContent className="px-4 pb-5 pt-2">
                                {/* Verdict summary */}
                                <div className="mb-4 p-3 rounded-lg bg-muted/30 border border-border/50">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Badge className="text-xs font-medium bg-slate-700/60 text-slate-200 border border-slate-600/50">
                                            {verdictLabel(obligations.verdict)}
                                        </Badge>
                                        {countryCode === 'PL' && mainPitForm && (
                                            <Badge variant="outline" className="text-xs font-mono">
                                                {mainPitForm}
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-sm text-muted-foreground">{getFilingRecommendationText(obligations.verdict)}</p>
                                </div>

                                {/* Reasons */}
                                {obligations.reasons.length > 0 && (
                                    <div className="mb-3">
                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                                            {t('wizard.summary.reasons')}
                                        </p>
                                        <ul className="space-y-1.5">
                                            {obligations.reasons.map((reason, i) => (
                                                <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                                                    <span className="text-muted-foreground/50 mt-0.5">•</span>
                                                    <span>{reason}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {/* Annexes */}
                                {obligations.annexes.length > 0 && (
                                    <p className="text-xs text-muted-foreground mt-3 pt-3 border-t border-border/40">
                                        {t('wizard.summary.suggestedForms') || 'Рекомендовані форми'}:{' '}
                                        <span className="font-medium text-foreground">{obligations.annexes.join(', ')}</span>
                                    </p>
                                )}
                            </AccordionContent>
                        </AccordionItem>

                        {/* ── 3. ДПО / DTT ────────────────────────────────── */}
                        {calc.dtt?.hasTreaty && (() => {
                            const dtt = calc.dtt!;

                            const outcomeColorMap: Record<string, string> = {
                                PAY_HOST_COUNTRY_ONLY:     'text-blue-400',
                                PAY_HOST_COUNTRY_CREDIT_UA:'text-amber-400',
                                PAY_UA_ONLY:               'text-green-400',
                                SPLIT_LIABILITY:           'text-orange-400',
                                CONSULT_SPECIALIST:        'text-red-400',
                                UNKNOWN:                   'text-muted-foreground',
                            };
                            const outcomeColor = outcomeColorMap[dtt.taxOutcome] ?? outcomeColorMap.UNKNOWN;
                            const outcomeLabel = t(`wizard.summary.dtt.outcome.${dtt.taxOutcome}`, { country: dtt.hostCountry })
                                || t('wizard.summary.dtt.outcome.UNKNOWN', { country: dtt.hostCountry });

                            return (
                                <AccordionItem value="dtt" className="border rounded-lg overflow-hidden">
                                    <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 [&[data-state=open]]:bg-muted/30">
                                        <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                            <Scale className="w-4 h-4 text-muted-foreground" />
                                            {t('wizard.summary.dttTitle')}
                                        </span>
                                    </AccordionTrigger>
                                    <AccordionContent className="px-4 pb-5 pt-2 space-y-4">

                                        {/* Treaty header */}
                                        <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                                            <p className="text-sm font-semibold text-foreground mb-1">
                                                {`Ukraine - ${dtt.treaty?.hostCountryName ?? dtt.hostCountry}`}
                                                {dtt.treaty?.inForceYear && (
                                                    <span className="text-xs font-normal text-muted-foreground ml-2">
                                                        ({t('wizard.summary.inForceSince')} {dtt.treaty.inForceYear})
                                                    </span>
                                                )}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {t('wizard.summary.dttScenarioLabel')}{' '}
                                                <span className="font-medium text-foreground">
                                                    {t(`wizard.summary.dtt.scenario.${dtt.scenario}`) || dtt.scenario}
                                                </span>
                                            </p>
                                        </div>

                                        {/* Tax outcome */}
                                        <div className="space-y-2">
                                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                                                {t('wizard.summary.dttOutcomeLabel')}
                                            </p>
                                            <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/20 border border-border/40">
                                                <Info className="w-4 h-4 shrink-0 mt-0.5 text-muted-foreground" />
                                                <div className="space-y-1">
                                                    <p className={`text-sm font-semibold ${outcomeColor}`}>{outcomeLabel}</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {t(`wizard.summary.dtt.relief.${dtt.ukraineRelieveMethod}`) || dtt.ukraineRelieveMethod}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {t('wizard.summary.dttDaysIn', { country: dtt.hostCountry })}{' '}
                                                        <span className={`font-medium ${dtt.daysInHostCountry >= 183 ? 'text-amber-400' : 'text-foreground'}`}>
                                                            {dtt.daysInHostCountry}
                                                            {' '}{dtt.daysInHostCountry >= 183 ? t('wizard.summary.dttDaysResident') : t('wizard.summary.dttDaysNonResident')}
                                                        </span>
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Art. 15 exception note */}
                                        {dtt.art15ExceptionPossible && (
                                            <div className="flex items-start gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-xs text-green-400">
                                                <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                                                <span>{t('wizard.summary.art15Note')}</span>
                                            </div>
                                        )}

                                        {/* Reasons */}
                                        {dtt.reasons.length > 0 && (
                                            <div className="space-y-1.5">
                                                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                                                    {t('wizard.summary.dttReasons')}
                                                </p>
                                                <ul className="space-y-1.5">
                                                    {dtt.reasons.map((r, i) => (
                                                        <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                                                            <span className="text-muted-foreground/40 mt-0.5 shrink-0">•</span>
                                                            <span>{r}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                        {/* Passive income withholding table */}
                                        {dtt.incomeAnalysis.length > 0 && (
                                            <div className="space-y-2">
                                                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                                                    {t('wizard.summary.dttPassiveWithholding')}
                                                </p>
                                                <div className="rounded-lg border border-border/50 overflow-hidden">
                                                    {dtt.incomeAnalysis.map((ia, i) => (
                                                        <div key={i} className="flex items-center justify-between px-3 py-2 text-xs border-b border-border/30 last:border-0">
                                                            <span className="text-muted-foreground">{ia.category}</span>
                                                            <div className="flex items-center gap-3 text-right">
                                                                <span className="text-muted-foreground/70">
                                                                    {t('wizard.summary.dttDomRate')} {ia.domesticWithholdingRate != null ? `${(ia.domesticWithholdingRate * 100).toFixed(0)}%` : '-'}
                                                                </span>
                                                                <span className="text-muted-foreground/70">
                                                                    {t('wizard.summary.dttTreatyRate')} {ia.treatyWithholdingRate != null ? `${(ia.treatyWithholdingRate * 100).toFixed(0)}%` : '-'}
                                                                </span>
                                                                {ia.potentialOverwithholding && (
                                                                    <Badge className="text-[10px] bg-amber-500/20 text-amber-400 border-amber-500/30">
                                                                        {t('wizard.summary.dttOverWithheld')}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Warnings */}
                                        {dtt.warnings.length > 0 && (
                                            <div className="space-y-1.5">
                                                {dtt.warnings.map((w, i) => (
                                                    <div key={i} className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
                                                        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                                                        <span>{w}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Professional advice notice */}
                                        {dtt.requiresProfessionalAdvice && (
                                            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">
                                                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                                                <span>{t('wizard.summary.dttProfessionalAdvice')}</span>
                                            </div>
                                        )}

                                    </AccordionContent>
                                </AccordionItem>
                            );
                        })()}

                        {/* ── 5. Статус резидентства ───────────────────────── */}
                        <AccordionItem value="residence" className="border rounded-lg overflow-hidden">
                            <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 [&[data-state=open]]:bg-muted/30">
                                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                    <MapPin className="w-4 h-4 text-muted-foreground" />
                                    {t('wizard.summary.residencyStatusTitle')}
                                </span>
                            </AccordionTrigger>
                            <AccordionContent className="px-4 pb-5 pt-2">
                                <div className="flex items-center gap-3 mb-3">
                                    <span className="text-lg font-bold text-foreground">{residenceLabel(residence.status)}</span>
                                    <Badge variant="outline" className="text-xs text-muted-foreground border-border">
                                        {residence.confidence}
                                    </Badge>
                                </div>
                                {residence.reasons.length > 0 && (
                                    <ul className="space-y-1.5">
                                        {residence.reasons.map((r, i) => (
                                            <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                                                <span className="text-muted-foreground/50 mt-0.5">•</span>
                                                <span>{r}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </AccordionContent>
                        </AccordionItem>

                        {/* ── 6. Вхідні дані ───────────────────────────────── */}
                        <AccordionItem value="inputs" className="border rounded-lg overflow-hidden">
                            <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 [&[data-state=open]]:bg-muted/30">
                                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                    <ClipboardList className="w-4 h-4 text-muted-foreground" />
                                    {t('wizard.summary.inputData')}
                                </span>
                            </AccordionTrigger>
                            <AccordionContent className="px-4 pb-5 pt-2">
                                <InputDataTables />
                            </AccordionContent>
                        </AccordionItem>

                    </Accordion>

                    {/* ══ ZONE 3: Footer ══════════════════════════════════════ */}
                    <div className="flex items-center justify-between gap-6 pt-3 pb-4">
                        <p className="text-xs text-muted-foreground whitespace-nowrap">
                            {t('wizard.summary.disclaimer') || 'Це автоматичний попередній розрахунок і не є офіційною податковою консультацією.'}
                        </p>
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                                {t('wizard.summary.downloadReport') || 'Завантажити'}
                            </span>
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="gap-1.5"
                                    onClick={() => downloadTaxReport(profile, calc, residence, obligations, currency)}
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    HTML
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="gap-1.5"
                                    onClick={() => printTaxReportAsPdf(profile, calc, residence, obligations, currency)}
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    PDF
                                </Button>
                            </div>
                        </div>
                    </div>

                </div>
            )}
        </div>
    );
};
