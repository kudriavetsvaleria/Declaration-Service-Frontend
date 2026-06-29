import React, { useEffect } from 'react';
import { StepProps } from '@/lib/wizard/types';
import { Check, Info, AlertTriangle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { useLanguage } from '@/i18n/LanguageContext';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

// Supported countries with implemented tax systems
// Country-specific rules are in: src/lib/tax/countries/{countryCode}/
import { getSupportedCountries, getCountryName } from '@/lib/tax/core/country-registry';
import { getDaysInCountry, isTaxResident } from '@/lib/tax/countries/shared/period-utils';

const COUNTRY_FLAGS: Record<string, string> = {
    BG: '🇧🇬', PL: '🇵🇱', DE: '🇩🇪', ES: '🇪🇸', FR: '🇫🇷', UA: '🇺🇦',
};

export const StepResidence: React.FC<StepProps> = ({ profile, setProfile, stepId, visitedSteps }) => {
    const { t } = useLanguage();
    // pendingResidenceCountry is stored in the profile so WizardShell can apply it on "Далі"
    const pendingCountry = profile.pendingResidenceCountry ?? null;
    const setPendingCountry = (country: string | null) =>
        setProfile(prev => ({ ...prev, pendingResidenceCountry: country ?? undefined }));

    const COUNTRIES = getSupportedCountries().map(code => ({
        value: code,
        label: t(`countryNames.${code}`) || getCountryName(code),
        flag: COUNTRY_FLAGS[code] || '🌍',
    }));

    // Auto-select the country as default for vital interests step
    useEffect(() => {
        if (stepId === 'residence_vital_interests' && !profile.centerOfVitalInterests) {
            const defaultCountry = profile.residencePeriods[0]?.country || 'BG';
            setProfile(p => ({ ...p, centerOfVitalInterests: defaultCountry }));
        }
    }, [stepId]);

    const updateDateYear = (dateValue: string, year: number): string => {
        if (!dateValue || !dateValue.includes('-')) {
            return `${year}-01-01`;
        }
        const [, month = '01', day = '01'] = dateValue.split('-');
        return `${year}-${month}-${day}`;
    };

    const updatePeriod = (index: number, field: string, value: string) => {
        setProfile(prev => {
            const list = [...prev.residencePeriods];
            // @ts-ignore
            list[index] = { ...list[index], [field]: value };
            return { ...prev, residencePeriods: list };
        });
    };


    // --- STEP 1: SELECT COUNTRY (SINGLE COUNTRY ONLY) ---
    if (stepId === 'residence_country') {
        const currentCountry = profile.residencePeriods[0]?.country || '';

        // Show warning only if user has actually visited steps beyond the country selection
        const hasVisitedBeyondCountry = (visitedSteps || []).some(s => s !== 'residence_country');

        const applyCountry = (countryCode: string) => {
            setProfile(prev => ({
                ...prev,
                residencePeriods: [{
                    country: countryCode,
                    start: `${prev.taxYear}-01-01`,
                    end: `${prev.taxYear}-12-31`,
                }],
            }));
            setPendingCountry(null);
        };

        const handleCountryClick = (countryCode: string) => {
            if (countryCode === currentCountry) return;
            if (currentCountry && hasVisitedBeyondCountry) {
                setPendingCountry(countryCode);
            } else {
                applyCountry(countryCode);
            }
        };

        const pendingLabel = COUNTRIES.find(c => c.value === pendingCountry)?.label;

        return (
            <div className="space-y-5 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-1 inline-flex items-center gap-1.5">
                        {t('wizard.residence_country.title') || 'Країна декларації'}
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button type="button" className="text-slate-400 hover:text-slate-600">
                                    <Info className="w-4 h-4" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                {t('wizard.help.taxResidenceCountry') || 'Оберіть країну, за законодавством якої хочете розрахувати та подати декларацію. Статус резидентності буде визначено автоматично на основі ваших відповідей.'}
                            </TooltipContent>
                        </Tooltip>
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        {t('wizard.residence_country.subtitle') || 'Оберіть країну, за якою хочете подати декларацію.'}
                    </p>
                </div>

                {/* Inline confirmation - only when user already filled subsequent steps */}
                {pendingCountry && (
                    <div className="animate-in fade-in slide-in-from-top-1 flex items-start gap-3 rounded-lg bg-muted/60 px-4 py-3 text-sm">
                        <AlertTriangle className="mt-px h-4 w-4 shrink-0 text-amber-400" />
                        <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-2">
                            <span className="text-muted-foreground">
                                {t('wizard.residence_country.confirmChangePrefix')} <span className="font-medium text-foreground">{pendingLabel}</span>{t('wizard.residence_country.confirmChangeSuffix')}
                            </span>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => applyCountry(pendingCountry)}
                                    className="rounded-md bg-primary px-3 py-1 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                                >
                                    {t('common.change')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPendingCountry(null)}
                                    className="rounded-md px-3 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                >
                                    {t('common.cancel')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                <div className="rounded-xl border border-border overflow-hidden divide-y divide-border">
                    {COUNTRIES.map(country => {
                        const isSelected = currentCountry === country.value;
                        const isPending = pendingCountry === country.value;
                        return (
                            <button
                                key={country.value}
                                type="button"
                                onClick={() => handleCountryClick(country.value)}
                                className={[
                                    'w-full flex items-center gap-4 px-5 py-3.5 transition-colors text-left',
                                    'focus:outline-none focus-visible:ring-inset focus-visible:ring-2 focus-visible:ring-primary',
                                    isSelected ? 'bg-primary/10' :
                                    isPending ? 'bg-amber-500/10' :
                                    'hover:bg-muted/50',
                                ].join(' ')}
                            >
                                <span className="text-2xl leading-none select-none w-8 text-center">{country.flag}</span>
                                <span className={`flex-1 text-sm font-medium ${isSelected ? 'text-primary' : isPending ? 'text-amber-300' : 'text-foreground'}`}>
                                    {country.label}
                                </span>
                                <span className={[
                                    'flex h-5 w-5 items-center justify-center rounded-full transition-all',
                                    isSelected ? 'bg-primary text-white' :
                                    isPending ? 'border-2 border-amber-400' :
                                    'border border-muted-foreground/30',
                                ].join(' ')}>
                                    {isSelected && <Check className="h-3 w-3" />}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    }

    // --- STEP 2: RESIDENCE STATUS ---
    if (stepId === 'residence_status') {
        const countryCode = profile.residencePeriods[0]?.country || 'BG';
        const countryName = COUNTRIES.find(c => c.value === countryCode)?.label || countryCode;

        const statusOptionsByCountry: Record<string, Array<{ value: string; label: string; desc: string; icon: string }>> = {
            PL: [
                { value: 'TEMPORARY_PROTECTION', icon: '🛡️', label: 'Тимчасовий захист (UKR)', desc: 'Директива ЄС 2001/55/ЄС. Резидентство — за правилом 183 днів. Активує аналіз ДУПО Польща–Україна та крок про фінансову допомогу.' },
                { value: 'TEMPORARY_RESIDENCE', icon: '🕐', label: t('wizard.residence_status.pl.TEMPORARY_RESIDENCE') || 'Тимчасове проживання', desc: 'Резидентство визначається за правилом 183 днів. Менше 183 днів — тільки польські доходи.' },
                { value: 'PERMANENT_RESIDENCE', icon: '🏠', label: t('wizard.residence_status.pl.PERMANENT_RESIDENCE') || 'Постійне проживання', desc: 'Karta stałego pobytu. Підтверджує резидентство незалежно від кількості днів — оподатковуються всі світові доходи.' },
                { value: 'EU_CITIZEN', icon: '🇪🇺', label: t('wizard.residence_status.pl.EU_CITIZEN') || 'Громадянин ЄС', desc: 'Вільне пересування ЄС. Резидентство — за 183 днями або постійним місцем проживання.' },
                { value: 'WORK_PERMIT', icon: '💼', label: t('wizard.residence_status.pl.WORK_PERMIT') || 'Робочий дозвіл', desc: 'Дозвіл на роботу (zezwolenie na pracę). Резидентство визначається за кількістю днів.' },
                { value: 'BUSINESS_VISA', icon: '📋', label: t('wizard.residence_status.pl.BUSINESS_VISA') || 'Бізнес-віза', desc: 'Короткострокова бізнес-віза. Резидентство — лише при ≥183 днях перебування.' }
            ],
            BG: [
                { value: 'TEMPORARY_PROTECTION', icon: '🛡️', label: t('wizard.residence_status.bg.TEMPORARY_PROTECTION') || 'Тимчасовий захист', desc: 'Директива ЄС 2001/55/ЄС. Активує аналіз договору про уникнення подвійного оподаткування (ДУПО) між Україною та країною перебування.' },
                { value: 'WORK_VISA', icon: '💼', label: t('wizard.residence_status.bg.WORK_VISA') || 'Робоча віза', desc: 'Резидентство за стандартним правилом 183 днів.' },
                { value: 'FAMILY_VISA', icon: '👨‍👩‍👧', label: t('wizard.residence_status.bg.FAMILY_VISA') || 'Віза для возз\'єднання сім\'ї', desc: 'Резидентство визначається за кількістю днів перебування.' },
                { value: 'PERMANENT_RESIDENCE', icon: '🏠', label: t('wizard.residence_status.bg.PERMANENT_RESIDENCE') || 'Постійне резидентство', desc: 'Постійне місце проживання в Болгарії. Оподатковуються всі світові доходи незалежно від кількості днів.' }
            ],
            DE: [
                { value: 'TEMPORARY_PROTECTION', icon: '🛡️', label: 'Тимчасовий захист (UKR)', desc: 'Aufenthaltserlaubnis §24 AufenthG. Директива ЄС 2001/55/ЄС. Резидентство — за правилом 183 днів. Активує аналіз ДУПО Німеччина–Україна.' },
                { value: 'TEMPORARY_RESIDENCE', icon: '🕐', label: t('wizard.residence_status.de.TEMPORARY_RESIDENCE') || 'Тимчасове проживання', desc: 'Aufenthaltserlaubnis. Резидентство за правилом 183 днів — менше 183 днів означає обмежений обов\'язок сплати податку (тільки з доходів у Німеччині).' },
                { value: 'PERMANENT_RESIDENCE', icon: '🏠', label: t('wizard.residence_status.de.PERMANENT_RESIDENCE') || 'Постійне проживання', desc: 'Niederlassungserlaubnis. Підтверджує постійний зв\'язок з Німеччиною — необмежений обов\'язок сплати податку з усіх світових доходів.' },
                { value: 'WORK_PERMIT', icon: '💼', label: t('wizard.residence_status.de.WORK_PERMIT') || 'Робочий дозвіл', desc: 'Дозвіл на роботу. Резидентство і повне оподаткування — при ≥183 днях або наявності постійного місця проживання.' },
                { value: 'EU_CITIZEN', icon: '🇪🇺', label: t('wizard.residence_status.de.EU_CITIZEN') || 'Громадянин ЄС', desc: 'Вільне пересування без дозволу на роботу. Резидентство за 183 днями або постійним місцем проживання.' }
            ],
            ES: [
                { value: 'TEMPORARY_PROTECTION', icon: '🛡️', label: 'Тимчасовий захист (UKR)', desc: 'Autorización de residencia temporal por razones excepcionales. Директива ЄС 2001/55/ЄС. Резидентство — за правилом 183 днів. Активує аналіз ДУПО Іспанія–Україна.' },
                { value: 'TEMPORARY_RESIDENCE', icon: '🕐', label: t('wizard.residence_status.es.TEMPORARY_RESIDENCE') || 'Тимчасове проживання', desc: 'Autorización de residencia temporal. Резидентство за 183 днями — менше 183 днів: тільки іспанські доходи.' },
                { value: 'PERMANENT_RESIDENCE', icon: '🏠', label: t('wizard.residence_status.es.PERMANENT_RESIDENCE') || 'Постійне проживання', desc: 'Residencia permanente. Підтверджує резидентство — усі світові доходи оподатковуються в Іспанії.' },
                { value: 'WORK_PERMIT', icon: '💼', label: t('wizard.residence_status.es.WORK_PERMIT') || 'Робочий дозвіл', desc: 'Autorización de trabajo. Резидентство визначається за кількістю днів (183+).' },
                { value: 'EU_CITIZEN', icon: '🇪🇺', label: t('wizard.residence_status.es.EU_CITIZEN') || 'Громадянин ЄС', desc: 'Свобода пересування в ЄС. Резидентство — за 183 днями або постійним місцем проживання.' },
                { value: 'FAMILY_VISA', icon: '👨‍👩‍👧', label: t('wizard.residence_status.es.FAMILY_VISA') || 'Сімейна віза', desc: 'Reagrupación familiar. Резидентство за стандартним правилом днів.' },
                { value: 'BUSINESS_VISA', icon: '📋', label: t('wizard.residence_status.es.BUSINESS_VISA') || 'Бізнес-віза', desc: 'Короткострокова бізнес-віза. Резидентство — тільки при ≥183 днях.' }
            ],
            FR: [
                { value: 'TEMPORARY_PROTECTION', icon: '🛡️', label: 'Тимчасовий захист (UKR)', desc: 'APS — Autorisation Provisoire de Séjour. Директива ЄС 2001/55/ЄС. Резидентство — за правилом 183 днів. Активує аналіз ДУПО Франція–Україна.' },
                { value: 'TEMPORARY_RESIDENCE', icon: '🕐', label: t('wizard.residence_status.fr.TEMPORARY_RESIDENCE') || 'Тимчасове проживання', desc: 'Titre de séjour temporaire. Резидентство за правилом 183 днів.' },
                { value: 'PERMANENT_RESIDENCE', icon: '🏠', label: t('wizard.residence_status.fr.PERMANENT_RESIDENCE') || 'Постійне проживання', desc: 'Carte de résident (10 ans). Підтверджує постійний зв\'язок з Францією — усі доходи оподатковуються у Франції.' },
                { value: 'WORK_PERMIT', icon: '💼', label: t('wizard.residence_status.fr.WORK_PERMIT') || 'Робочий дозвіл', desc: 'Autorisation de travail. Резидентство визначається за кількістю днів присутності.' },
                { value: 'EU_CITIZEN', icon: '🇪🇺', label: t('wizard.residence_status.fr.EU_CITIZEN') || 'Громадянин ЄС', desc: 'Вільне пересування. Резидентство — за 183 днями або foyer (місцем постійного проживання).' }
            ],
            UA: [
                { value: 'TEMPORARY_RESIDENCE', icon: '🕐', label: t('wizard.residence_status.ua.TEMPORARY_RESIDENCE') || 'Тимчасове проживання', desc: 'Стандартне правило 183 днів. Менше 183 днів — тільки доходи з українських джерел.' },
                { value: 'PERMANENT_RESIDENCE', icon: '🏠', label: t('wizard.residence_status.ua.PERMANENT_RESIDENCE') || 'Постійне проживання', desc: 'Підтверджує резидентство незалежно від кількості днів. Усі доходи (включно з іноземними) оподатковуються в Україні.' },
                { value: 'WORK_PERMIT', icon: '💼', label: t('wizard.residence_status.ua.WORK_PERMIT') || 'Робочий дозвіл', desc: 'Дозвіл на роботу. Резидентство — при ≥183 днях перебування в Україні або наявності постійного місця проживання.' },
                // NOTE: TEMPORARY_PROTECTION intentionally excluded for UA.
                // Ukraine is not an EU member state and does not grant temporary protection
                // under Directive 2001/55/EC. This status is only relevant when the user
                // is declaring taxes in an EU host country (BG, PL, DE, FR, ES).
            ],
        };

        const genericStatusOptions: Array<{ value: string; label: string; desc: string; icon: string }> = [
            { value: 'TEMPORARY_RESIDENCE', icon: '🕐', label: t('wizard.residence_status.generic.TEMPORARY_RESIDENCE') || 'Тимчасове проживання', desc: 'Резидентство визначається за стандартним правилом 183 днів.' },
            { value: 'PERMANENT_RESIDENCE', icon: '🏠', label: t('wizard.residence_status.generic.PERMANENT_RESIDENCE') || 'Постійне проживання', desc: 'Підтверджує резидентство незалежно від кількості днів — усі доходи оподатковуються в цій країні.' },
            { value: 'WORK_PERMIT', icon: '💼', label: t('wizard.residence_status.generic.WORK_PERMIT') || 'Робочий дозвіл / віза', desc: 'Резидентство та обсяг оподаткування визначаються кількістю днів (правило 183).' },
            { value: 'EU_CITIZEN', icon: '🇪🇺', label: t('wizard.residence_status.generic.EU_CITIZEN') || 'Громадянин ЄС', desc: 'Вільне пересування в ЄС. Резидентство — за 183 днями або постійним місцем проживання.' }
        ];

        const statusOptions = statusOptionsByCountry[countryCode] || genericStatusOptions;
        const selectedStatus = profile.residenceStatus?.type;

        // Info banner content based on selected status
        const statusBannerInfo: Record<string, { color: string; variant: 'info' | 'warning'; text: string }> = {
            PERMANENT_RESIDENCE: {
                color: 'bg-blue-50 border-blue-200 text-blue-900',
                variant: 'info',
                text: 'Постійне проживання підтверджує резидентство незалежно від кількості днів. Усі ваші доходи (в тому числі іноземні) підлягають оподаткуванню в цій країні.'
            },
            TEMPORARY_RESIDENCE: {
                color: 'bg-slate-50 border-slate-200 text-slate-700',
                variant: 'info',
                text: 'Резидентство визначається за правилом 183 днів. Якщо ви провели менше 183 днів — оподатковуються тільки доходи з джерел у цій країні.'
            },
            WORK_PERMIT: {
                color: 'bg-amber-50 border-amber-200 text-amber-900',
                variant: 'warning',
                text: 'Робочий дозвіл не є автоматичним підтвердженням резидентства. При менш ніж 183 днях перебування ви можете залишатись резидентом країни громадянства — і платити податки там. Уточніть у консультанта.'
            },
            TEMPORARY_PROTECTION: {
                color: 'bg-purple-50 border-purple-200 text-purple-900',
                variant: 'info',
                text: 'Статус тимчасового захисту (Директива ЄС 2001/55/ЄС) активує аналіз договору про уникнення подвійного оподаткування між Україною та країною перебування. Додатково буде показано крок щодо отриманої фінансової допомоги від держави.'
            },
            EU_CITIZEN: {
                color: 'bg-blue-50 border-blue-200 text-blue-900',
                variant: 'info',
                text: 'Як громадянин ЄС ви маєте право вільного пересування. Резидентство для цілей оподаткування визначається за 183 днями або наявністю постійного місця проживання.'
            },
        };

        const banner = selectedStatus ? statusBannerInfo[selectedStatus] : null;

        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.residence_status.title') || 'Статус проживання'}</h3>
                    <p className="text-muted-foreground">
                        {t('wizard.residence_status.subtitle') || `Який у вас статус проживання в ${countryName}?`}
                    </p>
                </div>

                <div className="space-y-3">
                    {statusOptions.map(option => (
                        <Card
                            key={option.value}
                            className={`p-4 cursor-pointer border-2 transition-all ${profile.residenceStatus?.type === option.value ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}
                            onClick={() => setProfile(p => ({
                                ...p,
                                residenceStatus: {
                                    ...p.residenceStatus,
                                    type: option.value as any
                                }
                            }))}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${profile.residenceStatus?.type === option.value ? 'border-primary' : 'border-muted-foreground'}`}>
                                    {profile.residenceStatus?.type === option.value && <div className="w-2 h-2 rounded-full bg-primary" />}
                                </div>
                                <Label className="flex-1 cursor-pointer font-medium">{option.label}</Label>
                            </div>
                        </Card>
                    ))}
                </div>

                {banner && (
                    <div className={`rounded-lg border p-4 flex items-start gap-3 ${banner.color}`}>
                        {banner.variant === 'warning'
                            ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                            : <Info className="mt-0.5 h-4 w-4 shrink-0 opacity-60" />
                        }
                        <p className="text-sm leading-relaxed">{banner.text}</p>
                    </div>
                )}

            </div>
        );
    }

    // --- STEP 3: TAX YEAR ---
    if (stepId === 'residence_year') {
        const currentYear = new Date().getFullYear();
        const years = Array.from({ length: 4 }, (_, i) => {
            const year = currentYear - i;
            return {
                value: year,
                label: String(year),
                desc: i === 0
                    ? (t('wizard.residence_year.current') || 'Поточний податковий рік (дедлайн: квітень {nextYear})').replace('{nextYear}', String(year + 1))
                    : (t('wizard.residence_year.previous') || 'Попередній рік (прострочена подача)')
            };
        });

        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.residence_year.title') || "Податковий рік"}</h3>
                    <p className="text-muted-foreground">{t('wizard.residence_year.subtitle') || "Оберіть рік для подання декларації."}</p>
                </div>

                <div className="grid gap-4">
                    {years.map(year => (
                        <Card
                            key={year.value}
                            className={`p-4 cursor-pointer border-2 transition-all ${profile.taxYear === year.value ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}
                            onClick={() => setProfile(p => ({
                                ...p,
                                taxYear: year.value,
                                residencePeriods: p.residencePeriods.map(period => ({
                                    ...period,
                                    start: updateDateYear(period.start, year.value),
                                    end: updateDateYear(period.end, year.value)
                                })),
                                workPeriods: p.workPeriods.map(period => ({
                                    ...period,
                                    start: updateDateYear(period.start, year.value),
                                    end: updateDateYear(period.end, year.value)
                                }))
                            }))}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${profile.taxYear === year.value ? 'border-primary' : 'border-muted-foreground'}`}>
                                    {profile.taxYear === year.value && <div className="w-2 h-2 rounded-full bg-primary" />}
                                </div>
                                <div>
                                    <p className="font-medium">{year.label}</p>
                                    <p className="text-sm text-muted-foreground">{year.desc}</p>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            </div>
        );
    }

    // --- STEP 4: DATES (Period within year) ---
    if (stepId === 'residence_dates') {
        const countryCode = profile.residencePeriods[0]?.country || 'BG';
        const countryName = COUNTRIES.find(c => c.value === countryCode)?.label || countryCode;

        // Live residency summary
        const days = getDaysInCountry(profile, countryCode);
        const resident = isTaxResident(profile, countryCode);
        const statusType = profile.residenceStatus?.type;
        const hasDates = profile.residencePeriods.some(p => p.start && p.end);

        const vitalInterestsHere = (profile.centerOfVitalInterests || '').toUpperCase() === countryCode.toUpperCase();

        const residencyReason = (() => {
            if (!hasDates && !statusType) return null;
            if (days >= 183) return `${days} днів ≥ 183 — правило фізичної присутності`;
            if (statusType === 'PERMANENT_RESIDENCE') return `Постійне проживання підтверджує резидентство (${days} днів)`;
            if (vitalInterestsHere && days > 0) return `Центр життєвих інтересів в ${countryName} підтверджує резидентство (${days} днів)`;
            if (days > 0) return `${days} днів < 183 — нижче порогу фізичної присутності`;
            return null;
        })();

        const isPermanent = profile.residenceStatus?.type === 'PERMANENT_RESIDENCE';
        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">
                        {isPermanent
                            ? (t('wizard.residence_dates.title_permanent') || 'Розрахунковий період')
                            : (t('wizard.residence_dates.title') || `When were you in ${countryName}?`)}
                    </h3>
                    <p className="text-muted-foreground">
                        {isPermanent
                            ? (t('wizard.residence_dates.subtitle_permanent') || 'Вкажіть дати, за які розраховуватимуться ваші доходи та податки.')
                            : (t('wizard.residence_dates.subtitle') || `If you lived in ${countryName} for the full year, confirm the dates.`)}
                    </p>
                </div>
                <div className="space-y-3">
                    {profile.residencePeriods.map((period, index) => {
                        const periodCountryName = COUNTRIES.find(c => c.value === period.country)?.label || period.country;
                        return (
                            <div key={index} className="rounded-lg border bg-muted/20 p-4 space-y-3">
                                <p className="text-sm font-semibold text-foreground">{periodCountryName}</p>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground">
                                            {t('common.startDate') || 'Дата початку'}
                                        </label>
                                        <Input
                                            type="date"
                                            value={period.start}
                                            onChange={(e) => updatePeriod(index, 'start', e.target.value)}
                                            className="w-full"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground">
                                            {t('common.endDate') || 'Дата кінця'}
                                        </label>
                                        <Input
                                            type="date"
                                            value={period.end}
                                            onChange={(e) => updatePeriod(index, 'end', e.target.value)}
                                            className="w-full"
                                        />
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Live residency summary — updates as user enters dates */}
                {residencyReason && (
                    <div className={`rounded-lg border px-4 py-3 w-full ${resident ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200'}`}>
                        <p className={`text-sm font-semibold mb-1 ${resident ? 'text-green-900' : 'text-amber-900'}`}>
                            {resident ? `Податковий резидент ${countryName}` : `Не є податковим резидентом ${countryName}`}
                        </p>
                        <p className={`text-xs text-justify ${resident ? 'text-green-800' : 'text-amber-800'}`}>
                            {residencyReason}
                        </p>
                        <p className={`text-xs mt-1 text-justify ${resident ? 'text-green-700' : 'text-amber-700'}`}>
                            {resident
                                ? 'Оподатковуються всі ваші доходи по всьому світу.'
                                : 'Оподатковуються тільки доходи з джерел у цій країні.'}
                        </p>
                        {!resident && statusType === 'WORK_PERMIT' && (
                            <p className="text-xs text-amber-700 mt-1 font-medium text-justify">
                                При наявності робочого дозволу без резидентства — можливе подвійне оподаткування. Перевірте зобов'язання у країні громадянства.
                            </p>
                        )}
                    </div>
                )}
            </div>
        );
    }

    // --- STEP 5: VITAL INTERESTS ---
    if (stepId === 'residence_vital_interests') {
        const countryCode = profile.residencePeriods[0]?.country || 'BG';
        const countryName = COUNTRIES.find(c => c.value === countryCode)?.label || countryCode;

        
        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2 inline-flex items-center gap-1.5">
                        {t('wizard.vital_interests.title') || "Центр життєвих інтересів"}
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button type="button" className="text-slate-400 hover:text-slate-600">
                                    <Info className="w-4 h-4" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                {t('wizard.help.vitalInterests') || 'Center of vital interests means where your family, home, and main economic ties are strongest.'}
                            </TooltipContent>
                        </Tooltip>
                    </h3>
                    <p className="text-muted-foreground">
                        {(t('wizard.vital_interests.subtitle') || `Де був ваш центр життєвих інтересів у {year} (сім'я, дім)?`).replace('{year}', String(profile.taxYear))}
                    </p>
                </div>

                <div className="space-y-3">
                    {[
                        { value: countryCode, label: countryName },
                        { value: 'ABROAD', label: t('wizard.vital_interests.abroad') || 'За кордоном' },
                        { value: 'UNCERTAIN', label: t('wizard.vital_interests.uncertain') || 'Важко визначити' },
                    ].map(option => {
                        const isSelected = profile.centerOfVitalInterests === option.value;
                        return (
                            <Card
                                key={option.value}
                                className={`p-4 cursor-pointer border-2 transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}
                                onClick={() => setProfile(p => ({ ...p, centerOfVitalInterests: option.value }))}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                        {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                    </div>
                                    <Label className="flex-1 cursor-pointer font-medium">{option.label}</Label>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            </div>
        );
    }

    // --- TAX CLASS (Poland) ---
    if (stepId === 'tax_class') {
        const taxClasses = [
            { value: 'KLASA_I', label: t('wizard.tax_class.KLASA_I') || 'Клас I - Одинокий, без дітей' },
            { value: 'KLASA_II', label: t('wizard.tax_class.KLASA_II') || 'Клас II - Одинокий з дітьми' },
            { value: 'KLASA_III', label: t('wizard.tax_class.KLASA_III') || 'Клас III - Одружений, працює один подружжя' },
            { value: 'KLASA_IV', label: t('wizard.tax_class.KLASA_IV') || 'Клас IV - Одружений, працюють обидва подружжя' },
            { value: 'KLASA_V', label: t('wizard.tax_class.KLASA_V') || 'Клас V - Розлучений/вдівець' }
        ];

        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2 inline-flex items-center gap-1.5">
                        {t('wizard.tax_class.title') || 'Податковий клас'}
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button type="button" className="text-slate-400 hover:text-slate-600">
                                    <Info className="w-4 h-4" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                {t('wizard.help.taxClass') || 'Tax class affects withholding and final annual tax in Poland, especially for families and spouses.'}
                            </TooltipContent>
                        </Tooltip>
                    </h3>
                    <p className="text-muted-foreground">{t('wizard.tax_class.subtitle') || 'Оберіть ваш податковий клас (тільки для Польщі)'}</p>
                </div>

                <div className="space-y-3">
                    {taxClasses.map(tc => {
                        const isSelected = profile.taxClass === tc.value;
                        return (
                            <Card
                                key={tc.value}
                                className={`p-4 cursor-pointer border-2 transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}
                                onClick={() => setProfile(p => {
                                    const nextClass = tc.value as any;
                                    // Klasa I = single without children → wipe children/dependents
                                    // data so it doesn't silently affect calculation later.
                                    if (nextClass === 'KLASA_I') {
                                        return {
                                            ...p,
                                            taxClass: nextClass,
                                            deductions: {
                                                ...p.deductions,
                                                children: [],
                                                dependents: { hasDependents: false, dependents: [] },
                                            },
                                        };
                                    }
                                    return { ...p, taxClass: nextClass };
                                })}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                        {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                    </div>
                                    <Label className="flex-1 cursor-pointer font-medium">{tc.label}</Label>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            </div>
        );
    }

    // --- TAX REGIME (Poland) ---
    if (stepId === 'tax_regime') {
        const taxRegimes = [
            { value: 'PROGRESSIVE', label: t('wizard.tax_regime.PROGRESSIVE') || 'Прогресивний (шкала податків)' },
            { value: 'FLAT_RATE', label: t('wizard.tax_regime.FLAT_RATE') || 'Єдина ставка (19%)' },
            { value: 'LUMP_SUM', label: t('wizard.tax_regime.LUMP_SUM') || 'Річна сума (ryczałt)' }
        ];
        const selectedRegime = profile.taxRegime || 'PROGRESSIVE';
        const isJdgOnlyRegime = selectedRegime === 'FLAT_RATE' || selectedRegime === 'LUMP_SUM';

        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2 inline-flex items-center gap-1.5">
                        {t('wizard.tax_regime.title') || 'Податковий режим'}
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button type="button" className="text-slate-400 hover:text-slate-600">
                                    <Info className="w-4 h-4" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                {t('wizard.help.taxRegime') || 'Tax regime determines how your tax is calculated: progressive scale, flat rate, or lump-sum scheme.'}
                            </TooltipContent>
                        </Tooltip>
                    </h3>
                    <p className="text-muted-foreground">{t('wizard.tax_regime.subtitle') || 'Оберіть ваш податковий режим (тільки для Польщі)'}</p>
                </div>

                <div className="space-y-3">
                    {taxRegimes.map(tr => {
                        const isSelected = selectedRegime === tr.value;
                        return (
                            <Card
                                key={tr.value}
                                className={`p-4 cursor-pointer border-2 transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}
                                onClick={() => setProfile(p => {
                                    const nextRegime = tr.value as 'PROGRESSIVE' | 'FLAT_RATE' | 'LUMP_SUM';
                                    const nextFilingMode =
                                        (nextRegime === 'FLAT_RATE' || nextRegime === 'LUMP_SUM') &&
                                        p.filingMode && p.filingMode !== 'INDIVIDUAL'
                                            ? 'INDIVIDUAL' : p.filingMode;
                                    // FLAT_RATE (liniowy) and LUMP_SUM (ryczałt) are legally
                                    // available only to JDG sole proprietors. Set the status
                                    // automatically so isStepValid passes and Далі is enabled;
                                    // the selfemployed_gate step will let the user confirm details.
                                    const nextSelfEmployed =
                                        (nextRegime === 'FLAT_RATE' || nextRegime === 'LUMP_SUM')
                                            ? 'JDG'
                                            : p.selfEmployedStatus;
                                    return { ...p, taxRegime: nextRegime, filingMode: nextFilingMode, selfEmployedStatus: nextSelfEmployed };
                                })}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                        {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                    </div>
                                    <Label className="flex-1 cursor-pointer font-medium">{tr.label}</Label>
                                </div>
                            </Card>
                        );
                    })}
                </div>

                {isJdgOnlyRegime && (
                    <Card className="p-4 border-amber-300 bg-amber-50">
                        <div className="flex gap-3">
                            <Info className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                            <p className="text-xs text-amber-900 leading-relaxed">
                                {t('wizard.tax_regime.jdgRequired') ||
                                    'Цей режим доступний лише для підприємців (JDG). На наступному кроці ми уточнимо ваш статус самозайнятості.'}
                            </p>
                        </div>
                    </Card>
                )}

                <Card className="p-4 bg-blue-50 border-blue-200">
                    <div className="flex gap-3">
                        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                        <div className="text-xs text-blue-900 space-y-1 leading-relaxed">
                            <p>• {t('wizard.income.plRegimeHintProgressive') || 'Прогресивний (skala): доступний для найманих працівників і JDG.'}</p>
                            <p>• {t('wizard.income.plRegimeHintFlatRate') || 'Liniowy 19%: лише для JDG.'}</p>
                            <p>• {t('wizard.income.plRegimeHintLumpSum') || 'Ryczałt: лише для JDG, обмежені види діяльності.'}</p>
                        </div>
                    </div>
                </Card>
            </div>
        );
    }

    // --- WORK LOCATION MISMATCH (gate) ---
    if (stepId === 'work_mismatch_check') {
        const countryCode = profile.residencePeriods[0]?.country || 'BG';
        const countryName = COUNTRIES.find(c => c.value === countryCode)?.label || countryCode;
        const value = profile.hasWorkLocationMismatch;
        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">
                        {t('wizard.work_mismatch.title') || 'Did you work in a different country?'}
                    </h3>
                    <p className="text-muted-foreground">
                        {t('wizard.work_mismatch.subtitle') || `Sometimes while living in ${countryName} you physically perform work in another country.`}
                    </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                    {[
                        { v: false, label: t('common.no') || 'Ні' },
                        { v: true, label: t('common.yes') || 'Так' },
                    ].map(opt => {
                        const isSelected = value === opt.v;
                        return (
                            <Card
                                key={String(opt.v)}
                                className={`p-4 cursor-pointer border-2 transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}
                                onClick={() => setProfile(p => ({ ...p, hasWorkLocationMismatch: opt.v }))}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                        {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                    </div>
                                    <Label className="flex-1 cursor-pointer font-medium">{opt.label}</Label>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            </div>
        );
    }

    // --- WORK LOCATION MISMATCH (details) ---
    if (stepId === 'work_mismatch_details') {
        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">
                        {t('wizard.work_details.title') || 'Work Location Details'}
                    </h3>
                    <p className="text-muted-foreground">
                        {t('wizard.work_details.subtitle') || 'For each income source you can specify the country where the work was physically performed on the income step.'}
                    </p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
                    {t('wizard.work_details.note') || 'You can specify the work country per income source on the «Income Sources» step.'}
                </div>
            </div>
        );
    }

    return <div>Residence Step Logic Error: Unknown step {stepId}</div>;
};
