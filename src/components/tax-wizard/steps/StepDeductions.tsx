import React from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { StepProps } from '@/lib/wizard/types';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getFopConfigForYear } from '@/lib/tax/countries/ua/config';

export const StepDeductions: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { t } = useLanguage();
    const countryCode = (profile.residencePeriods[0]?.country || 'BG').toUpperCase();
    const isUkraine = countryCode === 'UA';

    // Family Status step
    if (stepId === 'family_status') {
        const isPL = countryCode === 'PL';
        const childCount = profile.deductions?.children?.length ?? 0;
        const showSingleParentWarning =
            isPL && profile.filingMode === 'SINGLE_PARENT' && childCount === 0;
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.familyStatus.title') || 'Family Status'}</h3>
                    <p className="text-slate-600">
                        {t('wizard.familyStatus.subtitle') || 'Select your family status for tax calculation purposes.'}
                    </p>
                </div>

                {showSingleParentWarning && (
                    <Card className="p-4 border-2 border-amber-300 bg-amber-50">
                        <p className="text-sm text-amber-900 leading-relaxed">
                            {t('wizard.income.plSingleParentNoChildren') || 'Ви обрали статус одинокого батька, але не додали жодної дитини. Пільга не застосується — додайте дитину або змініть форму подачі.'}
                        </p>
                    </Card>
                )}

                <Card className="p-6">
                    <CardContent className="space-y-6 p-0">
                        <div className="space-y-3">
                            <Label className="text-base font-semibold">{t('wizard.familyStatus.filingMode') || 'Режим подання'}</Label>
                            <p className="text-sm text-muted-foreground mb-4">
                                {t('wizard.familyStatus.filingModeDesc') || 'Оберіть, чи подаєтеся ви індивідуально, чи разом з подружжям/утриманцями.'}
                            </p>
                            <div className="space-y-3">
                                {([
                                    { value: 'INDIVIDUAL', label: t('wizard.familyStatus.single') || 'Неодружений / Індивідуально', desc: t('wizard.familyStatus.singleDesc') || 'Подача як неодружена особа без утриманців.' },
                                    { value: 'JOINT_SPOUSE', label: t('wizard.familyStatus.married') || 'Одружений / Спільна подача', desc: t('wizard.familyStatus.marriedDesc') || 'Спільна подача з подружжям (може впливати на ставки та пільги).' },
                                    { value: 'SINGLE_PARENT', label: t('wizard.familyStatus.singleParent') || 'Одинокий батько/мати', desc: t('wizard.familyStatus.singleParentDesc') || 'Одинокий батько/мати з утримуваними дітьми (може мати додаткові пільги).' },
                                ] as const).map(option => {
                                    const isSelected = (profile.filingMode || 'INDIVIDUAL') === option.value;
                                    return (
                                        <div
                                            key={option.value}
                                            className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                            onClick={() => setProfile(prev => ({ ...prev, filingMode: option.value }))}
                                        >
                                            <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                                {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                            </div>
                                            <div className="flex-1">
                                                <p className="font-medium text-sm">{option.label}</p>
                                                <p className="text-xs text-muted-foreground mt-0.5">{option.desc}</p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="p-4 bg-blue-50 border-blue-200">
                    <div className="flex gap-3">
                        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-blue-900">
                            <p className="font-medium mb-1">{t('wizard.familyStatus.note') || 'Tax Impact'}</p>
                            <p>{t('wizard.familyStatus.noteText') || 'Your family status affects deductions, tax credits, and applicable tax brackets. Next, you can add information about dependents and spouse.'}</p>
                        </div>
                    </div>
                </Card>
            </div>
        );
    }

    if (stepId === 'deductions_intro') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <Card className="p-6 border-slate-200">
                    <CardContent className="space-y-3 p-0">
                        <h3 className="text-xl font-semibold text-slate-900">{t('wizard.deductions.overviewTitle') || 'Огляд розділу вирахувань та тригерів'}</h3>
                        <p className="text-sm text-slate-600">
                            {t('wizard.deductions.overviewDesc') || 'Далі кроки розділено: окремо кредити/активи, окремо ФОП (для України), окремо сімейний стан і податкові вирахування.'}
                        </p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // ── Step 1: ФОП yes/no ────────────────────────────────────────────────────
    if (stepId === 'deductions_fop') {
        if (!isUkraine) {
            return <div className="text-sm text-muted-foreground">{t('wizard.fop.notApplicable') || 'Цей крок не застосовується для обраної країни.'}</div>;
        }

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">
                        {t('wizard.fop.pageTitle') || 'ФОП / Підприємницька діяльність'}
                    </h3>
                    <p className="text-slate-600">
                        {t('wizard.fop.pageSubtitle') || 'Скажіть, чи зареєстровані ви як ФОП. Від цього залежить, які питання про доходи ми поставимо далі.'}
                    </p>
                </div>

                <Card className="p-6">
                    <CardContent className="space-y-3 p-0">
                        {([
                            {
                                value: 'NONE' as const,
                                label: t('wizard.fop.no') || 'Ні, я не є ФОП',
                                desc: t('wizard.fop.noDesc') || 'Далі запитаємо про джерела та суми доходів у звичайному режимі.'
                            },
                            {
                                value: 'FOP' as const,
                                label: t('wizard.fop.yes') || 'Так, я зареєстрований(а) як ФОП',
                                desc: t('wizard.fop.yesDesc') || 'Далі запитаємо групу та виручку. Кроки стандартного вводу доходів буде пропущено.'
                            },
                        ]).map(option => {
                            const isSelected = (profile.entrepreneurStatus || 'NONE') === option.value;
                            return (
                                <div
                                    key={option.value}
                                    className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                    onClick={() => setProfile(prev => ({ ...prev, entrepreneurStatus: option.value }))}
                                >
                                    <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                        {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-medium text-sm">{option.label}</p>
                                        <p className="text-xs text-muted-foreground mt-0.5">{option.desc}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>
            </div>
        );
    }

    // ── Step 2a: ФОП group + VAT ──────────────────────────────────────────────
    if (stepId === 'fop_group') {
        const fopGroup = profile.fopGroup || '3';
        const isGroup3 = fopGroup === '3';

        // Ліміти та ставки залежать від обраного податкового року
        const fopYearCfg = getFopConfigForYear(profile.taxYear);
        // Конфіг 2025 використовується для інформаційних підказок про майбутні ставки ВЗ
        const fopCfg2025 = getFopConfigForYear(2025);
        const fmt = (n: number) => n.toLocaleString('uk-UA');

        const fopGroupOptions: { value: '1' | '2' | '3' | 'GENERAL'; label: string; limits: string; rates: string; tooltip?: string }[] = [
            {
                value: '1',
                label: 'Група 1',
                limits: `Ліміт: ${fmt(fopYearCfg.group1.annualRevenueLimit)} грн/рік (167 × мін. зарплата ${profile.taxYear} р.)`,
                rates: `Фіксовано: ${fopYearCfg.group1.singleTaxMonthly} грн/міс єдиний податок` +
                       (fopYearCfg.group1.militaryLevyMonthly > 0
                           ? ` + ${fopYearCfg.group1.militaryLevyMonthly} грн/міс військовий збір (з 2025)`
                           : ' (без ВЗ до 2025)'),
                tooltip: (() => {
                    const ml1 = fopYearCfg.group1.militaryLevyMonthly;
                    const mlNote = ml1 > 0
                        ? ` Військовий збір — фіксовано ${ml1} грн/міс (10% мін. зарплати), нараховується незалежно від доходу.`
                        : ` З 2025 р. додається фіксований військовий збір ${fopCfg2025.group1.militaryLevyMonthly} грн/міс (10% мін. зарплати).`;
                    return `Найпростіша група для дрібних підприємців. Дозволені види діяльності: роздрібна торгівля на ринках та побутові послуги населенню (перелік обмежений ст. 291.4 ПКУ). Не можна обслуговувати юридичних осіб або ФОП. Єдиний податок — фіксована сума (до 10% мін. зарплати/міс). ЄСВ — мінімальний (обов'язково).${mlNote}`;
                })()
            },
            {
                value: '2',
                label: 'Група 2',
                limits: `Ліміт: ${fmt(fopYearCfg.group2.annualRevenueLimit)} грн/рік (834 × мін. зарплата ${profile.taxYear} р.)`,
                rates: `Фіксовано: ${fopYearCfg.group2.singleTaxMonthly} грн/міс єдиний податок` +
                       (fopYearCfg.group2.militaryLevyMonthly > 0
                           ? ` + ${fopYearCfg.group2.militaryLevyMonthly} грн/міс військовий збір (з 2025)`
                           : ' (без ВЗ до 2025)'),
                tooltip: (() => {
                    const ml2 = fopYearCfg.group2.militaryLevyMonthly;
                    const mlNote = ml2 > 0
                        ? ` Військовий збір — фіксовано ${ml2} грн/міс (10% мін. зарплати), нараховується незалежно від доходу.`
                        : ` З 2025 р. додається фіксований військовий збір ${fopCfg2025.group2.militaryLevyMonthly} грн/міс (10% мін. зарплати).`;
                    return `Підходить для надання послуг іншим ФОП та фізичним особам, а також для виробництва/продажу товарів. Не можна надавати послуги юридичним особам — загальносистемникам (крім платників єдиного податку). Єдиний податок — фіксований (до 20% мін. зарплати/міс). ЄСВ — мінімальний (обов'язково).${mlNote}`;
                })()
            },
            {
                value: '3',
                label: 'Група 3',
                limits: `Ліміт: ${fmt(fopYearCfg.group3.annualRevenueLimit)} грн/рік (1167 × мін. зарплата ${profile.taxYear} р.)`,
                rates: profile.fopVatRegistered
                    ? '3% від виручки (платник ПДВ) + 1% військового збору'
                    : '5% від виручки + 1% військового збору',
                tooltip: (() => {
                    const vzNote = profile.taxYear >= 2025
                        ? ' Додатково 1% військового збору від усієї виручки (Закон № 4015-IX).'
                        : profile.taxYear === 2024
                            ? ' З 01.08.2024 — додатково 1% військового збору від виручки (пропорційно за 5 місяців).'
                            : ' До 2024 р. — без військового збору.';
                    return `Найгнучкіша група єдиного податку — немає обмежень на коло клієнтів (можна працювати з будь-якими юрособами та ФОП). Ставка: 5% від виручки (без ПДВ) або 3% + реєстрація платником ПДВ.${vzNote} ЄСВ — мінімальний (обов'язково). При перевищенні ліміту доходу підприємець зобов'язаний перейти на загальну систему з 1-го числа місяця, наступного за кварталом перевищення (ст. 293.8 ПКУ).`;
                })()
            },
            {
                value: 'GENERAL',
                label: 'Загальна система',
                limits: 'Ліміт доходу — не встановлено',
                rates: (() => {
                    // ВЗ для ФОП загальна система: до 2024 — 0%, 2024 — 1.5% (з 01.08.2024), 2025+ — 5%
                    const generalMlPct = profile.taxYear >= 2025 ? 5 : profile.taxYear === 2024 ? 1.5 : 0;
                    return generalMlPct > 0
                        ? `18% ПДФО + ${generalMlPct}% військового збору від чистого прибутку (доходи − витрати)`
                        : '18% ПДФО від чистого прибутку (доходи − витрати), без ВЗ';
                })(),
                tooltip: (() => {
                    const generalMlPct = profile.taxYear >= 2025 ? 5 : profile.taxYear === 2024 ? 1.5 : 0;
                    const mlNote = generalMlPct > 0
                        ? `${generalMlPct}% військового збору`
                        : 'без військового збору (введено з серпня 2024)';
                    return `Ви залишаєтесь зареєстрованим підприємцем, але замість єдиного податку платите 18% ПДФО + ${mlNote} — і лише з чистого прибутку (виручка мінус документально підтверджені витрати). Якщо витрати великі (обладнання, оренда, зарплати) — це вигідніше, ніж 5% групи 3 від усієї виручки. Обирають також при перевищенні ліміту групи 3 або якщо клієнти потребують повної бухгалтерії.`;
                })()
            }
        ];

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">
                        {t('wizard.fop.groupTitle') || 'Група ФОП'}
                    </h3>
                    <p className="text-slate-600">
                        {t('wizard.fop.groupSubtitle') || 'Оберіть групу єдиного податку або загальну систему. Ставки та ліміти вказані для 2025 року.'}
                    </p>
                </div>

                <Card className="p-6">
                    <CardContent className="space-y-3 p-0">
                        {fopGroupOptions.map(option => {
                            const isSelected = fopGroup === option.value;
                            return (
                                <div
                                    key={option.value}
                                    className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                    onClick={() => setProfile(prev => ({ ...prev, fopGroup: option.value }))}
                                >
                                    <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                        {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-1.5">
                                            <p className="font-medium text-sm">{option.label}</p>
                                            {option.tooltip && (
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <button
                                                            type="button"
                                                            className="text-muted-foreground hover:text-foreground transition-colors"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            <Info className="w-3.5 h-3.5" />
                                                        </button>
                                                    </TooltipTrigger>
                                                    <TooltipContent className="max-w-sm text-xs leading-relaxed" side="right">
                                                        {option.tooltip}
                                                    </TooltipContent>
                                                </Tooltip>
                                            )}
                                        </div>
                                        <p className="text-xs font-medium text-slate-700 mt-0.5">{option.limits}</p>
                                        <p className="text-xs text-muted-foreground mt-0.5">{option.rates}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>

                {/* VAT toggle - only for Group 3 */}
                {isGroup3 && (
                    <Card className="p-6">
                        <CardContent className="p-0">
                            <div className="flex items-center justify-between">
                                <div className="space-y-0.5">
                                    <Label className="text-base font-semibold">
                                        {t('wizard.fop.vat') || 'Платник ПДВ'}
                                    </Label>
                                    <p className="text-sm text-muted-foreground">
                                        {t('wizard.fop.vatDesc') || 'Ставка єдиного податку знижується з 5% до 3%, але потрібна реєстрація платником ПДВ і щомісячна звітність.'}
                                    </p>
                                </div>
                                <Switch
                                    checked={profile.fopVatRegistered || false}
                                    onCheckedChange={(checked) => setProfile(prev => ({ ...prev, fopVatRegistered: checked }))}
                                />
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        );
    }

    // ── Step 2b: ФОП financials (revenue / expenses / USC) ────────────────────
    if (stepId === 'fop_financials') {
        const fopGroup = profile.fopGroup || '3';
        const isGeneralSystem = fopGroup === 'GENERAL';

        // Revenue limits per FOP group — залежать від обраного податкового року
        const fopYearCfgFin = getFopConfigForYear(profile.taxYear);
        const fopRevenueLimits: Record<string, number | null> = {
            '1': fopYearCfgFin.group1.annualRevenueLimit,
            '2': fopYearCfgFin.group2.annualRevenueLimit,
            '3': fopYearCfgFin.group3.annualRevenueLimit,
            'GENERAL': null,
        };
        const fopLimit = fopRevenueLimits[fopGroup];
        const fopRevenue = profile.fopAnnualRevenue ?? 0;
        const fopOverLimit = fopLimit !== null && fopRevenue > fopLimit;

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">
                        {t('wizard.fop.financialsTitle') || 'Доходи та внески ФОП'}
                    </h3>
                    <p className="text-slate-600">
                        {isGeneralSystem
                            ? (t('wizard.fop.financialsSubtitleGeneral') || 'Для загальної системи вкажіть виручку та підтверджені витрати - податок рахується з чистого прибутку.')
                            : (t('wizard.fop.financialsSubtitle') || 'Вкажіть річний оборот і фактично сплачений ЄСВ. Єдиний податок та військовий збір порахуємо автоматично.')}
                    </p>
                </div>

                <Card className="p-6">
                    <CardContent className="space-y-6 p-0">
                        {/* Annual revenue */}
                        <div className="space-y-2">
                            <Label htmlFor="fop-revenue" className="text-sm font-semibold">
                                {isGeneralSystem
                                    ? (t('wizard.fop.grossRevenue') || 'Річна виручка (до вирахування витрат)')
                                    : (t('wizard.fop.annualRevenue') || 'Річний оборот ФОП (виручка)')}
                            </Label>
                            <div className="flex gap-2">
                                <Select
                                    value={profile.fopCurrency || 'UAH'}
                                    onValueChange={(val) => setProfile(prev => ({ ...prev, fopCurrency: val }))}
                                >
                                    <SelectTrigger className="w-24 h-10 shrink-0">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {['UAH', 'EUR', 'USD', 'GBP', 'PLN', 'BGN'].map(c => (
                                            <SelectItem key={c} value={c}>{c}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Input
                                    id="fop-revenue"
                                    type="number"
                                    min="0"
                                    placeholder="0"
                                    className="h-10 flex-1"
                                    value={profile.fopAnnualRevenue ?? ''}
                                    onChange={(e) => setProfile(prev => ({ ...prev, fopAnnualRevenue: parseFloat(e.target.value) || 0 }))}
                                />
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {isGeneralSystem
                                    ? (t('wizard.fop.grossRevenueHint') || 'Усі надходження від діяльності до вирахування будь-яких витрат.')
                                    : (t('wizard.fop.annualRevenueHint') || 'Сума всіх надходжень від підприємницької діяльності за рік.')}
                            </p>

                            {/* Live limit warning for groups 1/2/3 */}
                            {fopOverLimit && fopLimit && (
                                <div className="flex items-start gap-3 px-4 py-3 rounded-lg border-2 border-destructive bg-destructive/10 mt-2">
                                    <span className="text-destructive text-base shrink-0">⛔</span>
                                    <div className="space-y-1">
                                        <p className="text-sm font-semibold text-destructive">
                                            Перевищено ліміт виручки для групи {fopGroup}
                                        </p>
                                        <p className="text-xs text-destructive/80">
                                            Ліміт {fopGroup} групи: <strong>{fopLimit.toLocaleString('uk-UA')} грн/рік</strong>.{' '}
                                            Задекларовано: {fopRevenue.toLocaleString('uk-UA')} грн (+{(fopRevenue - fopLimit).toLocaleString('uk-UA')} грн понад ліміт).
                                        </p>
                                        <p className="text-xs text-destructive/80">
                                            При перевищенні ліміту ФОП зобов'язаний{' '}
                                            {fopGroup === '1' || fopGroup === '2'
                                                ? `перейти до групи ${+fopGroup + 1} або на загальну систему з 1-го числа наступного місяця після перевищення (ПКУ ст. 293.8).`
                                                : (() => {
                                                    const overLimitMlPct = profile.taxYear >= 2025 ? 5 : profile.taxYear === 2024 ? 1.5 : 0;
                                                    const mlText = overLimitMlPct > 0 ? ` + ВЗ ${overLimitMlPct}%` : '';
                                                    return `перейти на загальну систему оподаткування з 1-го числа наступного місяця після перевищення (ПКУ ст. 293.8). Сума понад ліміт оподатковується ПДФО 18%${mlText}.`;
                                                })()}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Expenses - General system only */}
                        {isGeneralSystem && (
                            <div className="space-y-2">
                                <Label htmlFor="fop-expenses" className="text-sm font-semibold">
                                    {t('wizard.fop.annualExpenses') || 'Підтверджені витрати за рік, грн'}
                                </Label>
                                <Input
                                    id="fop-expenses"
                                    type="number"
                                    min="0"
                                    placeholder="0"
                                    value={profile.fopAnnualExpenses ?? ''}
                                    onChange={(e) => setProfile(prev => ({ ...prev, fopAnnualExpenses: parseFloat(e.target.value) || 0 }))}
                                />
                                <p className="text-xs text-muted-foreground">
                                    {t('wizard.fop.annualExpensesHint') || 'Документально підтверджені витрати, пов\'язані з діяльністю. Чистий прибуток = виручка − витрати.'}
                                </p>
                            </div>
                        )}

                        {/* USC (ЄСВ) override — динамічно по роках */}
                        {(() => {
                            const FOP_MIN_WAGE_USC: Record<number, number> = { 2022: 6500, 2023: 6700, 2024: 7100, 2025: 8000, 2026: 8647 };
                            const minWageUsc = FOP_MIN_WAGE_USC[profile.taxYear] ?? 8000;
                            const uscMonthly = Math.round(minWageUsc * 0.22 * 100) / 100;
                            const uscAnnual  = Math.round(uscMonthly * 12 * 100) / 100;
                            const fmtUAH = (n: number) => n.toLocaleString('uk-UA', { maximumFractionDigits: 2 });
                            const isMandatory = profile.taxYear >= 2024;
                            return (
                                <div className="space-y-2">
                                    <Label htmlFor="fop-usc" className="text-sm font-semibold flex items-center gap-1.5">
                                        {t('wizard.fop.uscActual') || 'Фактично сплачений ЄСВ за рік, грн'}
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <button type="button" className="text-slate-400 hover:text-slate-600">
                                                    <Info className="w-3.5 h-3.5" />
                                                </button>
                                            </TooltipTrigger>
                                            <TooltipContent className="max-w-xs text-xs leading-relaxed">
                                                {isMandatory
                                                    ? `Мінімум ЄСВ ${profile.taxYear} р.: 22% × ${fmtUAH(minWageUsc)} грн (мін. зарплата) = ${fmtUAH(uscMonthly)} грн/міс = ${fmtUAH(uscAnnual)} грн/рік. Якщо залишити порожнім — порахуємо мінімум автоматично.`
                                                    : `У ${profile.taxYear} р. ФОП міг не сплачувати ЄСВ (пільга діяла до 2024). Вкажіть фактично сплачену суму або залиште 0.`}
                                            </TooltipContent>
                                        </Tooltip>
                                    </Label>
                                    <Input
                                        id="fop-usc"
                                        type="number"
                                        min="0"
                                        placeholder={isMandatory ? `${fmtUAH(uscAnnual)} (мінімум за ${profile.taxYear} р.)` : '0'}
                                        value={profile.fopUscActual ?? ''}
                                        onChange={(e) => {
                                            const val = e.target.value === '' ? undefined : parseFloat(e.target.value) || 0;
                                            setProfile(prev => ({ ...prev, fopUscActual: val }));
                                        }}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {isMandatory
                                            ? t('wizard.deductions.fopUscMandatory', { amount: fmtUAH(uscAnnual) })
                                            : t('wizard.fop.uscHint') || 'Необов\'язково. Залиште порожнім, щоб використати мінімальне нарахування.'}
                                    </p>
                                </div>
                            );
                        })()}
                    </CardContent>
                </Card>

                <Card className="p-4 bg-blue-50 border-blue-200">
                    <div className="flex gap-3">
                        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-blue-900">
                            {t('wizard.fop.financialsNote') || 'Єдиний податок, військовий збір та ЄСВ будуть розраховані та показані окремими рядками у підсумку.'}
                        </p>
                    </div>
                </Card>
            </div>
        );
    }

    return <div>Deductions Step Logic Error</div>;
};
