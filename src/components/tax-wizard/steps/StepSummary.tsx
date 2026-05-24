import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { useTheme } from '@/hooks/useTheme';
import { StepProps, StepId } from '@/lib/wizard/types';
import { Badge } from '@/components/ui/badge';
import { deriveFacts } from '@/lib/tax/facts';
import { getCountryTaxSystem } from '@/lib/tax/core/country-registry';
import { ObligationResult, ResidenceResult } from '@/lib/tax/types';
import { TaxCalculationResult } from '@/lib/tax/calculations';
import { Calculator, AlertCircle, Info, AlertTriangle, TrendingDown, FileText, MapPin, ClipboardList, Download, ChevronRight } from 'lucide-react';
import { calculateTax as calculateTaxBackend } from '@/api/declarations';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import { downloadBulgariaDeclarationDraft } from '@/lib/tax/exports/bgDeclarationDraft';
import { downloadTaxReport } from '@/lib/tax/exports/taxReportExport';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getCountryCurrency } from '@/lib/tax/core/country-registry';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

// ─── Static label maps ────────────────────────────────────────────────────────

function getFilingRecommendationText(verdict: string): string {
    if (verdict === 'MUST_FILE') {
        return 'Потрібно подати декларацію. Підстава: правила країни у вашому сценарії прямо вимагають подання.';
    }
    if (verdict === 'LIKELY_MUST_FILE') {
        return 'Ймовірно потрібно подати декларацію. Рекомендується подання або уточнення з податковим консультантом.';
    }
    if (verdict === 'LIKELY_NO_FILE') {
        return 'Ймовірно подавати декларацію не потрібно. Зазвичай це буває при відсутності місцевого доходу або повному утриманні податку роботодавцем.';
    }
    return 'Недостатньо даних для однозначного висновку. Перевірте кроки анкети або додайте відсутні дані.';
}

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
    credit:    { uk: 'Залік',       en: 'Credit' },
    payment:   { uk: 'Оплата',      en: 'Payment' },
    summary:   { uk: 'Підсумок',    en: 'Summary' },
};

// ─── Verdict / confidence badge helpers ───────────────────────────────────────

function verdictLabel(verdict: string): string {
    if (verdict === 'MUST_FILE')        return 'Потрібно подати';
    if (verdict === 'LIKELY_MUST_FILE') return 'Ймовірно треба подати';
    if (verdict === 'LIKELY_NO_FILE')   return 'Подавати не потрібно';
    return 'Невизначено';
}

function residenceLabel(status: string): string {
    if (status === 'RESIDENT')     return 'Резидент';
    if (status === 'NON_RESIDENT') return 'Нерезидент';
    return 'Невизначено';
}

function confidenceLabel(level: string): string {
    if (level === 'HIGH')   return 'Впевненість: висока';
    if (level === 'MEDIUM') return 'Впевненість: середня';
    if (level === 'LOW')    return 'Впевненість: низька';
    return level;
}

// ─── Component ────────────────────────────────────────────────────────────────

export const StepSummary: React.FC<StepProps> = ({ profile, onJump }) => {
    const { t, language } = useLanguage();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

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
    const [isCalculating, setIsCalculating] = useState(false);
    const [usingLocalFallback, setUsingLocalFallback] = useState(false);
    const [backendError, setBackendError] = useState<string | null>(null);

    useEffect(() => {
        const facts = deriveFacts(profile);
        const countryCode = profile.residencePeriods[0]?.country || 'BG';
        const taxSystem = getCountryTaxSystem(countryCode);
        const displayCurrency = getCountryCurrency(countryCode, profile.taxYear);
        const res = taxSystem.determineResidence(profile, facts);
        setResidence(res);
        setObligations(taxSystem.determineObligations(profile, facts, res));
        setCalc(taxSystem.calculateTax(profile));
        setCurrency(displayCurrency);
    }, [profile]);

    if (!residence || !obligations || !calc) {
        return <div className="p-8 text-center text-muted-foreground">{t('common.loading') || 'Підготовка даних...'}</div>;
    }

    const formatAmount = (value: number): string => {
        if (!Number.isFinite(value)) return '0.00';
        return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    const displayMultiplier = profile.residencePeriods[0]?.country === 'BG' && profile.taxYear >= 2026
        ? 1 / 1.95583
        : 1;
    const displayAmount = (value: number): number => value * displayMultiplier;

    const normalizedFinalTaxDue = Math.max(0, Number(((calc.finalTaxDue ?? calc.remainingTaxBGN ?? 0) + Number.EPSILON).toFixed(2)));
    const normalizedOverpayment = Math.max(0, Number(((calc.overpayment || 0) + Number.EPSILON).toFixed(2)));
    const breakdown = calc.breakdown || [];

    const formatPercent = (value?: number): string => {
        if (typeof value !== 'number' || !Number.isFinite(value)) return '';
        return `${(value * 100).toFixed(2)}%`;
    };

    const runCalculation = async () => {
        setIsCalculating(true);
        setUsingLocalFallback(false);
        setBackendError(null);
        const countryCode = profile.residencePeriods[0]?.country || 'BG';
        try {
            const backendResult = await calculateTaxBackend(profile, countryCode);
            setCalc(backendResult);
        } catch (err) {
            const taxSystem = getCountryTaxSystem(countryCode);
            setCalc(taxSystem.calculateTax(profile));
            setUsingLocalFallback(true);
            setBackendError(err instanceof Error ? err.message : 'Сервер недоступний');
        } finally {
            setIsCalculating(false);
            setShowResult(true);
        }
    };

    const onCalculate = () => { void runCalculation(); };
    const onRetryBackend = () => { void runCalculation(); };

    // ── Pre-calculation validation ─────────────────────────────────────────────
    type ValidationIssue = { stepId: StepId; label: string; description: string };
    const validationIssues: ValidationIssue[] = [];
    if (profile.incomes.length === 0) {
        validationIssues.push({
            stepId: 'income_intro',
            label: t('wizard.summary.validation.incomeSourceLabel') || 'Income Sources',
            description: t('wizard.summary.validation.incomeSourceDesc') || 'Select at least one income source to declare',
        });
    } else if (profile.incomes.every(i => !i.grossAmount || i.grossAmount === 0)) {
        validationIssues.push({
            stepId: 'income_list',
            label: t('wizard.summary.validation.incomeAmountLabel') || 'Income Amounts',
            description: t('wizard.summary.validation.incomeAmountDesc') || 'Enter a non-zero gross amount for at least one income source',
        });
    }
    const canCalculate = validationIssues.length === 0;

    const countryCode = profile.residencePeriods[0]?.country || 'BG';
    const mainPitForm = obligations.annexes.find(a => a === 'PIT-28' || a === 'PIT-36' || a === 'PIT-37');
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
                            <span className="font-mono text-foreground">{p.start} — {p.end}</span>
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
                <Table>
                    <TableBody>
                        {profile.incomes.length === 0 ? (
                            <TableRow>
                                <TableCell className="text-center text-muted-foreground py-4">{t('wizard.summary.noIncome') || 'Дохід не задекларовано.'}</TableCell>
                            </TableRow>
                        ) : profile.incomes.map((inc, i) => (
                            <TableRow key={i} className="hover:bg-transparent">
                                <TableCell className="py-2 text-sm text-muted-foreground">{translateCategory(inc.category)}</TableCell>
                                <TableCell className="py-2 text-sm text-muted-foreground">{inc.sourceCountry}</TableCell>
                                <TableCell className="py-2 text-sm text-right font-mono text-foreground font-medium">
                                    {(() => {
                                        const period = inc.period || 'YEAR';
                                        const months = period === 'MONTH' ? Math.min(12, Math.max(1, inc.monthsActive || 12)) : 1;
                                        const annualAmount = (inc.grossAmount || 0) * months;
                                        return (
                                            <div>
                                                <div>{annualAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} {inc.currency}</div>
                                                {period === 'MONTH' && (
                                                    <div className="text-[11px] text-muted-foreground font-normal">
                                                        {(inc.grossAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} × {months} {t('wizard.income.period.month') || 'міс.'}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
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

                        {/* Confirmation note — only shown when valid */}
                        {canCalculate && (
                            <div className="flex items-start gap-3 p-4 bg-muted/30 border rounded-md text-sm text-muted-foreground max-w-lg">
                                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-muted-foreground/60" />
                                <p>{t('wizard.summary.confirmData') || 'Натискаючи нижче, ви підтверджуєте, що введені дані повні для обраного періоду.'}</p>
                            </div>
                        )}

                        <Button
                            size="lg"
                            className="px-8 py-6 text-base font-medium"
                            onClick={onCalculate}
                            disabled={isCalculating || !canCalculate}
                        >
                            <Calculator className="w-5 h-5 mr-2" />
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
                                    {t('wizard.summary.taxOverpayment') || 'Переплата — можливе повернення від органу'}
                                </p>
                            ) : normalizedFinalTaxDue === 0 ? (
                                <p className="text-xs mt-1" style={{ color: isDark ? '#94a3b8' : 'rgba(15,23,42,0.50)' }}>
                                    {t('wizard.summary.noAdditionalTaxDue') || 'Додатковий податок відсутній'}
                                </p>
                            ) : calc.taxPaidBGN > 0 && normalizedFinalTaxDue > 0 ? (
                                <p className="text-xs mt-1" style={{ color: isDark ? '#94a3b8' : 'rgba(15,23,42,0.50)' }}>
                                    {language === 'uk' ? 'До самостійної оплати за декларацією' : 'Remaining to pay via declaration'}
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
                                    <span>{language === 'uk' ? 'Загальна сума податків' : 'Total tax calculated'}</span>
                                    <span className="font-mono">{formatAmount(displayAmount(calc.estimatedTaxBGN))} {currency}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs"
                                     style={{ color: isDark ? '#4ade80' : '#16a34a' }}>
                                    <span>{language === 'uk' ? 'Вже утримано / сплачено' : 'Already withheld / paid'}</span>
                                    <span className="font-mono">−{formatAmount(displayAmount(calc.taxPaidBGN))} {currency}</span>
                                </div>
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
                                    {language === 'uk' ? 'Деталі розрахунку' : 'Calculation Details'}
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
                                                    {t('wizard.summary.localFallbackTitle') || 'Локальний розрахунок — сервер недоступний'}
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

                                {/* Total gross income */}
                                <div className="mb-4 pb-4 border-b border-border/50">
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                                        {t('wizard.summary.incomeSummary') || 'Підсумок доходу'}
                                    </p>
                                    <div className="flex justify-between items-center">
                                        <span className="text-sm text-muted-foreground inline-flex items-center gap-1.5">
                                            {t('wizard.summary.totalGrossIncome') || 'Загальний брутто-дохід'}
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <button type="button" className="text-muted-foreground/50 hover:text-muted-foreground" aria-label="info">
                                                        <Info className="w-3.5 h-3.5" />
                                                    </button>
                                                </TooltipTrigger>
                                                <TooltipContent className="max-w-xs text-xs leading-relaxed">
                                                    {t('wizard.summary.totalGrossIncomeHelp') || 'Сумарний річний дохід до податків. Місячні суми перемножені на кількість місяців.'}
                                                </TooltipContent>
                                            </Tooltip>
                                        </span>
                                        <span className="font-mono font-semibold text-foreground">
                                            {formatAmount(displayAmount(calc.totalIncomeBGN))} <span className="text-xs text-muted-foreground font-normal">{currency}</span>
                                        </span>
                                    </div>
                                    {Object.keys(calc.currencyBreakdown).length > 1 && (
                                        <div className="mt-2 pl-3 border-l-2 border-border/40 space-y-1">
                                            {Object.entries(calc.currencyBreakdown).map(([curr, amount]) => (
                                                <div key={curr} className="flex justify-between text-xs text-muted-foreground">
                                                    <span>{curr}:</span>
                                                    <span className="font-mono">{formatAmount(displayAmount(amount))}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Taxable income + tax rate row */}
                                <div className="mb-4 pb-4 border-b border-border/50 space-y-2">
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                                        {t('wizard.summary.taxCalculation') || 'Розрахунок податку'}
                                    </p>
                                    <div className="flex justify-between items-center py-1.5 bg-muted/30 rounded px-3">
                                        <span className="text-sm font-medium text-foreground">{t('wizard.summary.taxableIncome') || 'Оподатковуваний дохід'}</span>
                                        <span className="font-mono font-semibold text-foreground">
                                            {formatAmount(displayAmount(calc.totalTaxableIncomeBGN))} <span className="text-xs text-muted-foreground font-normal">{currency}</span>
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center py-1.5 px-3">
                                        <span className="text-sm text-muted-foreground">
                                            {t('wizard.summary.incomeTax') || 'Податок на дохід'}
                                            <span className="text-xs text-muted-foreground/60 ml-1.5">{incomeTaxRateLabel}</span>
                                        </span>
                                        <span className="font-mono text-sm font-medium text-foreground">
                                            {formatAmount(displayAmount(calc.estimatedTaxBGN))} <span className="text-xs text-muted-foreground">{currency}</span>
                                        </span>
                                    </div>
                                    {calc.taxPaidBGN > 0 && (
                                        <div className="flex justify-between items-center py-1.5 bg-green-500/10 rounded px-3 border border-green-500/20">
                                            <span className="text-sm text-green-400 font-medium">{t('wizard.summary.taxAlreadyPaid') || 'Податок вже сплачено/утримано'}</span>
                                            <span className="font-mono text-sm font-semibold text-green-400">
                                                −{formatAmount(displayAmount(calc.taxPaidBGN))} <span className="text-xs">{currency}</span>
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Social contributions */}
                                {(calc.socialSecurityBGN > 0 || calc.healthInsuranceBGN > 0) && (
                                    <div className="mb-4 pb-4 border-b border-border/50">
                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                                            {t('wizard.summary.socialContributions') || 'Соціальні внески'}
                                        </p>
                                        <div className="space-y-2">
                                            {calc.socialSecurityBGN > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">
                                                        {countryCode === 'PL' ? 'ZUS (пенсійні/інвалідні)' : 'Соціальне страхування'}
                                                        <span className="text-xs text-muted-foreground/60 ml-1.5">{countryCode === 'PL' ? '11.26%' : '13.18%'}</span>
                                                    </span>
                                                    <span className="font-mono text-sm text-red-400 font-medium">
                                                        −{formatAmount(displayAmount(calc.socialSecurityBGN))} <span className="text-xs">{currency}</span>
                                                    </span>
                                                </div>
                                            )}
                                            {calc.healthInsuranceBGN > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">
                                                        {'Медичне страхування'}
                                                        <span className="text-xs text-muted-foreground/60 ml-1.5">{countryCode === 'PL' ? '9%' : '3.2%'}</span>
                                                    </span>
                                                    <span className="font-mono text-sm text-red-400 font-medium">
                                                        −{formatAmount(displayAmount(calc.healthInsuranceBGN))} <span className="text-xs">{currency}</span>
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Deductions */}
                                {calc.deductions && calc.deductions.total > 0 && (
                                    <div className="mb-4 pb-4 border-b border-border/50">
                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                                            {t('wizard.summary.totalDeductions') || 'Податкові пільги'}
                                        </p>
                                        <div className="space-y-2">
                                            {calc.deductions.children > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">{t('wizard.deductions.childrenTitle') || 'Пільга на дітей'}</span>
                                                    <span className="font-mono text-sm text-green-400 font-medium">−{formatAmount(displayAmount(calc.deductions.children))} <span className="text-xs">{currency}</span></span>
                                                </div>
                                            )}
                                            {calc.deductions.disability > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">{t('wizard.deductions.disabilityTitle') || 'Пільга з інвалідності'}</span>
                                                    <span className="font-mono text-sm text-green-400 font-medium">−{formatAmount(displayAmount(calc.deductions.disability))} <span className="text-xs">{currency}</span></span>
                                                </div>
                                            )}
                                            {calc.deductions.mortgage > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">{t('wizard.deductions.mortgageTitle') || 'Іпотечні відсотки'}</span>
                                                    <span className="font-mono text-sm text-green-400 font-medium">−{formatAmount(displayAmount(calc.deductions.mortgage))} <span className="text-xs">{currency}</span></span>
                                                </div>
                                            )}
                                            {calc.deductions.education > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">{t('wizard.deductions.educationTitle') || 'Витрати на навчання'}</span>
                                                    <span className="font-mono text-sm text-green-400 font-medium">−{formatAmount(displayAmount(calc.deductions.education))} <span className="text-xs">{currency}</span></span>
                                                </div>
                                            )}
                                            {calc.deductions.voluntary > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">{t('wizard.deductions.voluntaryTitle') || 'Добровільні внески'}</span>
                                                    <span className="font-mono text-sm text-green-400 font-medium">−{formatAmount(displayAmount(calc.deductions.voluntary))} <span className="text-xs">{currency}</span></span>
                                                </div>
                                            )}
                                            {calc.deductions.donations > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">{t('wizard.deductions.donationsTitle') || 'Благодійні пожертви'}</span>
                                                    <span className="font-mono text-sm text-green-400 font-medium">−{formatAmount(displayAmount(calc.deductions.donations))} <span className="text-xs">{currency}</span></span>
                                                </div>
                                            )}
                                            {calc.deductions.renovation > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">{t('wizard.deductions.renovationTitle') || 'Ремонт житла'}</span>
                                                    <span className="font-mono text-sm text-green-400 font-medium">−{formatAmount(displayAmount(calc.deductions.renovation))} <span className="text-xs">{currency}</span></span>
                                                </div>
                                            )}
                                            <div className="flex justify-between items-center py-1.5 bg-green-500/10 rounded px-3 border border-green-500/20 mt-1">
                                                <span className="text-sm font-semibold text-green-400">{language === 'uk' ? 'Разом пільги' : 'Total deductions'}</span>
                                                <span className="font-mono text-sm font-bold text-green-400">−{formatAmount(displayAmount(calc.deductions.total))} <span className="text-xs">{currency}</span></span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Special income taxes */}
                                {(calc.dividendTax > 0 || calc.rentTax > 0 || (calc.interestTax ?? 0) > 0 || (calc.propertySaleTax ?? 0) > 0) && (
                                    <div className="mb-2">
                                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                                            {t('wizard.summary.specialIncomeTaxes') || 'Податки на спеціальні доходи'}
                                        </p>
                                        <div className="space-y-2">
                                            {calc.dividendTax > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">
                                                        {t('wizard.summary.dividendTax') || 'Податок на дивіденди'}
                                                        <span className="text-xs text-muted-foreground/60 ml-1.5">{countryCode === 'PL' ? '19%' : '5%'}</span>
                                                    </span>
                                                    <span className="font-mono text-sm font-medium text-foreground">{formatAmount(displayAmount(calc.dividendTax))} <span className="text-xs text-muted-foreground">{currency}</span></span>
                                                </div>
                                            )}
                                            {calc.rentTax > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">
                                                        {t('wizard.summary.rentTax') || 'Податок на оренду'}
                                                        <span className="text-xs text-muted-foreground/60 ml-1.5">{countryCode === 'PL' ? `${((profile.lumpSumRate || 0.085) * 100).toFixed(1)}%` : '10%'}</span>
                                                    </span>
                                                    <span className="font-mono text-sm font-medium text-foreground">{formatAmount(displayAmount(calc.rentTax))} <span className="text-xs text-muted-foreground">{currency}</span></span>
                                                </div>
                                            )}
                                            {(calc.interestTax ?? 0) > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">
                                                        {t('wizard.summary.interestTax') || 'Податок на відсотки'}
                                                        <span className="text-xs text-muted-foreground/60 ml-1.5">{countryCode === 'PL' ? '19%' : '10%'}</span>
                                                    </span>
                                                    <span className="font-mono text-sm font-medium text-foreground">{formatAmount(displayAmount(calc.interestTax ?? 0))} <span className="text-xs text-muted-foreground">{currency}</span></span>
                                                </div>
                                            )}
                                            {(calc.propertySaleTax ?? 0) > 0 && (
                                                <div className="flex justify-between items-center py-1">
                                                    <span className="text-sm text-muted-foreground">
                                                        {t('wizard.summary.propertySaleTax') || 'Податок на продаж майна'}
                                                        <span className="text-xs text-muted-foreground/60 ml-1.5">{countryCode === 'PL' ? '19%' : '10%'}</span>
                                                    </span>
                                                    <span className="font-mono text-sm font-medium text-foreground">{formatAmount(displayAmount(calc.propertySaleTax ?? 0))} <span className="text-xs text-muted-foreground">{currency}</span></span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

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
                                    {language === 'uk' ? 'Обов\'язок подачі декларації' : 'Filing Obligation'}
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
                                            {language === 'uk' ? 'Підстави' : 'Reasons'}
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

                        {/* ── 3. Статус резидентства ───────────────────────── */}
                        <AccordionItem value="residence" className="border rounded-lg overflow-hidden">
                            <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 [&[data-state=open]]:bg-muted/30">
                                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                    <MapPin className="w-4 h-4 text-muted-foreground" />
                                    {language === 'uk' ? 'Статус резидентства' : 'Residency Status'}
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

                        {/* ── 4. Вхідні дані ───────────────────────────────── */}
                        <AccordionItem value="inputs" className="border rounded-lg overflow-hidden">
                            <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 [&[data-state=open]]:bg-muted/30">
                                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                    <ClipboardList className="w-4 h-4 text-muted-foreground" />
                                    {language === 'uk' ? 'Вхідні дані' : 'Input Data'}
                                </span>
                            </AccordionTrigger>
                            <AccordionContent className="px-4 pb-5 pt-2">
                                <InputDataTables />
                            </AccordionContent>
                        </AccordionItem>

                    </Accordion>

                    {/* ══ ZONE 3: Footer ══════════════════════════════════════ */}
                    <div className="flex flex-col items-center gap-3 pt-2 pb-4">
                        <p className="text-xs text-muted-foreground max-w-md text-center">
                            {t('wizard.summary.disclaimer') || 'Це автоматичний попередній розрахунок і не є офіційною податковою консультацією.'}
                        </p>
                        <Button
                            variant="outline"
                            size="sm"
                            className="gap-2"
                            onClick={() => downloadTaxReport(profile, calc, residence, obligations, currency)}
                        >
                            <Download className="w-4 h-4" />
                            {language === 'uk' ? 'Завантажити звіт' : 'Download Report'}
                        </Button>
                        {countryCode === 'BG' && (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="text-xs text-muted-foreground"
                                onClick={() => downloadBulgariaDeclarationDraft(profile, calc, residence, obligations, currency)}
                            >
                                {language === 'uk' ? 'Болгарська декларація (чернетка)' : 'Bulgaria Declaration Draft'}
                            </Button>
                        )}
                    </div>

                </div>
            )}
        </div>
    );
};
