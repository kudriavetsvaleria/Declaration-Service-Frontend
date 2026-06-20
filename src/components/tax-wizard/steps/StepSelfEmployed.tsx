import React from 'react';
import { StepProps } from '@/lib/wizard/types';
import { useLanguage } from '@/i18n/LanguageContext';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { TaxProfile } from '@/lib/tax/types';

// ── Country config ────────────────────────────────────────────────────────────

type SEStatus = NonNullable<TaxProfile['selfEmployedStatus']>;

interface SEOption {
    value: SEStatus;
    label: string;
    limits: string;
    rates: string;
    tooltip?: string;
}

interface CountrySEConfig {
    gateTitle: string;
    gateSubtitle: string;
    noneLabel: string;
    noneDesc: string;
    options: SEOption[];
    financialsTitle: string;
    financialsSubtitle: string;
    currency: string;
    revenueLabel: string;
    expensesLabel: string;
    stdExpensePct: number;
    showActivityType?: boolean;
    notes: string[];
}

const COUNTRY_SE_CONFIGS: Record<string, CountrySEConfig> = {
    BG: {
        gateTitle: 'Самозайнятість у Болгарії',
        gateSubtitle: 'Скажіть, чи зареєстровані ви як самозайнятий підприємець у Болгарії. Від цього залежить, які питання про доходи ми поставимо далі.',
        noneLabel: 'Ні, я не є самозайнятим',
        noneDesc: 'Далі запитаємо про джерела та суми доходів у звичайному режимі.',
        options: [
            {
                value: 'SVOBODNA_PRAKTIKA',
                label: 'Свободна практика',
                limits: 'Без ліміту доходу. Стандарт: 25% відрахування витрат (Art. 29 ЗДДФЛ).',
                rates: 'ПДФО 10% від бази + соціальні внески ~30.7% (ДОО+ДЗПО+НЗО+ТЗПБ)',
                tooltip: 'Найпоширений статус для IT-фрілансерів, консультантів, юристів, лікарів. Реєструєтесь у НАП (податкова Болгарії). Сплачуєте ПДФО 10% від доходу після 25% відрахування витрат. Соціальні внески (~30.7%) - на задекларований місячний дохід між мінімальним (1 041 BGN у 2025) та максимальним (4 035 BGN) порогом.',
            },
            {
                value: 'ET_BG',
                label: 'ЕТ (Едноличен търговец)',
                limits: 'Окрема юридична особа. Потребує реєстрації в Агенції з реєстрації.',
                rates: 'ПДФО 15% від бази + соціальні внески ~30.7% (ті самі, що Свободна практика)',
                tooltip: 'Одноосібний торговець - болгарський аналог повної реєстрації бізнесу. Підходить для тих, хто укладає договори від імені бізнесу або має складнішу бухгалтерію. Ставка ПДФО - 15% (Закон за данъците върху доходите). Соціальні внески ті самі, що для Свободна практика.',
            },
        ],
        financialsTitle: 'Доходи та витрати (Болгарія)',
        financialsSubtitle: 'Вкажіть річний дохід від підприємницької діяльності та спосіб обліку витрат.',
        currency: 'BGN',
        revenueLabel: 'Річний дохід (виторг), BGN',
        expensesLabel: 'Фактичні підтверджені витрати, BGN',
        stdExpensePct: 0.25,
        notes: [
            'Стандартне 25% відрахування витрат (Art. 29 ЗДДФЛ) - без документів, автоматично.',
            'Соціальні внески сплачуються на місячну базу між мінімумом (≈ 1 041 BGN у 2025) та максимумом (≈ 4 035 BGN).',
        ],
    },
    PL: {
        gateTitle: 'JDG / Самозайнятість у Польщі',
        gateSubtitle: 'Скажіть, чи зареєстровані ви як JDG (Jednoosobowa działalność gospodarcza) - індивідуальна підприємницька діяльність у Польщі.',
        noneLabel: 'Ні, я не є підприємцем (JDG)',
        noneDesc: 'Далі запитаємо про джерела та суми доходів у звичайному режимі.',
        options: [
            {
                value: 'JDG',
                label: 'JDG - Jednoosobowa działalność gospodarcza',
                limits: 'Без ліміту доходу. Обов\'язкова реєстрація в CEIDG та сплата ZUS.',
                rates: 'Оподаткування: прогресивний 12/32%, лінійний 19% або ryczałt (залежить від обраного режиму). ZUS ~1 800–3 000+ PLN/міс.',
                tooltip: 'Найпоширена форма ведення бізнесу у Польщі. Після реєстрації в CEIDG можна обрати режим оподаткування: прогресивний (12%/32%), лінійний (19%) або ryczałt (спрощений). ZUS (соціальні та медичні внески) є обов\'язковими незалежно від доходу. Для нових підприємців - pełna ulga (6 міс без ZUS) або mały ZUS.',
            },
        ],
        financialsTitle: 'Доходи JDG (Польща)',
        financialsSubtitle: 'Вкажіть річний виторг. Режим оподаткування та ZUS розраховуються на основі обраного на попередньому кроці режиму.',
        currency: 'PLN',
        revenueLabel: 'Річний виторг (przychód), PLN',
        expensesLabel: 'Річні витрати (koszty uzyskania), PLN',
        stdExpensePct: 0.20,
        notes: [
            'Режим оподаткування (прогресивний / лінійний / ryczałt) вже обрано на кроці "Клас і режим".',
            'ZUS-внески (~800–1 500 PLN/міс соціальні + ~314 PLN здоров\'я у 2025) розраховуються автоматично.',
        ],
    },
    DE: {
        gateTitle: 'Selbständigkeit in Deutschland',
        gateSubtitle: 'Скажіть, чи ведете ви самостійну підприємницьку діяльність у Німеччині.',
        noneLabel: 'Ні, я найманий працівник або не маю підприємницького доходу',
        noneDesc: 'Далі запитаємо про джерела та суми доходів у звичайному режимі.',
        options: [
            {
                value: 'FREIBERUFLER',
                label: 'Freiberufler (вільна професія)',
                limits: 'Kleinunternehmer: звільнення від ПДВ при доході < 25 000 EUR/рік (з 2025).',
                rates: 'Einkommensteuer прогресивний 0–45% + Solidaritätszuschlag. Немає Gewerbesteuer. GKV (медичне) ~18.3%.',
                tooltip: 'IT-спеціалісти, дизайнери, перекладачі, журналісти, лікарі, адвокати, архітектори. Реєстрація через Finanzamt (податкова). Немає торгового податку (Gewerbesteuer). Медичне страхування (GKV або PKV) - самостійно. Пенсійне страхування - переважно добровільне для вільних професій.',
            },
            {
                value: 'GEWERBETREIBENDER',
                label: 'Gewerbetreibender (комерційна діяльність)',
                limits: 'Обов\'язкова реєстрація Gewerbe. Gewerbesteuer: Freibetrag 24 500 EUR.',
                rates: 'Einkommensteuer прогресивний + Gewerbesteuer ефективно ~12–17%. Gewerbesteuer зараховується в Einkommensteuer.',
                tooltip: 'Торгівля, виробництво, ресторан, сервіс. На відміну від Freiberufler, потрібна реєстрація Gewerbeamt. Gewerbesteuer: 3.5% × Hebesatz (зазвичай 300–400%) від прибутку понад 24 500 EUR. Значна частина Gewerbesteuer зараховується в Einkommensteuer (§35 EStG), тому фактичне подвійне навантаження невелике.',
            },
        ],
        financialsTitle: 'Доходи від самозайнятості (Німеччина)',
        financialsSubtitle: 'Вкажіть річний виторг. Einkommensteuer та GKV розраховуються автоматично.',
        currency: 'EUR',
        revenueLabel: 'Річний виторг (Einnahmen), EUR',
        expensesLabel: 'Витрати (Betriebsausgaben), EUR',
        stdExpensePct: 0.25,
        notes: [
            'Стандарт 25% - оцінка витрат без документів. Введіть фактичні витрати для точного розрахунку.',
            'GKV (медичне + догляд): ~18.3% на дохід до ~66 150 EUR/рік. PKV (приватне страхування) може бути дешевшим при вищих доходах.',
            'Solidaritätszuschlag (5.5%): сплачується лише при Einkommensteuer > 17 543 EUR.',
        ],
    },
    FR: {
        gateTitle: 'Auto-entrepreneur / Micro-entrepreneur (France)',
        gateSubtitle: 'Скажіть, чи зареєстровані ви як auto-entrepreneur (micro-entrepreneur) у Франції.',
        noneLabel: 'Ні, я найманий працівник або маю іншу форму підприємництва',
        noneDesc: 'Далі запитаємо про джерела та суми доходів у звичайному режимі.',
        options: [
            {
                value: 'MICRO_ENTREPRENEUR',
                label: 'Auto-entrepreneur / Micro-entrepreneur',
                limits: 'Ліміт: 188 700 EUR (торгівля) / 77 700 EUR (послуги/ліберальна професія) на рік.',
                rates: 'Cotisations sociales: 12.3% (торгівля) або 21.2% (послуги/ліберальна). PIT: abattement 71/50/34% + прогресивний IR.',
                tooltip: 'Найпростіший режим для фрілансерів та малого бізнесу у Франції. Реєстрація онлайн через INPI. Cotisations sociales сплачуються щоквартально від виторгу. Податок на доходи (IR) розраховується після abattement (зменшення): 71% для торгівлі, 50% для послуг, 34% для ліберальних професій (BNC).',
            },
        ],
        financialsTitle: 'Доходи мікропідприємця (Франція)',
        financialsSubtitle: 'Вкажіть тип діяльності та річний виторг (chiffre d\'affaires).',
        currency: 'EUR',
        revenueLabel: 'Chiffre d\'affaires (річний виторг), EUR',
        expensesLabel: 'Витрати (не потрібні - є abattement)',
        stdExpensePct: 0.50,
        showActivityType: true,
        notes: [
            'Abattement (відрахування витрат) застосовується автоматично: 71% торгівля, 50% послуги, 34% ліберальна професія.',
            'Cotisations sociales включають пенсійні, медичні, материнські та інші внески - сплачуються на виторг.',
        ],
    },
    ES: {
        gateTitle: 'Autónomo en España',
        gateSubtitle: 'Скажіть, чи зареєстровані ви як autónomo (самозайнята особа) в Іспанії.',
        noneLabel: 'Ні, я найманий працівник або не веду підприємницьку діяльність',
        noneDesc: 'Далі запитаємо про джерела та суми доходів у звичайному режимі.',
        options: [
            {
                value: 'AUTONOMO',
                label: 'Autónomo (RETA)',
                limits: 'Обов\'язкова реєстрація в RETA (Régimen Especial de Trabajadores Autónomos) у Seguridad Social.',
                rates: 'Cuota autónomos: 200–500 EUR/міс (прогресивна, залежить від доходу). IRPF прогресивний 19–47%.',
                tooltip: 'Самозайнята особа в Іспанії. Cuota de autónomos - щомісячний внесок до соціального страхування, розмір якого залежить від чистого доходу (2024: від 200 EUR/міс при доході < 670 EUR/міс до 500 EUR/міс при доході > 3 190 EUR/міс). Cuota вираховується з бази IRPF. Сплата IRPF - щоквартально (modelo 130).',
            },
        ],
        financialsTitle: 'Доходи autónomo (Іспанія)',
        financialsSubtitle: 'Вкажіть річний виторг. Cuota de autónomos та IRPF розраховуються автоматично.',
        currency: 'EUR',
        revenueLabel: 'Річний виторг (ingresos brutos), EUR',
        expensesLabel: 'Річні витрати (gastos deducibles), EUR',
        stdExpensePct: 0.05,
        showActivityType: true,
        notes: [
            'Cuota de autónomos вираховується з бази IRPF - це зменшує оподатковуваний дохід.',
            'Estimación directa simplificada: 5% forfait на дрібні документально непідтверджені витрати.',
            'Cuota в 2024: 200 EUR/міс (дохід < 670 EUR) → 500 EUR/міс (дохід > 3 190 EUR).',
        ],
    },
};

// ── Component ─────────────────────────────────────────────────────────────────

export const StepSelfEmployed: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { t } = useLanguage();
    const tr = (key: string, fallback: string): string => {
        const v = t(key);
        return !v || v === key ? fallback : v;
    };
    const countryCode = profile.residencePeriods[0]?.country || 'BG';
    const config = COUNTRY_SE_CONFIGS[countryCode];

    if (!config) {
        return (
            <div className="text-sm text-muted-foreground p-4">
                {t('wizard.selfEmployed.notApplicable') || 'Самозайнятість для цієї країни поки не підтримується.'}
            </div>
        );
    }

    const currentStatus = profile.selfEmployedStatus || 'NONE';
    const isSelfEmployed = currentStatus !== 'NONE';

    // ── Gate step ─────────────────────────────────────────────────────────────
    if (stepId === 'selfemployed_gate') {
        const allOptions: Array<{ value: SEStatus | 'NONE'; label: string; desc: string; tooltip?: string }> = [
            { value: 'NONE', label: config.noneLabel, desc: config.noneDesc },
            ...config.options.map(o => ({ value: o.value, label: o.label, desc: `${o.limits} ${o.rates}`, tooltip: o.tooltip })),
        ];

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 dark:border-slate-700 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
                        {config.gateTitle}
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400">
                        {config.gateSubtitle}
                    </p>
                </div>

                <Card className="p-6">
                    <CardContent className="space-y-3 p-0">
                        {allOptions.map(option => {
                            const isSelected = currentStatus === option.value;
                            return (
                                <div
                                    key={option.value}
                                    className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                                        isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
                                    }`}
                                    onClick={() => setProfile(prev => ({ ...prev, selfEmployedStatus: option.value as TaxProfile['selfEmployedStatus'] }))}
                                >
                                    <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                        isSelected ? 'border-primary' : 'border-muted-foreground'
                                    }`}>
                                        {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-1.5 flex-wrap">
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
                                        {option.value !== 'NONE' && (
                                            <>
                                                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-0.5">
                                                    {config.options.find(o => o.value === option.value)?.limits}
                                                </p>
                                                <p className="text-xs text-muted-foreground mt-0.5">
                                                    {config.options.find(o => o.value === option.value)?.rates}
                                                </p>
                                            </>
                                        )}
                                        {option.value === 'NONE' && (
                                            <p className="text-xs text-muted-foreground mt-0.5">{option.desc}</p>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>

                {isSelfEmployed && (
                    <div className="flex items-start gap-2 px-4 py-3 bg-blue-500/8 border border-blue-500/20 rounded-lg text-xs text-blue-600 dark:text-blue-400">
                        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>На наступному кроці введіть ваш річний дохід та витрати.</span>
                    </div>
                )}
            </div>
        );
    }

    // ── Financials step ───────────────────────────────────────────────────────
    if (stepId === 'selfemployed_financials') {
        const selectedOption = config.options.find(o => o.value === currentStatus);
        const useStd = profile.selfEmployedUseStandardExpenses !== false;
        const actType = profile.selfEmployedActivityType || 'SERVICES';

        const activityLabels: Record<string, { label: string; limits: string; rates: string }> = {
            COMMERCIAL: {
                label: tr('wizard.selfEmployed.fr.activityCommercialLabel', 'Торгівля'),
                limits: tr('wizard.selfEmployed.fr.activityCommercialLimit', 'Ліміт: 188 700 EUR/рік'),
                rates: tr('wizard.selfEmployed.fr.activityCommercialRates', 'Знижка (abattement) 71%, соц. внески 12.3%'),
            },
            SERVICES: {
                label: tr('wizard.selfEmployed.fr.activityServicesLabel', 'Послуги'),
                limits: tr('wizard.selfEmployed.fr.activityServicesLimit', 'Ліміт: 77 700 EUR/рік'),
                rates: tr('wizard.selfEmployed.fr.activityServicesRates', 'Знижка (abattement) 50%, соц. внески 21.2%'),
            },
            LIBERAL: {
                label: tr('wizard.selfEmployed.fr.activityLiberalLabel', 'Ліберальна професія'),
                limits: tr('wizard.selfEmployed.fr.activityLiberalLimit', 'Ліміт: 77 700 EUR/рік'),
                rates: tr('wizard.selfEmployed.fr.activityLiberalRates', 'Знижка (abattement) 34%, соц. внески 21.2%'),
            },
        };

        // ── FR micro-entrepreneur limit check ─────────────────────────────────
        const microLimits: Record<string, number> = { COMMERCIAL: 188700, SERVICES: 77700, LIBERAL: 77700 };
        const frMicroLimit = microLimits[actType] ?? 77700;
        const frRevenue = profile.selfEmployedRevenue ?? 0;
        const frOverLimit = countryCode === 'FR' && currentStatus === 'MICRO_ENTREPRENEUR' && frRevenue > frMicroLimit;
        const frOverDoubleLimit = frOverLimit && frRevenue > frMicroLimit * 2;

        // ── PL JDG ryczałt limit (Art. 6 ust. 4 ustawy o ryczałcie) ───────────
        // Limit: 2 000 000 EUR в PLN за попередній рік (оголошується щорічно GUS).
        // Орієнтовно: 2025 р. ≈ 8 569 200 PLN; 2024 р. ≈ 9 218 200 PLN.
        const plRyczaltLimits: Record<number, number> = { 2025: 8_569_200, 2024: 9_218_200, 2023: 9_030_600 };
        const plRyczaltLimit = plRyczaltLimits[profile.taxYear] ?? 8_569_200;
        const plRevenue = profile.selfEmployedRevenue ?? 0;
        const plOverRyczaltLimit = countryCode === 'PL'
            && currentStatus === 'JDG'
            && profile.taxRegime === 'LUMP_SUM'
            && plRevenue > plRyczaltLimit;

        // ── DE Kleinunternehmer VAT threshold ──────────────────────────────────
        // §19 UStG: звільнення від ПДВ при обороті ≤ 22 000 EUR (до 2025) / 25 000 EUR (з 2025).
        // При перевищенні — обов'язкова реєстрація платником ПДВ вже з наступного кварталу.
        const deKleinunternehmerLimit = profile.taxYear >= 2025 ? 25_000 : 22_000;
        const deRevenue = profile.selfEmployedRevenue ?? 0;
        const deOverKleinunternehmer = countryCode === 'DE'
            && (currentStatus === 'FREIBERUFLER' || currentStatus === 'GEWERBETREIBENDER')
            && deRevenue > deKleinunternehmerLimit;

        // ── BG ДДС (VAT) registration threshold ────────────────────────────────
        // Art. 96 ЗДДС: задължителна регистрация по ДДС при оборот > 100 000 BGN за последните 12 месеца.
        // (До 01.01.2023 порогът беше 50 000 BGN.)
        const bgVatThreshold = 100_000;
        const bgRevenue = profile.selfEmployedRevenue ?? 0;
        const bgOverVatThreshold = countryCode === 'BG'
            && (currentStatus === 'SVOBODNA_PRAKTIKA' || currentStatus === 'ET_BG')
            && bgRevenue > bgVatThreshold;

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 dark:border-slate-700 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
                        {config.financialsTitle}
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400">
                        {selectedOption ? `${selectedOption.label} - ${config.financialsSubtitle}` : config.financialsSubtitle}
                    </p>
                </div>

                {/* Activity type - FR, ES */}
                {config.showActivityType && (
                    <Card className="p-6">
                        <CardContent className="space-y-3 p-0">
                            <Label className="text-sm font-semibold block mb-3">
                                {countryCode === 'FR' ? 'Тип діяльності (вливає на abattement та cotisations)' : 'Тип діяльності'}
                            </Label>
                            {(['COMMERCIAL', 'SERVICES', 'LIBERAL'] as const).map(t => {
                                const info = activityLabels[t];
                                const isSelected = actType === t;
                                return (
                                    <div
                                        key={t}
                                        className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                                            isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
                                        }`}
                                        onClick={() => setProfile(prev => ({ ...prev, selfEmployedActivityType: t }))}
                                    >
                                        <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                            isSelected ? 'border-primary' : 'border-muted-foreground'
                                        }`}>
                                            {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                        </div>
                                        <div className="flex-1">
                                            <p className="font-medium text-sm">{info.label}</p>
                                            <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-0.5">{info.limits}</p>
                                            <p className="text-xs text-muted-foreground mt-0.5">{info.rates}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </CardContent>
                    </Card>
                )}

                {/* Revenue */}
                <Card className="p-6">
                    <CardContent className="space-y-6 p-0">
                        <div className="space-y-2">
                            <Label htmlFor="se-revenue" className="text-sm font-semibold">
                                {config.revenueLabel.replace(/, \w+$/, '')}
                            </Label>
                            <div className="flex gap-2">
                                <Select
                                    value={profile.selfEmployedCurrency || config.currency}
                                    onValueChange={(val) => setProfile(prev => ({ ...prev, selfEmployedCurrency: val }))}
                                >
                                    <SelectTrigger className="w-24 h-10 shrink-0">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {['EUR', 'USD', 'GBP', 'PLN', 'UAH', 'BGN'].map(c => (
                                            <SelectItem key={c} value={c}>{c}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Input
                                    id="se-revenue"
                                    type="number"
                                    min={0}
                                    placeholder=""
                                    className="h-10 text-base flex-1"
                                    value={profile.selfEmployedRevenue || ''}
                                    onChange={(e) => setProfile(prev => ({ ...prev, selfEmployedRevenue: parseFloat(e.target.value) || 0 }))}
                                />
                            </div>
                        </div>

                        {/* FR micro-entrepreneur: live limit warning */}
                        {frOverDoubleLimit && (
                            <div className="flex items-start gap-3 px-4 py-3 rounded-lg border-2 border-destructive bg-destructive/10">
                                <span className="text-destructive text-base shrink-0">⛔</span>
                                <div className="space-y-1">
                                    <p className="text-sm font-semibold text-destructive">
                                        Критичне перевищення ліміту — мікростатус втрачено
                                    </p>
                                    <p className="text-xs text-destructive/80">
                                        Дохід {frRevenue.toLocaleString('fr-FR')} EUR перевищує подвійний ліміт ({(frMicroLimit * 2).toLocaleString('fr-FR')} EUR).
                                        Відповідно до Art. 50-0 CGI, мікрорежим втрачається вже з <strong>поточного року</strong>.
                                        Необхідно звернутися до бухгалтера та перейти на régime réel (реальний облік витрат).
                                    </p>
                                </div>
                            </div>
                        )}
                        {frOverLimit && !frOverDoubleLimit && (
                            <div className="flex items-start gap-3 px-4 py-3 rounded-lg border border-yellow-500/60 bg-yellow-500/10">
                                <span className="text-yellow-600 dark:text-yellow-400 text-base shrink-0">⚠️</span>
                                <div className="space-y-1">
                                    <p className="text-sm font-semibold text-yellow-700 dark:text-yellow-300">
                                        Перевищено ліміт мікропідприємця (+{(frRevenue - frMicroLimit).toLocaleString('fr-FR')} EUR)
                                    </p>
                                    <p className="text-xs text-yellow-700/80 dark:text-yellow-300/80">
                                        Ліміт для цього типу діяльності: <strong>{frMicroLimit.toLocaleString('fr-FR')} EUR/рік</strong>.
                                        Розрахунок застосовується за мікрорежимом (якщо це перший рік перевищення).
                                        Якщо ліміт перевищено <strong>2 роки поспіль</strong> — з 1 січня наступного року
                                        автоматичний перехід на régime réel (Art. 50-0 CGI).
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* PL JDG: ryczałt limit warning */}
                        {plOverRyczaltLimit && (
                            <div className="flex items-start gap-3 px-4 py-3 rounded-lg border-2 border-destructive bg-destructive/10">
                                <span className="text-destructive text-base shrink-0">⛔</span>
                                <div className="space-y-1">
                                    <p className="text-sm font-semibold text-destructive">
                                        Перевищено ліміт ryczałtu (+{(plRevenue - plRyczaltLimit).toLocaleString('pl-PL')} PLN)
                                    </p>
                                    <p className="text-xs text-destructive/80">
                                        Ліміт ryczałtu для JDG у {profile.taxYear} р.: <strong>{plRyczaltLimit.toLocaleString('pl-PL')} PLN</strong> (2 000 000 EUR).
                                        При перевищенні ліміту у попередньому році підприємець <strong>втрачає право на ryczałt</strong> з 1 січня наступного року (Art. 6 ust. 4 ustawy o ryczałcie).
                                        Наступного року необхідно перейти на <strong>podatek liniowy (19%) або skala podatkowa (12/32%)</strong>.
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* DE: Kleinunternehmer VAT threshold warning */}
                        {deOverKleinunternehmer && (
                            <div className="flex items-start gap-3 px-4 py-3 rounded-lg border border-yellow-500/60 bg-yellow-500/10">
                                <span className="text-yellow-600 dark:text-yellow-400 text-base shrink-0">⚠️</span>
                                <div className="space-y-1">
                                    <p className="text-sm font-semibold text-yellow-700 dark:text-yellow-300">
                                        Перевищено поріг Kleinunternehmer (§19 UStG)
                                    </p>
                                    <p className="text-xs text-yellow-700/80 dark:text-yellow-300/80">
                                        Поріг звільнення від ПДВ у {profile.taxYear} р.: <strong>{deKleinunternehmerLimit.toLocaleString('de-DE')} EUR</strong>.
                                        При перевищенні — обов'язкова <strong>реєстрація платником ПДВ (Umsatzsteuerpflicht)</strong> вже починаючи з поточного або наступного кварталу.
                                        {' '}Прибутковий податок (Einkommensteuer) не має подібного порогу — він діє незалежно від обороту.
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* BG: ДДС (VAT) registration threshold warning */}
                        {bgOverVatThreshold && (
                            <div className="flex items-start gap-3 px-4 py-3 rounded-lg border border-yellow-500/60 bg-yellow-500/10">
                                <span className="text-yellow-600 dark:text-yellow-400 text-base shrink-0">⚠️</span>
                                <div className="space-y-1">
                                    <p className="text-sm font-semibold text-yellow-700 dark:text-yellow-300">
                                        Перевищено поріг реєстрації по ДДС (Art. 96 ЗДДС)
                                    </p>
                                    <p className="text-xs text-yellow-700/80 dark:text-yellow-300/80">
                                        Оборот {bgRevenue.toLocaleString('bg-BG')} BGN перевищує поріг{' '}
                                        <strong>{bgVatThreshold.toLocaleString('bg-BG')} BGN</strong>.
                                        При досягненні цієї суми протягом будь-яких 12 місяців поспіль виникає
                                        {' '}<strong>обов'язок реєстрації платником ДДС</strong> в НАП протягом 7 днів.
                                        Після реєстрації необхідно нараховувати та подавати ДДС-декларації щомісяця.
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Expenses toggle - not for FR (uses fixed abatement) */}
                        {countryCode !== 'FR' && (
                            <>
                                <div className="flex items-center justify-between py-3 px-4 bg-muted/30 rounded-lg border">
                                    <div className="space-y-0.5">
                                        <Label className="text-sm font-semibold cursor-pointer flex items-center gap-1.5">
                                            Стандартне відрахування витрат
                                            <Badge variant="secondary">{(config.stdExpensePct * 100).toFixed(0)}%</Badge>
                                        </Label>
                                        <p className="text-xs text-muted-foreground">
                                            Без документів, застосовується автоматично
                                        </p>
                                    </div>
                                    <Switch
                                        checked={useStd}
                                        onCheckedChange={(v) => setProfile(prev => ({ ...prev, selfEmployedUseStandardExpenses: v }))}
                                    />
                                </div>

                                {!useStd && (
                                    <div className="space-y-2">
                                        <Label htmlFor="se-expenses" className="text-sm font-semibold">
                                            {config.expensesLabel}
                                        </Label>
                                        <Input
                                            id="se-expenses"
                                            type="number"
                                            min={0}
                                            placeholder="0"
                                            className="h-10 text-base"
                                            value={profile.selfEmployedExpenses || ''}
                                            onChange={(e) => setProfile(prev => ({ ...prev, selfEmployedExpenses: parseFloat(e.target.value) || 0 }))}
                                        />
                                    </div>
                                )}
                            </>
                        )}
                    </CardContent>
                </Card>

                {/* Notes */}
                {config.notes.length > 0 && (
                    <div className="space-y-2">
                        {config.notes.map((note, i) => (
                            <div key={i} className="flex items-start gap-2 px-3 py-2.5 bg-muted/20 border border-border/40 rounded-md text-xs text-muted-foreground">
                                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-muted-foreground/60" />
                                <span>{note}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    return null;
};
