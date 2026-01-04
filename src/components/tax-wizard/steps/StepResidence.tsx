import React, { useState } from 'react';
import { StepProps } from '@/lib/wizard/types';
import { Plus, Trash2, Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
// Removed: Switch (unused)
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLanguage } from '@/i18n/LanguageContext';

// MVP: Bulgaria only. Other countries will be added when their tax rules are implemented.
// Country-specific rules are in: src/lib/tax/countries/{countryCode}/
const COUNTRIES = [
    { value: 'BG', label: 'Bulgaria' }
    // Future: UA, DE, PL, etc. - requires implementing country-specific tax rules
];

export const StepResidence: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { t } = useLanguage();
    const [open, setOpen] = useState(false);

    const updatePeriod = (index: number, field: string, value: string, type: 'residence' | 'work') => {
        setProfile(prev => {
            const list = type === 'residence' ? [...prev.residencePeriods] : [...prev.workPeriods];
            // @ts-ignore
            list[index] = { ...list[index], [field]: value };
            return type === 'residence' ? { ...prev, residencePeriods: list } : { ...prev, workPeriods: list };
        });
    };

    const addPeriod = (countryCode: string) => {
        setProfile(prev => {
            const exists = prev.residencePeriods.find(p => p.country === countryCode);
            if (exists) return prev;

            return {
                ...prev,
                residencePeriods: [...prev.residencePeriods, { country: countryCode, start: `${prev.taxYear}-01-01`, end: `${prev.taxYear}-12-31` }]
            };
        });
        setOpen(false);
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

    // --- STEP: RESIDENCE STATUS ---
    if (stepId === 'residence_status') {
        const statusTypes = [
            { value: 'TEMPORARY_PROTECTION', label: t('wizard.residence_status.types.TEMPORARY_PROTECTION') || 'Temporary Protection' },
            { value: 'WORK_VISA', label: t('wizard.residence_status.types.WORK_VISA') || 'Work Visa' },
            { value: 'FAMILY_VISA', label: t('wizard.residence_status.types.FAMILY_VISA') || 'Family Visa' },
            { value: 'PERMANENT_RESIDENCE', label: t('wizard.residence_status.types.PERMANENT_RESIDENCE') || 'Permanent Residence' },
            { value: 'OTHER', label: t('wizard.residence_status.types.OTHER') || 'Other' }
        ];

        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.residence_status.title') || "Residence Status in Bulgaria"}</h3>
                    <p className="text-muted-foreground">{t('wizard.residence_status.subtitle') || "What is your legal status in Bulgaria?"}</p>
                </div>

                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label>{t('wizard.residence_status.type') || 'Status Type'}</Label>
                        <Select
                            value={profile.residenceStatus?.type || ''}
                            onValueChange={(val: any) => setProfile(prev => ({
                                ...prev,
                                residenceStatus: { ...prev.residenceStatus, type: val } as any
                            }))}
                        >
                            <SelectTrigger><SelectValue placeholder={t('wizard.residence_status.selectStatus') || t('common.select') || "Select status..."} /></SelectTrigger>
                            <SelectContent>
                                {statusTypes.map(st => (
                                    <SelectItem key={st.value} value={st.value}>{st.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {profile.residenceStatus?.type && (
                        <>
                            <div className="space-y-2">
                                <Label>{t('wizard.residence_status.issueDate') || 'Issue Date'}</Label>
                                <Input
                                    type="date"
                                    value={profile.residenceStatus.issueDate || ''}
                                    onChange={(e) => setProfile(prev => ({
                                        ...prev,
                                        residenceStatus: { ...prev.residenceStatus, issueDate: e.target.value } as any
                                    }))}
                                />
                            </div>

                            {(profile.residenceStatus.type === 'TEMPORARY_PROTECTION' || profile.residenceStatus.type === 'WORK_VISA' || profile.residenceStatus.type === 'FAMILY_VISA') && (
                                <div className="space-y-2">
                                    <Label>{t('wizard.residence_status.expiryDate') || 'Expiry Date (if applicable)'}</Label>
                                    <Input
                                        type="date"
                                        value={profile.residenceStatus.expiryDate || ''}
                                        onChange={(e) => setProfile(prev => ({
                                            ...prev,
                                            residenceStatus: { ...prev.residenceStatus, expiryDate: e.target.value } as any
                                        }))}
                                    />
                                </div>
                            )}

                            {profile.residenceStatus.type === 'OTHER' && (
                                <div className="space-y-2">
                                    <Label>{t('wizard.residence_status.otherDescription') || 'Other Description'}</Label>
                                    <Input
                                        value={profile.residenceStatus.otherDescription || ''}
                                        onChange={(e) => setProfile(prev => ({
                                            ...prev,
                                            residenceStatus: { ...prev.residenceStatus, otherDescription: e.target.value } as any
                                        }))}
                                        placeholder={t('wizard.residence_status.otherDescription') || 'Describe your status'}
                                    />
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        );
    }

    // --- STEP 1: SELECT COUNTRY (MULTI-COUNTRY SUPPORT) ---
    if (stepId === 'residence_country') {
        const getCountryLabel = (code: string) => COUNTRIES.find(c => c.value === code)?.label || code;

        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.residence_country.title') || "Tax Residence Country"}</h3>
                    <p className="text-muted-foreground">{t('wizard.residence_country.subtitle') || "Select the country for your tax declaration. Currently only Bulgaria is supported."}</p>
                </div>

                <div className="space-y-4">
                    {/* Selected Countries List */}
                    <div className="flex flex-wrap gap-2">
                        {profile.residencePeriods.map((period, index) => (
                            <Badge key={index} variant="secondary" className="text-base py-1 px-3 flex items-center gap-2">
                                {getCountryLabel(period.country)}
                                <Trash2
                                    className="w-3 h-3 cursor-pointer hover:text-destructive transition-colors"
                                    onClick={() => removePeriod(index, 'residence')}
                                />
                            </Badge>
                        ))}
                    </div>

                    {/* Add Country Combobox - Always Visible */}
                    <div className="pt-2">
                        <Label className="mb-2 block">{t('wizard.residence_country.addCountry') || "Add Country"}</Label>
                        <Popover open={open} onOpenChange={setOpen}>
                            <PopoverTrigger asChild>
                                <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between">
                                    {t('common.selectCountry') || "Select country..."}
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[300px] p-0">
                                <Command>
                                    <CommandInput placeholder={t('wizard.residence_country.searchCountry') || "Search country..."} />
                                    <CommandList>
                                        <CommandEmpty>{t('wizard.residence_country.noCountryFound') || "No country found."}</CommandEmpty>
                                        <CommandGroup>
                                            {COUNTRIES.map((country) => (
                                                <CommandItem
                                                    key={country.value}
                                                    value={country.label}
                                                    onSelect={() => addPeriod(country.value)}
                                                >
                                                    <Check
                                                        className={cn(
                                                            "mr-2 h-4 w-4",
                                                            profile.residencePeriods.some(p => p.country === country.value) ? "opacity-100" : "opacity-0"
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
            </div>
        );
    }

    // --- STEP 2: TAX YEAR ---
    if (stepId === 'residence_year') {
        const years = [
            { value: 2024, label: '2024', desc: t('wizard.residence_year.current') || 'Current tax year (deadline: April 2025)' },
            { value: 2023, label: '2023', desc: t('wizard.residence_year.previous') || 'Previous year (overdue filing)' }
        ];

        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.residence_year.title') || "Tax Year"}</h3>
                    <p className="text-muted-foreground">{t('wizard.residence_year.subtitle') || "Select the year for your tax declaration."}</p>
                </div>

                <div className="grid gap-4">
                    {years.map(year => (
                        <Card
                            key={year.value}
                            className={`p-4 cursor-pointer border-2 transition-all ${profile.taxYear === year.value ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}
                            onClick={() => setProfile(p => ({ ...p, taxYear: year.value }))}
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

    // --- STEP 3: DATES (Period within year) ---
    if (stepId === 'residence_dates') {
        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.residence_dates.title') || "When were you in Bulgaria?"}</h3>
                    <p className="text-muted-foreground">
                        {t('wizard.residence_dates.subtitle') || "If you lived in Bulgaria for the full year, confirm the dates."}
                    </p>
                </div>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t('wizard.residence_dates.country') || 'Country'}</TableHead>
                            <TableHead>{t('wizard.residence_dates.startDate') || 'Start Date'}</TableHead>
                            <TableHead>{t('wizard.residence_dates.endDate') || 'End Date'}</TableHead>
                            <TableHead></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {profile.residencePeriods.map((period, index) => {
                            return (
                                <TableRow key={index}>
                                    <TableCell className="font-medium">{period.country === 'BG' ? 'Bulgaria' : period.country}</TableCell>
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
                                    <TableCell>
                                        <Button variant="ghost" size="icon" onClick={() => removePeriod(index, 'residence')}>
                                            <Trash2 className="w-4 h-4 text-destructive" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
                {profile.residencePeriods.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                        <p>{t('wizard.residence_dates.multiplePeriodsNote') || 'You can add multiple periods if you left and returned to Bulgaria during the tax year.'}</p>
                    </div>
                )}
                <Button variant="outline" onClick={() => {
                    const bgPeriod = profile.residencePeriods.find(p => p.country === 'BG');
                    if (!bgPeriod) {
                        addPeriod('BG');
                    }
                }} className="w-full">
                    <Plus className="w-4 h-4 mr-2" /> {t('wizard.residence_dates.addPeriod') || 'Add Period'}
                </Button>
            </div>
        );
    }

    // --- STEP 4: WORK MISMATCH CHECK ---
    if (stepId === 'work_mismatch_check') {
        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.work_mismatch.title') || "Did you work in a different country?"}</h3>
                    <p className="text-muted-foreground">
                        {t('wizard.work_mismatch.subtitle') || "Sometimes while living in one country, you physically perform work in another (e.g. cross-border commuter)."}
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
                            {t('wizard.work_mismatch.no') || 'No, I worked in Bulgaria'}
                        </Label>
                    </div>
                    <div className="flex items-center space-x-2 border p-4 rounded-lg hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, hasWorkLocationMismatch: true }))}>
                        <RadioGroupItem value="YES" id="wm-yes" />
                        <Label htmlFor="wm-yes" className="cursor-pointer flex-1">
                            {t('wizard.work_mismatch.yes') || 'Yes, I worked in a different country'}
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
                    <h3 className="text-xl font-medium mb-2">{t('wizard.work_details.title') || "Work Location Details"}</h3>
                    <p className="text-muted-foreground">{t('wizard.work_details.subtitle') || "Where did you physically perform your work?"}</p>
                </div>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t('wizard.work_details.country') || 'Country'}</TableHead>
                            <TableHead>{t('wizard.work_details.start') || 'Start'}</TableHead>
                            <TableHead>{t('wizard.work_details.end') || 'End'}</TableHead>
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
                    <Plus className="w-4 h-4 mr-2" /> {t('wizard.work_details.addWorkPeriod') || 'Add Work Period'}
                </Button>
            </div>
        );
    }

    // --- STEP 6: VITAL INTERESTS ---
    if (stepId === 'residence_vital_interests') {
        return (
            <div className="space-y-6 animate-in fade-in">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.vital_interests.title') || "Center of Vital Interests"}</h3>
                    <p className="text-muted-foreground">
                        {t('wizard.vital_interests.subtitle') || "Where was your center of vital interests in 2024?"}
                    </p>
                </div>

                <RadioGroup
                    value={profile.centerOfVitalInterests || ''}
                    onValueChange={(val) => setProfile(p => ({ ...p, centerOfVitalInterests: val }))}
                    className="space-y-3"
                >
                    <Card className="p-4 flex items-center space-x-3 hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, centerOfVitalInterests: 'BG' }))}>
                        <RadioGroupItem value="BG" id="vi-bg" />
                        <Label htmlFor="vi-bg" className="flex-1 cursor-pointer font-medium">{t('wizard.vital_interests.bulgaria') || 'Bulgaria'}</Label>
                    </Card>
                    <Card className="p-4 flex items-center space-x-3 hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, centerOfVitalInterests: 'ABROAD' }))}>
                        <RadioGroupItem value="ABROAD" id="vi-abroad" />
                        <Label htmlFor="vi-abroad" className="flex-1 cursor-pointer font-medium">{t('wizard.vital_interests.abroad') || 'Abroad'}</Label>
                    </Card>
                    <Card className="p-4 flex items-center space-x-3 hover:bg-slate-50 cursor-pointer" onClick={() => setProfile(p => ({ ...p, centerOfVitalInterests: 'UNCERTAIN' }))}>
                        <RadioGroupItem value="UNCERTAIN" id="vi-uncertain" />
                        <Label htmlFor="vi-uncertain" className="flex-1 cursor-pointer font-medium">{t('wizard.vital_interests.uncertain') || 'Uncertain / Other'}</Label>
                    </Card>
                </RadioGroup>
            </div>
        );
    }

    return <div>Residence Step Logic Error</div>;
};
