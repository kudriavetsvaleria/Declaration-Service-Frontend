import React, { useState } from 'react';
import { StepProps } from '@/lib/wizard/types';
import { Plus, Trash2, Check, ChevronsUpDown, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
// Removed: Switch (unused)
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Card } from '@/components/ui/card';
import { useLanguage } from '@/i18n/LanguageContext';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

// Supported countries with implemented tax systems
// Country-specific rules are in: src/lib/tax/countries/{countryCode}/
import { getSupportedCountries, getCountryName } from '@/lib/tax/core/country-registry';

const COUNTRIES = getSupportedCountries().map(code => ({
    value: code,
    label: getCountryName(code)
}));

export const StepResidence: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const supportedCountriesText = COUNTRIES.map(c => c.label).join(', ');

    const updateDateYear = (dateValue: string, year: number): string => {
        if (!dateValue || !dateValue.includes('-')) {
            return `${year}-01-01`;
        }
        const [, month = '01', day = '01'] = dateValue.split('-');
        return `${year}-${month}-${day}`;
    };

    const updatePeriod = (index: number, field: string, value: string, type: 'residence' | 'work') => {
        setProfile(prev => {
            const list = type === 'residence' ? [...prev.residencePeriods] : [...prev.workPeriods];
            // @ts-ignore
            list[index] = { ...list[index], [field]: value };
            return type === 'residence' ? { ...prev, residencePeriods: list } : { ...prev, workPeriods: list };
        });
    };

    const addWorkPeriod = () => {
        setProfile(prev => ({
            ...prev,
            workPeriods: [...prev.workPeriods, { country: '', start: `${prev.taxYear}-01-01`, end: `${prev.taxYear}-12-31` }]
        }));
    };

    const removePeriod = (index: number, type: 'residence' | 'work') => {
        setProfile(prev => {
            const list = type === 'residence' ? [...prev.residencePeriods] : [...prev.workPeriods];
            list.splice(index, 1);
            return type === 'residence' ? { ...prev, residencePeriods: list } : { ...prev, workPeriods: list };
        });
    };

    // --- STEP 1: SELECT COUNTRY (SINGLE COUNTRY ONLY) ---
    if (stepId === 'residence_country') {
        const currentCountry = profile.residencePeriods[0]?.country || '';
        
        const handleCountrySelect = (countryCode: string) => {
            if (currentCountry && currentCountry !== countryCode) {
                const confirmed = window.confirm(
                    t('wizard.countryChangeConfirm') ||
                    'Ви змінюєте країну. Усі відповіді після цього кроку буде скинуто. Продовжити?'
                );
                if (!confirmed) {
                    return;
                }
            }

            setProfile(prev => {
                // Replace existing country with new one (only one country allowed)
                return {
                    ...prev,
                    residencePeriods: [{ 
                        country: countryCode, 
                        start: `${prev.taxYear}-01-01`, 
                        end: `${prev.taxYear}-12-31` 
                    }]
                };
            });
            setOpen(false);
        };

        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2 inline-flex items-center gap-1.5">
                        {t('wizard.residence_country.title') || "Країна податкової резидентності"}
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button type="button" className="text-slate-400 hover:text-slate-600">
                                    <Info className="w-4 h-4" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                {t('wizard.help.taxResidenceCountry') || 'Tax residence country is the country where you usually pay personal income tax based on residence rules.'}
                            </TooltipContent>
                        </Tooltip>
                    </h3>
                    <p className="text-muted-foreground">
                        {`Оберіть країну для подання декларації. Підтримуються: ${supportedCountriesText}.`}
                    </p>
                </div>

                <Card className="p-6">
                    <div className="space-y-4">
                        {/* Selected Country Display */}
                        {currentCountry && (
                            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                                <div className="flex items-center gap-2">
                                    <Check className="w-5 h-5 text-primary" />
                                    <span className="font-medium">
                                        {COUNTRIES.find(c => c.value === currentCountry)?.label || currentCountry}
                                    </span>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setProfile(prev => ({
                                            ...prev,
                                            residencePeriods: []
                                        }));
                                    }}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>
                        )}

                        {/* Country Selection */}
                        <div>
                            <Label className="mb-2 block">
                                {currentCountry ? (t('wizard.residence_country.changeCountry') || "Змінити країну") : (t('wizard.residence_country.selectCountry') || "Оберіть країну")}
                            </Label>
                            <Popover open={open} onOpenChange={setOpen}>
                                <PopoverTrigger asChild>
                                    <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between">
                                        {currentCountry 
                                            ? COUNTRIES.find(c => c.value === currentCountry)?.label || currentCountry
                                            : (t('common.selectCountry') || "Оберіть країну...")
                                        }
                                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-[400px] p-0">
                                    <Command>
                                        <CommandInput placeholder={t('wizard.residence_country.searchCountry') || "Пошук країни..."} />
                                        <CommandList>
                                            <CommandEmpty>{t('wizard.residence_country.noResults') || "Країну не знайдено."}</CommandEmpty>
                                            <CommandGroup>
                                                {COUNTRIES.map((country) => (
                                                    <CommandItem
                                                        key={country.value}
                                                        value={country.value}
                                                        onSelect={() => handleCountrySelect(country.value)}
                                                    >
                                                        <Check
                                                            className={cn(
                                                                "mr-2 h-4 w-4",
                                                                currentCountry === country.value ? "opacity-100" : "opacity-0"
                                                            )}
                                                        />
                                                        {country.label}
                                                    </CommandItem>
                                                ))}
                                            </CommandGroup>
                                        </CommandList>
                                    </Command>
                                </PopoverContent>
                            </Popover>
                        </div>
                    </div>
                </Card>
            </div>
        );
    }

    // --- STEP 2: RESIDENCE STATUS ---
    if (stepId === 'residence_status') {
        const countryCode = profile.residencePeriods[0]?.country || 'BG';
        const countryName = COUNTRIES.find(c => c.value === countryCode)?.label || countryCode;

        const statusOptionsByCountry: Record<string, Array<{ value: string; label: string }>> = {
            PL: [
                { value: 'TEMPORARY_RESIDENCE', label: t('wizard.residence_status.pl.TEMPORARY_RESIDENCE') || 'Тимчасове проживання' },
                { value: 'PERMANENT_RESIDENCE', label: t('wizard.residence_status.pl.PERMANENT_RESIDENCE') || 'Постійне проживання' },
                { value: 'EU_CITIZEN', label: t('wizard.residence_status.pl.EU_CITIZEN') || 'Громадянин ЄС' },
                { value: 'WORK_PERMIT', label: t('wizard.residence_status.pl.WORK_PERMIT') || 'Робочий дозвіл' },
                { value: 'BUSINESS_VISA', label: t('wizard.residence_status.pl.BUSINESS_VISA') || 'Бізнес-віза' },
                { value: 'OTHER', label: t('wizard.residence_status.pl.OTHER') || 'Інше' }
            ],
            BG: [
                { value: 'TEMPORARY_PROTECTION', label: t('wizard.residence_status.bg.TEMPORARY_PROTECTION') || 'Тимчасовий захист' },
                { value: 'WORK_VISA', label: t('wizard.residence_status.bg.WORK_VISA') || 'Робоча віза' },
                { value: 'FAMILY_VISA', label: t('wizard.residence_status.bg.FAMILY_VISA') || 'Віза для возз\'єднання сім\'ї' },
                { value: 'PERMANENT_RESIDENCE', label: t('wizard.residence_status.bg.PERMANENT_RESIDENCE') || 'Постійне резидентство' },
                { value: 'OTHER', label: t('wizard.residence_status.bg.OTHER') || 'Інше' }
            ],
            DE: [
                { value: 'TEMPORARY_RESIDENCE', label: t('wizard.residence_status.de.TEMPORARY_RESIDENCE') || 'Тимчасове проживання' },
                { value: 'PERMANENT_RESIDENCE', label: t('wizard.residence_status.de.PERMANENT_RESIDENCE') || 'Постійне проживання' },
                { value: 'WORK_PERMIT', label: t('wizard.residence_status.de.WORK_PERMIT') || 'Робочий дозвіл' },
                { value: 'EU_CITIZEN', label: t('wizard.residence_status.de.EU_CITIZEN') || 'Громадянин ЄС' },
                { value: 'OTHER', label: t('wizard.residence_status.de.OTHER') || 'Інше' }
            ],
            ES: [
                { value: 'TEMPORARY_RESIDENCE', label: t('wizard.residence_status.es.TEMPORARY_RESIDENCE') || 'Тимчасове проживання' },
                { value: 'PERMANENT_RESIDENCE', label: t('wizard.residence_status.es.PERMANENT_RESIDENCE') || 'Постійне проживання' },
                { value: 'WORK_PERMIT', label: t('wizard.residence_status.es.WORK_PERMIT') || 'Робочий дозвіл' },
                { value: 'EU_CITIZEN', label: t('wizard.residence_status.es.EU_CITIZEN') || 'Громадянин ЄС' },
                { value: 'FAMILY_VISA', label: t('wizard.residence_status.es.FAMILY_VISA') || 'Сімейна віза' },
                { value: 'BUSINESS_VISA', label: t('wizard.residence_status.es.BUSINESS_VISA') || 'Бізнес-віза' },
                { value: 'OTHER', label: t('wizard.residence_status.es.OTHER') || 'Інше' }
            ],
            FR: [
                { value: 'TEMPORARY_RESIDENCE', label: t('wizard.residence_status.fr.TEMPORARY_RESIDENCE') || 'Тимчасове проживання' },
                { value: 'PERMANENT_RESIDENCE', label: t('wizard.residence_status.fr.PERMANENT_RESIDENCE') || 'Постійне проживання' },
                { value: 'WORK_PERMIT', label: t('wizard.residence_status.fr.WORK_PERMIT') || 'Робочий дозвіл' },
                { value: 'EU_CITIZEN', label: t('wizard.residence_status.fr.EU_CITIZEN') || 'Громадянин ЄС' },
                { value: 'OTHER', label: t('wizard.residence_status.fr.OTHER') || 'Інше' }
            ],
            UA: [
                { value: 'TEMPORARY_RESIDENCE', label: t('wizard.residence_status.ua.TEMPORARY_RESIDENCE') || 'Тимчасове проживання' },
                { value: 'PERMANENT_RESIDENCE', label: t('wizard.residence_status.ua.PERMANENT_RESIDENCE') || 'Постійне проживання' },
                { value: 'WORK_PERMIT', label: t('wizard.residence_status.ua.WORK_PERMIT') || 'Робочий дозвіл' },
                { value: 'OTHER', label: t('wizard.residence_status.ua.OTHER') || 'Інше' }
            ],
        };

        const genericStatusOptions = [
            { value: 'TEMPORARY_RESIDENCE', label: t('wizard.residence_status.generic.TEMPORARY_RESIDENCE') || 'Тимчасове проживання' },
            { value: 'PERMANENT_RESIDENCE', label: t('wizard.residence_status.generic.PERMANENT_RESIDENCE') || 'Постійне проживання' },
            { value: 'WORK_PERMIT', label: t('wizard.residence_status.generic.WORK_PERMIT') || 'Робочий дозвіл / віза' },
            { value: 'EU_CITIZEN', label: t('wizard.residence_status.generic.EU_CITIZEN') || 'Громадянин ЄС' },
            { value: 'OTHER', label: t('wizard.residence_status.generic.OTHER') || 'Інше' }
        ];

        const statusOptions = statusOptionsByCountry[countryCode] || genericStatusOptions;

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
                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${profile.residenceStatus?.type === option.value ? 'border-primary' : 'border-muted-foreground'}`}>
                                    {profile.residenceStatus?.type === option.value && <div className="w-2 h-2 rounded-full bg-primary" />}
                                </div>
                                <Label className="flex-1 cursor-pointer font-medium">{option.label}</Label>
                            </div>
                        </Card>
                    ))}
                </div>

                {profile.residenceStatus?.type === 'OTHER' && (
                    <div className="space-y-2 animate-in fade-in">
                        <Label>{t('wizard.residence_status.otherLabel') || 'Інший опис'}</Label>
                        <Input
                            value={profile.residenceStatus?.otherDescription || ''}
                            onChange={(e) => setProfile(p => ({
                                ...p,
                                residenceStatus: {
                                    ...(p.residenceStatus || { type: 'OTHER' as const }),
                                    otherDescription: e.target.value
                                }
                            }))}
                            placeholder={t('wizard.residence_status.otherDescription') || 'Опишіть ваш статус...'}
                        />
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
                    ? (t('wizard.residence_year.current') || 'Поточний податковий рік')
                    : (t('wizard.residence_year.previous') || 'Попередній рік')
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
        
        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.residence_dates.title') || `When were you in ${countryName}?`}</h3>
                    <p className="text-muted-foreground">
                        {t('wizard.residence_dates.subtitle') || `If you lived in ${countryName} for the full year, confirm the dates.`}
                    </p>
                </div>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t('common.country') || 'Країна'}</TableHead>
                            <TableHead>{t('common.startDate') || 'Дата початку'}</TableHead>
                            <TableHead>{t('common.endDate') || 'Дата кінця'}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {profile.residencePeriods.map((period, index) => {
                            const periodCountryName = COUNTRIES.find(c => c.value === period.country)?.label || period.country;
                            return (
                                <TableRow key={index}>
                                    <TableCell className="font-medium">{periodCountryName}</TableCell>
                                    <TableCell>
                                        <Input
                                            type="date"
                                            value={period.start}
                                            onChange={(e) => updatePeriod(index, 'start', e.target.value, 'residence')}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Input
                                            type="date"
                                            value={period.end}
                                            onChange={(e) => updatePeriod(index, 'end', e.target.value, 'residence')}
                                        />
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </div>
        );
    }

    // --- STEP 4: WORK MISMATCH CHECK ---
    if (stepId === 'work_mismatch_check') {
        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.work_mismatch.title') || "Ви працювали в іншій країні?"}</h3>
                    <p className="text-muted-foreground">
                        {t('wizard.work_mismatch.subtitle') || "Іноді живучи в одній країні, ви фізично працюєте в іншій."}
                    </p>
                </div>

                <RadioGroup
                    value={profile.hasWorkLocationMismatch ? "YES" : "NO"}
                    onValueChange={(val) => setProfile(p => ({ ...p, hasWorkLocationMismatch: val === 'YES' }))}
                    className="grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                    <div className="flex items-center space-x-2 border p-4 rounded-lg hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, hasWorkLocationMismatch: false }))}>
                        <RadioGroupItem value="NO" id="wm-no" />
                        <Label htmlFor="wm-no" className="cursor-pointer flex-1">
                            {t('wizard.work_mismatch.no') || 'Ні, я працював у тій самій країні'}
                        </Label>
                    </div>
                    <div className="flex items-center space-x-2 border p-4 rounded-lg hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, hasWorkLocationMismatch: true }))}>
                        <RadioGroupItem value="YES" id="wm-yes" />
                        <Label htmlFor="wm-yes" className="cursor-pointer flex-1">
                            {t('wizard.work_mismatch.yes') || 'Так, я працював в іншій країні'}
                        </Label>
                    </div>
                </RadioGroup>
            </div>
        );
    }

    // --- STEP 5: WORK DETAILS ---
    if (stepId === 'work_mismatch_details') {
        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.work_details.title') || "Деталі місця роботи"}</h3>
                    <p className="text-muted-foreground">{t('wizard.work_details.subtitle') || "Де ви фізично виконували свою роботу?"}</p>
                </div>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t('common.country') || 'Країна'}</TableHead>
                            <TableHead>{t('common.startDate') || 'Початок'}</TableHead>
                            <TableHead>{t('common.endDate') || 'Кінець'}</TableHead>
                            <TableHead></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {profile.workPeriods.map((period, index) => (
                            <TableRow key={index}>
                                <TableCell>
                                    <Input
                                        value={period.country}
                                        onChange={(e) => updatePeriod(index, 'country', e.target.value, 'work')}
                                        placeholder="Code (e.g. DE)"
                                        className="uppercase"
                                    />
                                </TableCell>
                                <TableCell>
                                    <Input type="date" value={period.start} onChange={(e) => updatePeriod(index, 'start', e.target.value, 'work')} />
                                </TableCell>
                                <TableCell>
                                    <Input type="date" value={period.end} onChange={(e) => updatePeriod(index, 'end', e.target.value, 'work')} />
                                </TableCell>
                                <TableCell>
                                    <Button variant="ghost" size="icon" onClick={() => removePeriod(index, 'work')}>
                                        <Trash2 className="w-4 h-4 text-destructive" />
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
                <Button variant="outline" onClick={addWorkPeriod}>
                    <Plus className="w-4 h-4 mr-2" /> {t('common.addWorkPeriod') || 'Додати період роботи'}
                </Button>
            </div>
        );
    }

    // --- STEP 6: VITAL INTERESTS ---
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
                        {t('wizard.vital_interests.subtitle') || `Де був ваш центр життєвих інтересів у ${profile.taxYear}?`}
                    </p>
                </div>

                <RadioGroup
                    value={profile.centerOfVitalInterests || ''}
                    onValueChange={(val) => setProfile(p => ({ ...p, centerOfVitalInterests: val }))}
                    className="space-y-3"
                >
                    <Card className="p-4 flex items-center space-x-3 hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, centerOfVitalInterests: countryCode }))}>
                        <RadioGroupItem value={countryCode} id="vi-country" />
                        <Label htmlFor="vi-country" className="flex-1 cursor-pointer font-medium">{countryName}</Label>
                    </Card>
                    <Card className="p-4 flex items-center space-x-3 hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, centerOfVitalInterests: 'ABROAD' }))}>
                        <RadioGroupItem value="ABROAD" id="vi-abroad" />
                        <Label htmlFor="vi-abroad" className="flex-1 cursor-pointer font-medium">{t('wizard.vital_interests.abroad') || 'За кордоном'}</Label>
                    </Card>
                    <Card className="p-4 flex items-center space-x-3 hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, centerOfVitalInterests: 'UNCERTAIN' }))}>
                        <RadioGroupItem value="UNCERTAIN" id="vi-uncertain" />
                        <Label htmlFor="vi-uncertain" className="flex-1 cursor-pointer font-medium">{t('wizard.vital_interests.uncertain') || 'Невизначено / Інше'}</Label>
                    </Card>
                </RadioGroup>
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

                <RadioGroup
                    value={profile.taxClass || ''}
                    onValueChange={(val) => setProfile(p => ({ ...p, taxClass: val as any }))}
                    className="space-y-3"
                >
                    {taxClasses.map(tc => (
                        <Card key={tc.value} className="p-4 flex items-center space-x-3 hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, taxClass: tc.value as any }))}>
                            <RadioGroupItem value={tc.value} id={`tc-${tc.value}`} />
                            <Label htmlFor={`tc-${tc.value}`} className="flex-1 cursor-pointer font-medium">{tc.label}</Label>
                        </Card>
                    ))}
                </RadioGroup>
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

                <RadioGroup
                    value={profile.taxRegime || ''}
                    onValueChange={(val) => setProfile(p => {
                        const nextRegime = val as 'PROGRESSIVE' | 'FLAT_RATE' | 'LUMP_SUM';
                        const nextFilingMode =
                            (nextRegime === 'FLAT_RATE' || nextRegime === 'LUMP_SUM') &&
                            p.filingMode &&
                            p.filingMode !== 'INDIVIDUAL'
                                ? 'INDIVIDUAL'
                                : p.filingMode;
                        return { ...p, taxRegime: nextRegime, filingMode: nextFilingMode };
                    })}
                    className="space-y-3"
                >
                    {taxRegimes.map(tr => (
                        <Card key={tr.value} className="p-4 flex items-center space-x-3 hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, taxRegime: tr.value as any }))}>
                            <RadioGroupItem value={tr.value} id={`tr-${tr.value}`} />
                            <Label htmlFor={`tr-${tr.value}`} className="flex-1 cursor-pointer font-medium">{tr.label}</Label>
                        </Card>
                    ))}
                </RadioGroup>
            </div>
        );
    }

    return <div>Residence Step Logic Error: Unknown step {stepId}</div>;
};
