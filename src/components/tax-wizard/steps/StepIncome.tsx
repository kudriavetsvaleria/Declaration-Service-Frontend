import React, { useEffect, useState } from 'react';
import { StepProps } from '@/lib/wizard/types';
import { Plus, Trash2, Info, ChevronsUpDown, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
// Removed unused Table/TableBody/TableCell/TableHead/TableHeader/TableRow imports
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { TaxProfile } from '@/lib/tax/types';
import { useLanguage } from '@/i18n/LanguageContext';
import { Card } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getCountryCurrency } from '@/lib/tax/core/country-registry';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

const INCOME_CATEGORIES: Array<TaxProfile['incomes'][0]['category']> = [
    'EMPLOYMENT', 'BUSINESS', 'RENT', 'DIVIDEND', 'INTEREST', 'PENSION', 'ROYALTY', 'PROPERTY_SALE'
];

const CURRENCIES = ['BGN', 'EUR', 'USD', 'PLN', 'GBP', 'UAH'];

const SOURCE_COUNTRIES: { code: string; name: string }[] = [
    { code: 'UA', name: 'Ukraine' },
    { code: 'AT', name: 'Austria' },
    { code: 'BE', name: 'Belgium' },
    { code: 'BG', name: 'Bulgaria' },
    { code: 'HR', name: 'Croatia' },
    { code: 'CY', name: 'Cyprus' },
    { code: 'CZ', name: 'Czech Republic' },
    { code: 'DK', name: 'Denmark' },
    { code: 'EE', name: 'Estonia' },
    { code: 'FI', name: 'Finland' },
    { code: 'FR', name: 'France' },
    { code: 'DE', name: 'Germany' },
    { code: 'GR', name: 'Greece' },
    { code: 'HU', name: 'Hungary' },
    { code: 'IE', name: 'Ireland' },
    { code: 'IT', name: 'Italy' },
    { code: 'LV', name: 'Latvia' },
    { code: 'LT', name: 'Lithuania' },
    { code: 'LU', name: 'Luxembourg' },
    { code: 'MT', name: 'Malta' },
    { code: 'NL', name: 'Netherlands' },
    { code: 'PL', name: 'Poland' },
    { code: 'PT', name: 'Portugal' },
    { code: 'RO', name: 'Romania' },
    { code: 'SK', name: 'Slovakia' },
    { code: 'SI', name: 'Slovenia' },
    { code: 'ES', name: 'Spain' },
    { code: 'SE', name: 'Sweden' },
    { code: 'CH', name: 'Switzerland' },
    { code: 'NO', name: 'Norway' },
    { code: 'GB', name: 'United Kingdom' },
    { code: 'US', name: 'United States' },
    { code: 'CA', name: 'Canada' },
    { code: 'AU', name: 'Australia' },
    { code: 'IL', name: 'Israel' },
    { code: 'TR', name: 'Turkey' },
    { code: 'AE', name: 'UAE' },
];

interface CountryComboboxProps {
    value: string;
    onChange: (code: string) => void;
    placeholder?: string;
}
function CountryCombobox({ value, onChange, placeholder = 'Select country…' }: CountryComboboxProps) {
    const [open, setOpen] = useState(false);
    const selected = SOURCE_COUNTRIES.find(c => c.code === value);
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    className="flex items-center justify-between w-full h-10 px-3 py-2 text-sm bg-white border border-slate-200 rounded-md shadow-sm hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                    <span className={selected ? 'text-slate-900' : 'text-slate-400'}>
                        {selected ? `${selected.code} - ${selected.name}` : placeholder}
                    </span>
                    <ChevronsUpDown className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-0" align="start">
                <Command>
                    <CommandInput placeholder="Search country…" />
                    <CommandList>
                        <CommandEmpty>No country found.</CommandEmpty>
                        <CommandGroup>
                            {SOURCE_COUNTRIES.map(c => (
                                <CommandItem
                                    key={c.code}
                                    value={`${c.code} ${c.name}`}
                                    onSelect={() => { onChange(c.code); setOpen(false); }}
                                >
                                    <Check className={`mr-2 w-4 h-4 ${value === c.code ? 'opacity-100' : 'opacity-0'}`} />
                                    <span className="font-mono text-xs mr-2 text-slate-500">{c.code}</span>
                                    {c.name}
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}

const EMPTY_SOCIAL_INSURANCE = {
    isRegisteredInBG: false,
    isVoluntary: false,
    contributionsPaidInBG: 0,
    contributionsPaidInPL: 0,
    contributionsPaidInUkraine: 0
};
const EMPTY_FINANCIAL_ASSISTANCE = {
    receivedGovernmentAid: false,
    governmentAidDetails: [],
    receivedTransfers: false,
    transferDetails: [],
    receivedHumanitarianAid: false
};

export const StepIncome: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { t, language } = useLanguage();
    const tr = (key: string, fallback: string): string => {
        const value = t(key);
        return !value || value === key ? fallback : value;
    };
    const countryCode = (profile.residencePeriods[0]?.country || 'BG').toUpperCase();
    const isPoland = countryCode === 'PL';
    const isSpain = countryCode === 'ES';
    const isUkraine = countryCode === 'UA';
    const countryCurrency = getCountryCurrency(countryCode, profile.taxYear);
    const availableCurrencies = Array.from(new Set([countryCurrency, ...CURRENCIES]));
    const taxRegime = profile.taxRegime || 'PROGRESSIVE';
    const officialResourcesByCountry: Record<string, Array<{ label: string; url: string }>> = {
        PL: [
            { label: 'Twój e-PIT / e-Urzad Skarbowy', url: 'https://www.podatki.gov.pl/twoj-e-pit/' },
            { label: 'PIT information portal', url: 'https://www.podatki.gov.pl/pit/' }
        ],
        BG: [
            { label: 'NRA Bulgaria - personal income tax', url: 'https://nra.bg/wps/portal/nra/taxes/danak-vurhu-dohodite-na-fizicheski-lica/danak-vurhu-dohodite-na-fizicheskite-lica' },
            { label: 'NRA Bulgaria e-services portal', url: 'https://portal.nra.bg/' }
        ],
        DE: [
            { label: 'ELSTER online tax filing', url: 'https://www.elster.de/eportal/start' },
            { label: 'BMF income tax calculator', url: 'https://www.bmf-steuerrechner.de/ekst/eingabeformekst.xhtml' }
        ],
        ES: [
            { label: 'AEAT - IRPF portal', url: 'https://sede.agenciatributaria.gob.es/Sede/irpf.html' },
            { label: 'AEAT online filing and calendar', url: 'https://sede.agenciatributaria.gob.es/Sede/presentacion-declaraciones-calendario-contribuyente.html' }
        ],
        FR: [
            { label: 'impots.gouv.fr - declaration', url: 'https://www.impots.gouv.fr/accueil' },
            { label: 'service-public - income tax declaration guide', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/N247' }
        ],
        UA: [
            { label: 'State Tax Service of Ukraine', url: 'https://tax.gov.ua/en/' },
            { label: 'Taxpayer e-Cabinet', url: 'https://cabinet.tax.gov.ua/' }
        ]
    };
    const officialResources = officialResourcesByCountry[countryCode] || [];

    useEffect(() => {
        // Backfill old records: if source country is empty, default to selected tax country.
        setProfile(prev => {
            const fallbackCountry = (prev.residencePeriods[0]?.country || 'BG').toUpperCase();
            let changed = false;
            const incomes = prev.incomes.map(i => {
                if (i.sourceCountry == null) {
                    changed = true;
                    return { ...i, sourceCountry: fallbackCountry };
                }
                return i;
            });
            return changed ? { ...prev, incomes } : prev;
        });
    }, [setProfile, countryCode]);
    const normalizePolandProfile = (next: TaxProfile): TaxProfile => {
        if (!isPoland) return next;
        if ((next.taxRegime === 'LUMP_SUM' || next.taxRegime === 'FLAT_RATE') && next.filingMode && next.filingMode !== 'INDIVIDUAL') {
            return { ...next, filingMode: 'INDIVIDUAL' };
        }
        return next;
    };

    const isFilingModeCompatible = () => {
        if (!isPoland) return true;
        if (taxRegime === 'LUMP_SUM' || taxRegime === 'FLAT_RATE') {
            return (profile.filingMode || 'INDIVIDUAL') === 'INDIVIDUAL';
        }
        return true;
    };

    const isCategoryAllowed = (category: TaxProfile['incomes'][0]['category']) => {
        if (!isPoland) return true;
        if (taxRegime === 'LUMP_SUM') {
            return ['RENT', 'BUSINESS', 'FREELANCE', 'OTHER', 'DIVIDEND', 'INTEREST', 'PROPERTY_SALE'].includes(category);
        }
        if (taxRegime === 'FLAT_RATE') {
            return ['RENT', 'BUSINESS', 'FREELANCE', 'OTHER', 'DIVIDEND', 'INTEREST', 'PROPERTY_SALE'].includes(category);
        }
        return true;
    };

    const inferMainPitForm = (): 'PIT-28' | 'PIT-36' | 'PIT-37' => {
        if (!isPoland) return 'PIT-37';
        const categories = new Set(profile.incomes.map(i => i.category));
        const hasBusinessLike = categories.has('BUSINESS') || categories.has('FREELANCE') || categories.has('OTHER');
        const hasEmploymentLike = categories.has('EMPLOYMENT') || categories.has('PENSION');
        const hasForeignIncome = profile.incomes.some(i => (i.sourceCountry || countryCode).toUpperCase() !== 'PL');

        if (taxRegime === 'LUMP_SUM' && (categories.has('RENT') || hasBusinessLike)) return 'PIT-28';
        if (taxRegime === 'FLAT_RATE' || hasBusinessLike || hasForeignIncome) return 'PIT-36';
        if (hasEmploymentLike) return 'PIT-37';
        return 'PIT-36';
    };

    const addIncome = (category: TaxProfile['incomes'][0]['category'] = 'EMPLOYMENT') => {
        const newId = typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `income_${Date.now()}`;

        const monthlyCategories: Array<TaxProfile['incomes'][0]['category']> = ['EMPLOYMENT', 'PENSION'];
        const defaultPeriod = monthlyCategories.includes(category) ? 'MONTH' : 'YEAR';

        setProfile(prev => ({
            ...prev,
            incomes: [
                ...prev.incomes,
                {
                    id: newId,
                    category,
                    sourceCountry: countryCode,
                    grossAmount: 0,
                    taxWithheld: 0,
                    hasProofOfTax: false,
                    pitPaid: false,
                    esvPaid: false,
                    currency: countryCurrency,
                    period: defaultPeriod,
                    monthsActive: 12
                }
            ]
        }));
    };

    const removeIncome = (index: number) => {
        setProfile(prev => {
            const newIncomes = [...prev.incomes];
            newIncomes.splice(index, 1);
            return { ...prev, incomes: newIncomes };
        });
    };

    const updateIncome = (index: number, field: keyof TaxProfile['incomes'][0], value: any) => {
        setProfile(prev => {
            const newIncomes = [...prev.incomes];
            newIncomes[index] = {
                ...newIncomes[index],
                [field]: value
            };
            return { ...prev, incomes: newIncomes };
        });
    };

    // --- SUB-STEP 1: INTRO / CATEGORIES ---
    if (stepId === 'income_intro') {
        const hasCategory = (cat: string) => profile.incomes.some(i => i.category === cat);

        const toggleCategory = (cat: TaxProfile['incomes'][0]['category']) => {
            if (!isCategoryAllowed(cat) && isPoland) {
                setProfile(prev => ({ ...prev, taxRegime: 'PROGRESSIVE' }));
            }
            if (hasCategory(cat)) {
                setProfile(prev => ({
                    ...prev,
                    incomes: prev.incomes.filter(i => i.category !== cat)
                }));
            } else {
                addIncome(cat);
            }
        };

        return (
            <div className="space-y-8 animate-in fade-in max-w-4xl">
                <div className="border-b border-slate-200 pb-6">
                    <h3 className="text-2xl font-bold text-slate-900 mb-3">{t('wizard.income.title') || 'Джерела доходу'}</h3>
                    <p className="text-slate-600 leading-relaxed">{t('wizard.income.subtitle') || 'Задекларуйте весь дохід, отриманий у 2024 році.'}</p>
                </div>

                {officialResources.length > 0 && (
                    <Card className="p-5 border-slate-200 bg-slate-50">
                        <h4 className="font-semibold text-slate-900 mb-3">{tr('wizard.income.officialResources', 'Official resources for')} {countryCode}</h4>
                        <div className="space-y-2">
                            {officialResources.map((resource) => (
                                <a
                                    key={resource.url}
                                    href={resource.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block text-sm text-blue-700 hover:underline"
                                >
                                    {resource.label}
                                </a>
                            ))}
                        </div>
                    </Card>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {INCOME_CATEGORIES.map(cat => (
                        (() => {
                            const allowed = isCategoryAllowed(cat);
                            return (
                        <Card
                            key={cat}
                            className={`p-5 transition-all border-2 ${
                                allowed ? 'cursor-pointer hover:shadow-md' : 'opacity-60 cursor-not-allowed'
                            } ${
                                hasCategory(cat) 
                                    ? 'border-primary bg-primary/5 shadow-sm' 
                                    : 'border-slate-200 hover:border-primary/50 bg-white'
                            }`}
                            onClick={() => allowed && toggleCategory(cat)}
                        >
                            <div className="flex items-start space-x-3">
                                <Checkbox
                                    checked={hasCategory(cat)}
                                    id={`cat-${cat}`}
                                    className="pointer-events-none mt-1"
                                />
                                <Label htmlFor={`cat-${cat}`} className="cursor-pointer font-semibold flex-1 pointer-events-none text-slate-700">
                                    {t(`wizard.income.cat.${cat}`) || cat}
                                </Label>
                            </div>
                            {!allowed && isPoland && (
                                <p className="text-xs text-amber-700 mt-2">
                                    {t('wizard.income.notAllowedForRegime') || 'Недоступно для обраного режиму оподаткування'}
                                </p>
                            )}
                        </Card>
                            );
                        })()
                    ))}
                </div>

                {/* Zero Income Confirmation */}
                {profile.incomes.length === 0 && (
                    <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                        <p className="text-sm text-amber-800 font-medium">
                            {t('wizard.income.zeroIncomeHint') || `Якщо у вас не було доходу у ${profile.taxYear}, можете перейти далі. Інакше виберіть хоча б одну категорію доходу вище.`}
                        </p>
                    </div>
                )}

                {profile.incomes.length > 0 && (
                    <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                        <p className="text-sm text-green-800 font-medium">
                            {t('wizard.income.selectedCount') || `✓ Обрано категорій доходу: ${profile.incomes.length}. Перейдіть далі, щоб заповнити деталі.`}
                        </p>
                    </div>
                )}

                {isPoland && (
                    <Card className="p-5 border-slate-200">
                        <h4 className="font-semibold text-slate-900 mb-4">
                            {t('wizard.income.plSettingsTitle') || 'Додаткові параметри для Польщі'}
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label className="inline-flex items-center gap-1.5">
                                    {t('wizard.income.filingMode') || 'Режим подання декларації'}
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <button type="button" className="text-slate-400 hover:text-slate-600">
                                                <Info className="w-3.5 h-3.5" />
                                            </button>
                                        </TooltipTrigger>
                                        <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                            {t('wizard.help.filingMode') || 'Filing mode defines how your declaration is submitted: individually, jointly with spouse, or as a single parent.'}
                                        </TooltipContent>
                                    </Tooltip>
                                </Label>
                                <Select
                                    value={profile.filingMode || 'INDIVIDUAL'}
                                    onValueChange={(val: 'INDIVIDUAL' | 'JOINT_SPOUSE' | 'SINGLE_PARENT') => {
                                        setProfile(p => {
                                            let next: TaxProfile = { ...p, filingMode: val };
                                            if ((p.taxRegime === 'LUMP_SUM' || p.taxRegime === 'FLAT_RATE') && val !== 'INDIVIDUAL') {
                                                next = { ...next, taxRegime: 'PROGRESSIVE' };
                                            }
                                            return normalizePolandProfile(next);
                                        });
                                    }}
                                >
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="INDIVIDUAL">{t('wizard.income.filingMode.individual') || 'Індивідуально'}</SelectItem>
                                        <SelectItem value="JOINT_SPOUSE">{t('wizard.income.filingMode.joint') || 'Спільно з подружжям'}</SelectItem>
                                        <SelectItem value="SINGLE_PARENT">{t('wizard.income.filingMode.singleParent') || 'Одинока мати/батько'}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {profile.filingMode === 'JOINT_SPOUSE' && (
                                <div className="space-y-2">
                                    <Label>{t('wizard.income.spouseIncome') || 'Річний дохід подружжя'}</Label>
                                    <div className="flex gap-2">
                                        <Select
                                            value={profile.spouseAnnualIncomeCurrency || countryCurrency}
                                            onValueChange={(val) => setProfile(p => ({ ...p, spouseAnnualIncomeCurrency: val }))}
                                        >
                                            <SelectTrigger className="w-[110px]"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                {availableCurrencies.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                        <Input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={profile.spouseAnnualIncome || ''}
                                            onChange={(e) => setProfile(p => ({ ...p, spouseAnnualIncome: parseFloat(e.target.value) || 0 }))}
                                            placeholder="0.00"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label>{t('wizard.income.taxpayerBirthDate') || 'Дата народження платника податків'}</Label>
                                <Input
                                    type="date"
                                    value={profile.taxpayerBirthDate || ''}
                                    onChange={(e) => setProfile(p => ({ ...p, taxpayerBirthDate: e.target.value }))}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>{t('wizard.income.under26Relief') || 'Пільга для осіб до 26 років (ulga dla mlodych)'}</Label>
                                <div className="flex items-center gap-3">
                                    <Switch
                                        checked={!!profile.under26Relief}
                                        onCheckedChange={(checked) => setProfile(p => ({ ...p, under26Relief: checked }))}
                                    />
                                    <span className="text-sm text-slate-600">{profile.under26Relief ? (t('common.yes') || 'Так') : (t('common.no') || 'Ні')}</span>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label className="inline-flex items-center gap-1.5">
                                    {t('wizard.income.kupMode') || 'Витрати на отримання доходу (KUP)'}
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <button type="button" className="text-slate-400 hover:text-slate-600">
                                                <Info className="w-3.5 h-3.5" />
                                            </button>
                                        </TooltipTrigger>
                                        <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                            {t('wizard.help.kupMode') || 'KUP are deductible work-related costs. Standard/increased are fixed options; actual means entering documented real expenses.'}
                                        </TooltipContent>
                                    </Tooltip>
                                </Label>
                                <Select
                                    value={profile.employmentCostMode || 'STANDARD'}
                                    onValueChange={(val: 'STANDARD' | 'INCREASED' | 'ACTUAL') => setProfile(p => ({ ...p, employmentCostMode: val }))}
                                >
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="STANDARD">{t('wizard.income.kup.standard') || 'Стандартні'}</SelectItem>
                                        <SelectItem value="INCREASED">{t('wizard.income.kup.increased') || 'Підвищені'}</SelectItem>
                                        <SelectItem value="ACTUAL">{t('wizard.income.kup.actual') || 'Фактичні'}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {profile.employmentCostMode === 'ACTUAL' && (
                                <div className="space-y-2">
                                    <Label>{t('wizard.income.kupAmount') || 'Сума фактичних KUP (PLN/рік)'}</Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={profile.employmentCostAmount || ''}
                                        onChange={(e) => setProfile(p => ({ ...p, employmentCostAmount: parseFloat(e.target.value) || 0 }))}
                                    />
                                </div>
                            )}

                            {profile.taxRegime === 'LUMP_SUM' && (
                                <div className="space-y-2">
                                    <Label>{t('wizard.income.lumpSumRate') || 'Ставка ryczalt'}</Label>
                                    <Select
                                        value={String(profile.lumpSumRate || 0.085)}
                                        onValueChange={(val) => setProfile(p => ({ ...p, lumpSumRate: parseFloat(val) }))}
                                    >
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="0.02">2%</SelectItem>
                                            <SelectItem value="0.03">3%</SelectItem>
                                            <SelectItem value="0.055">5.5%</SelectItem>
                                            <SelectItem value="0.085">8.5%</SelectItem>
                                            <SelectItem value="0.12">12%</SelectItem>
                                            <SelectItem value="0.14">14%</SelectItem>
                                            <SelectItem value="0.15">15%</SelectItem>
                                            <SelectItem value="0.17">17%</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label className="inline-flex items-center gap-1.5">
                                    {t('wizard.income.foreignTaxMethod') || 'Метод уникнення подвійного оподаткування'}
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <button type="button" className="text-slate-400 hover:text-slate-600">
                                                <Info className="w-3.5 h-3.5" />
                                            </button>
                                        </TooltipTrigger>
                                        <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                            {t('wizard.help.foreignTaxMethod') || 'Exemption excludes foreign income from local tax base; credit keeps income in base but subtracts tax paid abroad within limits.'}
                                        </TooltipContent>
                                    </Tooltip>
                                </Label>
                                <Select
                                    value={profile.foreignTaxRelief?.method || 'NONE'}
                                    onValueChange={(val: 'NONE' | 'EXEMPTION' | 'CREDIT') =>
                                        setProfile(p => ({
                                            ...p,
                                            foreignTaxRelief: {
                                                ...(p.foreignTaxRelief || { foreignTaxPaid: 0, currency: countryCurrency }),
                                                method: val
                                            }
                                        }))
                                    }
                                >
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">{t('wizard.income.foreignTax.none') || 'Не застосовувати'}</SelectItem>
                                        <SelectItem value="EXEMPTION">{t('wizard.income.foreignTax.exemption') || 'Звільнення (exemption)'}</SelectItem>
                                        <SelectItem value="CREDIT">{t('wizard.income.foreignTax.credit') || 'Залік податку (credit)'}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {profile.foreignTaxRelief?.method === 'CREDIT' && (
                                <div className="space-y-2">
                                    <Label>{t('wizard.income.foreignTaxPaid') || 'Податок, сплачений за кордоном'}</Label>
                                    <div className="flex gap-2">
                                        <Select
                                            value={profile.foreignTaxRelief?.currency || countryCurrency}
                                            onValueChange={(val) =>
                                                setProfile(p => ({
                                                    ...p,
                                                    foreignTaxRelief: {
                                                        ...(p.foreignTaxRelief || { method: 'CREDIT', foreignTaxPaid: 0 }),
                                                        currency: val
                                                    }
                                                }))
                                            }
                                        >
                                            <SelectTrigger className="w-[110px]"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                {availableCurrencies.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                        <Input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={profile.foreignTaxRelief?.foreignTaxPaid || ''}
                                            onChange={(e) =>
                                                setProfile(p => ({
                                                    ...p,
                                                    foreignTaxRelief: {
                                                        ...(p.foreignTaxRelief || { method: 'CREDIT', currency: countryCurrency }),
                                                        foreignTaxPaid: parseFloat(e.target.value) || 0
                                                    }
                                                }))
                                            }
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {!isFilingModeCompatible() && (
                            <div className="mt-4 p-3 rounded-md border border-amber-300 bg-amber-50 text-amber-800 text-sm">
                                {t('wizard.income.compatibilityWarning') || 'Обраний режим подання може бути несумісний з поточним податковим режимом. Перевірте вимоги до PIT-форми.'}
                            </div>
                        )}
                        <div className="mt-4 p-3 rounded-md border border-slate-200 bg-slate-50 text-slate-700 text-sm">
                            {(t('wizard.income.mainPitForm') || 'Ймовірна основна PIT-форма') + ': '}
                            <span className="font-semibold">{inferMainPitForm()}</span>
                        </div>
                    </Card>
                )}

                {/* ── Spain: autonomous community ── */}
                {isSpain && (
                    <Card className="p-5 border-slate-200">
                        <h4 className="font-semibold text-slate-900 mb-3">
                            {t('wizard.income.esAutonomousTitle')}
                        </h4>
                        <p className="text-xs text-slate-500 mb-4">
                            {t('wizard.income.esAutonomousSubtitle')}
                        </p>
                        <div className="space-y-2 max-w-sm">
                            <Label>{t('wizard.income.esAutonomousLabel')}</Label>
                            <Select
                                value={profile.autonomousCommunity || '__none__'}
                                onValueChange={(val) => setProfile(p => ({ ...p, autonomousCommunity: val === '__none__' ? undefined : val }))}
                            >
                                <SelectTrigger><SelectValue placeholder={t('wizard.income.esAutonomousPlaceholder')} /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="__none__">{t('wizard.income.esAutonomousNone')}</SelectItem>
                                    <SelectItem value="MAD">Comunidad de Madrid</SelectItem>
                                    <SelectItem value="CAT">Cataluña</SelectItem>
                                    <SelectItem value="AND">Andalucía</SelectItem>
                                    <SelectItem value="VAL">Comunitat Valenciana</SelectItem>
                                    <SelectItem value="GAL">Galicia</SelectItem>
                                    <SelectItem value="ARA">Aragón</SelectItem>
                                    <SelectItem value="AST">Asturias</SelectItem>
                                    <SelectItem value="CAN">Canarias</SelectItem>
                                    <SelectItem value="BAL">Illes Balears</SelectItem>
                                    <SelectItem value="MUR">Región de Murcia</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        {profile.autonomousCommunity && (
                            <div className="mt-3 p-2 rounded bg-blue-50 border border-blue-200 text-xs text-blue-800">
                                {t('wizard.income.esAutonomousActiveHint')}
                            </div>
                        )}
                    </Card>
                )}

                {/* ── Poland: entrepreneur checkbox (affects IKZE cap) ── */}
                {isPoland && (
                    <Card className="p-5 border-slate-200">
                        <h4 className="font-semibold text-slate-900 mb-3">{t('wizard.income.plEntrepreneurTitle')}</h4>
                        <div className="flex items-center gap-3">
                            <Switch
                                checked={!!profile.plIsEntrepreneur}
                                onCheckedChange={(checked) => setProfile(p => ({ ...p, plIsEntrepreneur: checked }))}
                                id="pl-entrepreneur"
                            />
                            <Label htmlFor="pl-entrepreneur" className="text-sm">
                                {t('wizard.income.plEntrepreneurLabel')}
                            </Label>
                        </div>
                        <p className="text-xs text-slate-500 mt-2">
                            {t('wizard.income.plEntrepreneurHint')}
                        </p>
                    </Card>
                )}

                {/* ── Ukraine FOP: actual ЄСВ (обов'язково з 2024) ── */}
                {isUkraine && profile.entrepreneurStatus === 'FOP' && profile.taxYear >= 2024 && (() => {
                    // Мін. зарплати по роках (ст. 8 Закону про ЄСВ, 22% від мін.зп на 01.01)
                    const FOP_MIN_WAGE: Record<number, number> = { 2024: 7100, 2025: 8000, 2026: 8647 };
                    const minWage = FOP_MIN_WAGE[profile.taxYear] ?? 8000;
                    const uscMonthly = Math.round(minWage * 0.22 * 100) / 100;
                    const uscAnnual  = Math.round(uscMonthly * 12 * 100) / 100;
                    const fmtUAH = (n: number) => n.toLocaleString('uk-UA', { maximumFractionDigits: 2 });
                    const yr = String(profile.taxYear);
                    return (
                        <Card className="p-5 border-slate-200">
                            <h4 className="font-semibold text-slate-900 mb-3">{t('wizard.income.uaFopUscTitle')}</h4>
                            <p className="text-xs text-slate-500 mb-3">
                                {profile.taxYear === 2024
                                    ? t('wizard.income.uaFopUscDesc2024')
                                    : t('wizard.income.uaFopUscDescOther', { year: yr })}
                                {' '}{t('wizard.income.uaFopUscMinDetails', { year: yr, monthly: fmtUAH(uscMonthly), minWage: fmtUAH(minWage), annual: fmtUAH(uscAnnual) })}
                                {' '}{tr('wizard.income.uaFopUscOverride', 'Якщо сплатили іншу суму — вкажіть фактичну.')}
                            </p>
                            <div className="space-y-2 max-w-xs">
                                <Label>{tr('wizard.income.uaFopUscActualLabel', 'Фактично сплачений ЄСВ за рік (UAH)')}</Label>
                                <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder={`${tr('wizard.income.uaFopUscMinPlaceholder', 'Мінімум')}: ${fmtUAH(uscAnnual)}`}
                                    value={profile.fopUscActual ?? ''}
                                    onChange={(e) => {
                                        const val = e.target.value === '' ? undefined : parseFloat(e.target.value) || 0;
                                        setProfile(p => ({ ...p, fopUscActual: val }));
                                    }}
                                />
                                {profile.fopUscActual !== undefined && (
                                    <p className="text-xs text-slate-500">
                                        {tr('wizard.income.uaFopUscOverrideNote', 'Розрахунок використає введену суму замість мінімального автоматичного значення.')}
                                    </p>
                                )}
                            </div>
                        </Card>
                    );
                })()}

            </div>
        );
    }

    // --- SUB-STEP 2: LIST / DETAILS ---
    if (stepId === 'income_list') {
        // PL: ryczałt/liniowy regimes require JDG status.
        const plRegime = isPoland ? (profile.taxRegime || 'PROGRESSIVE') : 'PROGRESSIVE';
        const plRegimeRequiresJdg = isPoland && (plRegime === 'LUMP_SUM' || plRegime === 'FLAT_RATE');
        const plRegimeIncompatible = plRegimeRequiresJdg && profile.selfEmployedStatus !== 'JDG';
        // Categories where employer handles tax - user enters NET income
        const isEmployerPaidCategory = (cat: string) => ['EMPLOYMENT', 'PENSION'].includes(cat);
        // Categories where user might self-pay or have withholding
        const showTaxInput = (cat: string) => ['FREELANCE', 'BUSINESS', 'RENT', 'DIVIDEND', 'INTEREST', 'ROYALTY', 'PROPERTY_SALE', 'OTHER'].includes(cat);

        const isBG = (profile.residencePeriods[0]?.country || '').toUpperCase() === 'BG';

        // BG self-employed: their self-employment revenue is entered in selfemployed_financials.
        // Here they can only add PASSIVE income (rent, dividends, interest, property sales).
        // Employment, freelance, business categories are blocked to avoid double-counting.
        const isBGSelfEmployed = isBG && profile.selfEmployedStatus && profile.selfEmployedStatus !== 'NONE';
        const BG_SE_PASSIVE_CATEGORIES = new Set(['RENT', 'DIVIDEND', 'INTEREST', 'PROPERTY_SALE']);
        const isBgSeStepCategoryAllowed = (cat: string) =>
            !isBGSelfEmployed || BG_SE_PASSIVE_CATEGORIES.has(cat);

        // Build a map of country → months of residence (approx, from periods)
        const residenceMonthsMap: Record<string, number> = {};
        for (const period of profile.residencePeriods) {
            const cc = period.country.toUpperCase();
            const start = new Date(period.start);
            const end = new Date(period.end);
            const days = Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000));
            residenceMonthsMap[cc] = (residenceMonthsMap[cc] || 0) + days;
        }
        // Convert accumulated days → capped months
        for (const cc of Object.keys(residenceMonthsMap)) {
            residenceMonthsMap[cc] = Math.min(12, Math.ceil(residenceMonthsMap[cc] / 30.44));
        }

        return (
            <div className="space-y-4 animate-in fade-in max-w-5xl">
                {plRegimeIncompatible && (
                    <Card className="p-4 border-2 border-red-300 bg-red-50">
                        <p className="text-sm font-semibold text-red-800 mb-1">
                            {t('wizard.income.regimeRequiresJdgTitle') || 'Цей режим доступний лише для JDG'}
                        </p>
                        <p className="text-xs text-red-700 leading-relaxed">
                            {t('wizard.income.regimeRequiresJdgBody') || 'Ryczałt (LUMP_SUM) і Liniowy 19% (FLAT_RATE) — це режими виключно для індивідуальних підприємців (JDG). Поверніться на крок «Самозайнятість» і оберіть JDG, або змініть податковий режим на прогресивний.'}
                        </p>
                    </Card>
                )}
                <div className="pb-1">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.income.title') || 'Джерела доходу'}</h3>
                    <p className="text-slate-600 leading-relaxed">
                        {isBGSelfEmployed
                            ? `Ваш дохід від самозайнятості вже введений на попередньому кроці. Тут вкажіть ІНШІ доходи за ${profile.taxYear} рік: оренда, дивіденди, відсотки, продаж майна.`
                            : (t('wizard.income.listSubtitle') || `Додайте всі джерела доходу, отримані у ${profile.taxYear} році. Для кожного вкажіть суму та дані про сплачені податки.`)}
                    </p>
                </div>

                <div className="space-y-6">
                    {profile.incomes.map((income, index) => {
                        const isEmployerPaid = isEmployerPaidCategory(income.category);
                        const canShowTax = showTaxInput(income.category);
                        // One-time events — no period/months selector needed
                        const isOneTimeIncome = ['PROPERTY_SALE', 'DIVIDEND', 'INTEREST'].includes(income.category);
                        // Ukraine: employment income from UA source - employer pays ЄСВ on top, employee pays ПДФО+ВЗ
                        const isUaSource = (income.sourceCountry || countryCode).toUpperCase() === 'UA';
                        const isUaEmployer = isUkraine && isEmployerPaid && isUaSource;
                        // Months-in-country context for the months-active field
                        const srcCountry = (income.sourceCountry || countryCode).toUpperCase();
                        const isSameCountry = srcCountry === countryCode;
                        const residenceMonthsForCountry = residenceMonthsMap[countryCode] ?? 12;
                        const hasPartialResidence = residenceMonthsForCountry < 12;
                        const activeMonths = income.monthsActive ?? 12;
                        const monthsExceedResidence = isSameCountry && hasPartialResidence && activeMonths > residenceMonthsForCountry;
                        // Tax withheld validation
                        const annualGross = (income.grossAmount || 0) * ((income.period || 'YEAR') === 'MONTH' ? activeMonths : 1);
                        const withheldExceedsIncome = income.taxWithheld > 0 && income.taxWithheld > annualGross;

                        return (
                            <Card key={income.id} className="overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                                <div className="grid grid-cols-1 md:grid-cols-2">

                                    {/* LEFT COLUMN: Category + Income Amount + Months + Annual */}
                                    <div className="px-6 pt-6 pb-3 space-y-5">

                                        {/* Category */}
                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold text-slate-700">{t('wizard.income.category') || 'Категорія'}</Label>
                                            <Select
                                                value={income.category}
                                                onValueChange={(val: any) => {
                                                    if (!isCategoryAllowed(val) && isPoland) {
                                                        setProfile(prev => {
                                                            const newIncomes = [...prev.incomes];
                                                            newIncomes[index] = { ...newIncomes[index], category: val };
                                                            return { ...prev, taxRegime: 'PROGRESSIVE', incomes: newIncomes };
                                                        });
                                                        return;
                                                    }
                                                    updateIncome(index, 'category', val);
                                                }}
                                            >
                                                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    {INCOME_CATEGORIES.map(cat => (
                                                        <SelectItem
                                                            key={cat}
                                                            value={cat}
                                                            disabled={!isCategoryAllowed(cat) || !isBgSeStepCategoryAllowed(cat)}
                                                        >
                                                            {t(`wizard.income.cat.${cat}`) || cat}
                                                            {isBGSelfEmployed && !BG_SE_PASSIVE_CATEGORIES.has(cat) ? ' (введено вище)' : ''}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            {isPoland && !isCategoryAllowed(income.category) && (
                                                <p className="text-xs text-amber-700">
                                                    {t('wizard.income.categoryConflict') || 'Ця категорія не сумісна з обраним режимом. Змініть категорію або податковий режим.'}
                                                </p>
                                            )}
                                            {income.category === 'PENSION' && (() => {
                                                const pensionMlRate = (profile.taxYear || 2025) >= 2025 ? 5 : 1.5;
                                                return (
                                                    <div className="flex items-start gap-2 p-2.5 rounded-md bg-blue-500/10 border border-blue-500/20">
                                                        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-blue-400" />
                                                        <p className="text-xs text-slate-600 leading-relaxed">
                                                            {language === 'uk'
                                                                ? `Державна пенсія з ПФУ звільнена від ПДФО (ст. 164.2.19 ПКУ). Вкажіть тут лише недержавну (корпоративну) або іноземну пенсію - вона оподатковується за ставкою 18% + ${pensionMlRate}% ВЗ.`
                                                                : `State pension from the Ukrainian Pension Fund is exempt from income tax. Enter here only non-state (corporate) or foreign pension - it is taxed at 18% PIT + ${pensionMlRate}% ML.`}
                                                        </p>
                                                    </div>
                                                );
                                            })()}
                                        </div>

                                        {/* Income amount */}
                                        <div className="space-y-2">
                                            <Label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                                                {isEmployerPaid && (income.hasProofOfTax || (income.taxWithheld ?? 0) > 0)
                                                    ? (t('wizard.income.net_label') || 'Чистий дохід (після утримань)')
                                                    : (t('wizard.income.gross_label') || 'Валовий дохід (до утримань)')}
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <button type="button" className="text-slate-400 hover:text-slate-600">
                                                            <Info className="w-4 h-4" />
                                                        </button>
                                                    </TooltipTrigger>
                                                    <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                                        {t('wizard.help.grossNet') || 'Gross is before tax and deductions. Net is take-home amount after withholdings.'}
                                                    </TooltipContent>
                                                </Tooltip>
                                            </Label>
                                            <div className="flex flex-col gap-2">
                                                {/* Row 1: currency + amount (full width) */}
                                                <div className="flex gap-2">
                                                    <Select
                                                        value={income.currency || countryCurrency}
                                                        onValueChange={(val: any) => updateIncome(index, 'currency', val)}
                                                    >
                                                        <SelectTrigger className="w-[80px] h-10 flex-shrink-0"><SelectValue /></SelectTrigger>
                                                        <SelectContent>
                                                            {availableCurrencies.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                    <Input
                                                        type="number" min="0" step="0.01"
                                                        value={income.grossAmount || ''}
                                                        onChange={(e) => updateIncome(index, 'grossAmount', parseFloat(e.target.value) || 0)}
                                                        placeholder="0.00"
                                                        className="h-10 text-base flex-1 min-w-0"
                                                    />
                                                </div>
                                                {/* Row 2: period selector (full width on its own line) */}
                                                {!isOneTimeIncome && (
                                                    <Select
                                                        value={income.period || 'YEAR'}
                                                        onValueChange={(val: 'MONTH' | 'YEAR') => {
                                                            setProfile(prev => {
                                                                const newIncomes = [...prev.incomes];
                                                                const current = newIncomes[index];
                                                                newIncomes[index] = {
                                                                    ...current,
                                                                    period: val,
                                                                    monthsActive: val === 'MONTH'
                                                                        ? Math.min(12, Math.max(1, current.monthsActive || 12))
                                                                        : current.monthsActive
                                                                };
                                                                return { ...prev, incomes: newIncomes };
                                                            });
                                                        }}
                                                    >
                                                        <SelectTrigger className="w-full h-10"><SelectValue /></SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="MONTH">{t('wizard.income.period.month') || 'Місяць'}</SelectItem>
                                                            <SelectItem value="YEAR">{t('wizard.income.period.year') || 'Рік'}</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                )}
                                            </div>
                                            {isEmployerPaid && (
                                                <div className="p-3 bg-blue-50 border border-blue-200 rounded-md text-xs text-blue-800">
                                                    {isUaEmployer
                                                        ? tr('wizard.income.ua_employer_note', 'Введіть суму доходу з довідки 1-ДФ (нарахований дохід) або суму, яку отримали на руки.')
                                                        : t('wizard.income.employer_note')}
                                                </div>
                                            )}
                                        </div>

                                        {/* Months active + annual sum (MONTH) / monthly breakdown (YEAR) */}
                                        {!isOneTimeIncome && (income.period || 'YEAR') === 'MONTH' ? (
                                            <div className="space-y-2">
                                                <Label className="text-xs font-semibold text-slate-700">
                                                    {t('wizard.income.months_active_label') || 'Скільки місяців ви отримували цей дохід?'}
                                                </Label>
                                                <div className="flex items-center gap-2">
                                                    <Input
                                                        type="number" min="1" max="12"
                                                        value={activeMonths}
                                                        onChange={(e) => {
                                                            const raw = parseInt(e.target.value || '12', 10);
                                                            updateIncome(index, 'monthsActive', Number.isFinite(raw) ? Math.min(12, Math.max(1, raw)) : 12);
                                                        }}
                                                        className={`h-9 w-28 ${monthsExceedResidence ? 'border-amber-400 focus-visible:ring-amber-400' : ''}`}
                                                    />
                                                    {isSameCountry && hasPartialResidence ? (
                                                        <span className={`text-xs ${monthsExceedResidence ? 'text-amber-600 font-medium' : 'text-slate-500'}`}>
                                                            {t('wizard.income.months_of_residence_hint', { months: String(residenceMonthsForCountry), country: countryCode })}
                                                            {monthsExceedResidence && ' ⚠'}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-slate-500">
                                                            {t('wizard.income.months_active_hint') || '1–12 місяців'}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-sm text-slate-700">
                                                    {t('wizard.income.months_active_annual_preview') || 'Річна сума'}:{' '}
                                                    <span className="font-semibold">
                                                        {((income.grossAmount || 0) * activeMonths).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </span>
                                                </p>
                                            </div>
                                        ) : !isOneTimeIncome && (income.grossAmount || 0) > 0 && (
                                            <p className="text-sm text-slate-700">
                                                {t('wizard.income.annual_monthly_preview') || 'За місяць'}:{' '}
                                                <span className="font-semibold">
                                                    {((income.grossAmount || 0) / 12).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </span>
                                                {' '}<span className="text-slate-500 text-xs">{income.currency || ''}</span>
                                            </p>
                                        )}


                                        {/* BG PROPERTY_SALE */}
                                        {income.category === 'PROPERTY_SALE' && countryCode === 'BG' && (
                                            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md animate-in fade-in space-y-3">
                                                <Label className="text-xs font-semibold text-emerald-900 block">
                                                    {t('wizard.income.bgPropertySaleTitle')}
                                                </Label>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div className="space-y-1">
                                                        <Label className="text-xs">{t('wizard.income.propertyTypeLabel')}</Label>
                                                        <Select
                                                            value={income.propertySaleType || ''}
                                                            onValueChange={(val: any) => updateIncome(index, 'propertySaleType', val)}
                                                        >
                                                            <SelectTrigger className="h-9"><SelectValue placeholder={t('wizard.income.propertyTypePlaceholder')} /></SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="RESIDENTIAL_PRIMARY">{t('wizard.income.propertyPrimary')}</SelectItem>
                                                                <SelectItem value="RESIDENTIAL_OTHER">{t('wizard.income.propertyResidentialOther')}</SelectItem>
                                                                <SelectItem value="COMMERCIAL">{t('wizard.income.propertyCommercial')}</SelectItem>
                                                                <SelectItem value="LAND">{t('wizard.income.propertyLand')}</SelectItem>
                                                                <SelectItem value="OTHER">{t('wizard.income.propertyOther')}</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-1">
                                                        <Label className="text-xs">{t('wizard.income.propertyYearsOwned')}</Label>
                                                        <Input
                                                            type="number" min="0" step="0.5" placeholder={t('wizard.income.propertyYearsPlaceholder')} className="h-9"
                                                            value={income.propertyHoldingYears ?? ''}
                                                            onChange={(e) => updateIncome(index, 'propertyHoldingYears', parseFloat(e.target.value) || 0)}
                                                        />
                                                    </div>
                                                    <div className="space-y-1 sm:col-span-2">
                                                        <Label className="text-xs">{t('wizard.income.propertyPurchasePrice')}</Label>
                                                        <Input
                                                            type="number" min="0" step="0.01" placeholder="0.00" className="h-9"
                                                            value={income.propertyPurchasePrice ?? ''}
                                                            onChange={(e) => updateIncome(index, 'propertyPurchasePrice', parseFloat(e.target.value) || 0)}
                                                        />
                                                    </div>
                                                </div>
                                                {income.propertySaleType && income.propertyHoldingYears !== undefined && (
                                                    (() => {
                                                        const yrs = income.propertyHoldingYears ?? 0;
                                                        const exempt = (income.propertySaleType === 'RESIDENTIAL_PRIMARY' && yrs >= 3) || (income.propertySaleType === 'RESIDENTIAL_OTHER' && yrs >= 5);
                                                        return (
                                                            <div className={`mt-1 p-2 rounded text-xs font-medium ${exempt ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                                                                {exempt ? t('wizard.income.propertyExempt') : t('wizard.income.propertyTaxable')}
                                                            </div>
                                                        );
                                                    })()
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* RIGHT COLUMN: Foreign source + Employer / Tax withholding */}
                                    <div className="px-6 pt-6 pb-3 bg-slate-50 border-t md:border-t-0 md:border-l border-slate-200 space-y-4">

                                        {/* BUSINESS: turnover vs net */}
                                        {income.category === 'BUSINESS' && (
                                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-md animate-in fade-in">
                                                <Label className="text-xs font-semibold text-amber-900 mb-2 block">
                                                    {t('wizard.income.business_type_label') || 'Is this turnover or net income?'}
                                                </Label>
                                                <RadioGroup
                                                    value={income.incomeType || 'GROSS'}
                                                    onValueChange={(val: 'GROSS' | 'NET') => updateIncome(index, 'incomeType', val)}
                                                    className="space-y-1"
                                                >
                                                    <div className="flex items-center space-x-2">
                                                        <RadioGroupItem value="GROSS" id={`business-gross-${index}`} />
                                                        <Label htmlFor={`business-gross-${index}`} className="text-xs font-normal cursor-pointer">
                                                            {t('wizard.income.business_gross') || 'Turnover/Revenue (gross sales)'}
                                                        </Label>
                                                    </div>
                                                    <div className="flex items-center space-x-2">
                                                        <RadioGroupItem value="NET" id={`business-net-${index}`} />
                                                        <Label htmlFor={`business-net-${index}`} className="text-xs font-normal cursor-pointer">
                                                            {t('wizard.income.business_net') || 'Net Income (after expenses)'}
                                                        </Label>
                                                    </div>
                                                </RadioGroup>
                                            </div>
                                        )}

                                        {/* Source country toggle - title row */}
                                        <div className="space-y-2">
                                            <div className="flex items-center gap-3 px-3">
                                                <Switch
                                                    checked={(income.sourceCountry ?? countryCode).toUpperCase() !== countryCode.toUpperCase()}
                                                    onCheckedChange={(checked) => {
                                                        updateIncome(index, 'sourceCountry', checked ? '' : countryCode.toUpperCase());
                                                    }}
                                                    id={`foreign-source-${index}`}
                                                />
                                                <Label htmlFor={`foreign-source-${index}`} className="text-sm font-semibold text-slate-700 cursor-pointer">
                                                    {tr('wizard.income.foreignSourceToggle', 'Дохід з іншої країни')}
                                                </Label>
                                            </div>
                                            <p className="text-xs text-slate-500 pl-1">
                                                {(income.sourceCountry ?? countryCode).toUpperCase() !== countryCode.toUpperCase()
                                                    ? tr('wizard.income.foreignSourceActive', 'Оберіть країну-джерело нижче')
                                                    : tr('wizard.income.defaultSourceCountry', 'За замовчуванням з країни резидентства')}
                                            </p>
                                            {(income.sourceCountry ?? countryCode).toUpperCase() !== countryCode.toUpperCase() && (
                                                <CountryCombobox
                                                    value={(income.sourceCountry || '').toUpperCase()}
                                                    onChange={(code) => updateIncome(index, 'sourceCountry', code)}
                                                    placeholder={tr('wizard.income.source_country_label', 'Країна-джерело')}
                                                />
                                            )}
                                        </div>

                                        {/* Physical work location — EMPLOYMENT / FREELANCE only */}
                                        {['EMPLOYMENT', 'FREELANCE'].includes(income.category) && (
                                            <div className="space-y-2">
                                                <div className="flex items-center gap-2">
                                                    <Label className="text-sm font-semibold text-slate-700">
                                                        {tr('wizard.income.workCountryLabel', 'Де фізично виконувалась робота?')}
                                                    </Label>
                                                </div>
                                                <p className="text-xs text-slate-500">
                                                    {tr('wizard.income.workCountryDesc', 'Країна, де ви фізично перебували під час виконання роботи (важливо для ДУПО, ст. 15)')}
                                                </p>
                                                <CountryCombobox
                                                    value={(income.workCountry || countryCode).toUpperCase()}
                                                    onChange={(code) => updateIncome(index, 'workCountry', code)}
                                                    placeholder={tr('wizard.income.workCountryPlaceholder', 'Країна виконання роботи')}
                                                />
                                                {/* DTT warning when work country ≠ source country */}
                                                {income.workCountry &&
                                                 income.workCountry.toUpperCase() !== (income.sourceCountry || countryCode).toUpperCase() && (
                                                    <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                                                        <p className="text-xs text-amber-800 leading-relaxed">
                                                            <span className="font-semibold">ДУПО (ст. 15):</span> Роботу виконано в <strong>{income.workCountry.toUpperCase()}</strong>, але роботодавець/клієнт у <strong>{(income.sourceCountry || countryCode).toUpperCase()}</strong>. За більшістю договорів про уникнення подвійного оподаткування право оподаткування належить країні виконання роботи — <strong>{income.workCountry.toUpperCase()}</strong>. Цей дохід виключено з бази оподаткування <strong>{countryCode}</strong> для нерезидентів.
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Employer paid section - two separate tax checkboxes */}
                                        {isEmployerPaid && (() => {
                                            const isMonth  = (income.period || 'YEAR') === 'MONTH';
                                            // Per-period estimate (monthly if MONTH, annual if YEAR)
                                            const perPeriod = income.grossAmount || 0;
                                            const pitPaid  = income.pitPaid  ?? false;
                                            const esvPaid  = income.esvPaid  ?? false;

                                            // Rates depend on country and tax year
                                            // UA military levy: 1.5% до 2025, 5% з 2025 (Закон № 4015-IX)
                                            const uaMilitaryRate = (profile.taxYear || 2025) >= 2025 ? 0.05 : 0.015;
                                            const pitRate   = isUaEmployer ? (0.18 + uaMilitaryRate) : 0.10;  // UA: 18%+ВЗ; BG: 10%
                                            const esvRate   = isUaEmployer ? 0.22 : 0.1638; // UA: ЄСВ 22%; BG: ДОО+ЗО 16.38%
                                            const pitLabel  = isUaEmployer ? 'ПДФО + ВЗ' : 'ПДФО';
                                            const uaMlPct   = (uaMilitaryRate * 100).toFixed(1).replace('.0', '');
                                            const pitDesc   = isUaEmployer
                                                ? t('wizard.income.uaEmployerPitDesc', { rate: uaMlPct })
                                                : t('wizard.income.bgEmployerPitDesc');
                                            const esvLabel  = isUaEmployer ? 'ЄСВ' : 'ДОО + ЗО';
                                            const esvDesc   = isUaEmployer
                                                ? t('wizard.income.uaEmployerEsvDesc')
                                                : t('wizard.income.bgEmployerEsvDesc');

                                            // Per-period tax estimates
                                            const pitEst  = perPeriod * pitRate;
                                            const esvEst  = perPeriod * esvRate;
                                            const cur     = income.currency || 'BGN';
                                            const fmt     = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 0 });

                                            return (
                                                <div className="rounded-lg border border-slate-200 overflow-hidden">
                                                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-200">
                                                        <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                                                            {t('wizard.income.employerWithheldTitle')}
                                                        </p>
                                                    </div>
                                                    <div className="divide-y divide-slate-100">

                                                        {/* ПДФО row */}
                                                        <div className="flex items-center gap-3 px-3 py-2.5">
                                                            <Switch
                                                                checked={pitPaid}
                                                                onCheckedChange={(c) => {
                                                                    updateIncome(index, 'pitPaid', c);
                                                                    updateIncome(index, 'hasProofOfTax', c);
                                                                    if (!c) updateIncome(index, 'taxWithheld', 0);
                                                                }}
                                                                id={`pit-${index}`}
                                                                className="shrink-0"
                                                            />
                                                            <div className="flex-1 min-w-0">
                                                                <div className="flex items-center gap-1.5">
                                                                    <Label htmlFor={`pit-${index}`} className="text-sm font-medium text-slate-700 cursor-pointer">
                                                                        {pitLabel} сплачено
                                                                    </Label>
                                                                    <Tooltip>
                                                                        <TooltipTrigger asChild>
                                                                            <button type="button" className="text-slate-400 hover:text-slate-600">
                                                                                <Info className="w-3.5 h-3.5" />
                                                                            </button>
                                                                        </TooltipTrigger>
                                                                        <TooltipContent className="w-max text-xs leading-relaxed">
                                                                            {pitDesc}
                                                                        </TooltipContent>
                                                                    </Tooltip>
                                                                    <span className="ml-auto text-xs font-mono text-slate-500">
                                                                        ~{fmt(pitEst)} {cur}{isMonth ? '/міс' : ''}
                                                                    </span>
                                                                </div>
                                                                <p className="text-xs text-slate-400 mt-0.5">
                                                                    {Math.round(pitRate * 100)}% - утримується з зарплати працівника
                                                                </p>
                                                            </div>
                                                        </div>

                                                        {/* ЄСВ row */}
                                                        <div className="flex items-center gap-3 px-3 py-2.5">
                                                            <Switch
                                                                checked={esvPaid}
                                                                onCheckedChange={(c) => updateIncome(index, 'esvPaid', c)}
                                                                id={`esv-${index}`}
                                                                className="shrink-0"
                                                            />
                                                            <div className="flex-1 min-w-0">
                                                                <div className="flex items-center gap-1.5">
                                                                    <Label htmlFor={`esv-${index}`} className="text-sm font-medium text-slate-700 cursor-pointer">
                                                                        {esvLabel} сплачено
                                                                    </Label>
                                                                    <Tooltip>
                                                                        <TooltipTrigger asChild>
                                                                            <button type="button" className="text-slate-400 hover:text-slate-600">
                                                                                <Info className="w-3.5 h-3.5" />
                                                                            </button>
                                                                        </TooltipTrigger>
                                                                        <TooltipContent className="w-max text-xs leading-relaxed">
                                                                            {esvDesc}
                                                                        </TooltipContent>
                                                                    </Tooltip>
                                                                    <span className="ml-auto text-xs font-mono text-slate-500">
                                                                        ~{fmt(esvEst)} {cur}{isMonth ? '/міс' : ''}
                                                                    </span>
                                                                </div>
                                                                <p className="text-xs text-slate-400 mt-0.5">
                                                                    {isUaEmployer
                                                                        ? `${Math.round(esvRate * 100)}% - нараховується роботодавцем зверху`
                                                                        : `${Math.round(esvRate * 100)}% - утримується з зарплати працівника`}
                                                                </p>
                                                            </div>
                                                        </div>

                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {/* Non-employer tax section (RENT, FREELANCE, DIVIDEND, etc.) */}
                                        {canShowTax && (() => {
                                            const isMonth = (income.period || 'YEAR') === 'MONTH';
                                            const pitPaid = income.pitPaid ?? false;
                                            const cur = income.currency || (isUkraine ? 'UAH' : 'BGN');
                                            const fmt = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 0 });
                                            const perPeriod = income.grossAmount || 0;

                                            // Per-category ПДФО rate (UA military levy: 1.5% до 2025, 5% з 2025)
                                            const uaAgentMilitaryRate = (profile.taxYear || 2025) >= 2025 ? 0.05 : 0.015;
                                            const pitRate = (() => {
                                                if (isUkraine) {
                                                    if (income.category === 'DIVIDEND') return 0.09; // дивіденди: лише ПДФО 5%/9%, ВЗ окремо
                                                    if (income.category === 'INTEREST') return 0.18;
                                                    return 0.18 + uaAgentMilitaryRate; // FREELANCE, RENT, ROYALTY, etc.
                                                }
                                                return 0.10; // BG flat
                                            })();
                                            const pitLabel = isUkraine ? 'ПДФО + ВЗ' : 'ПДФО';
                                            const agentLabel = (() => {
                                                if (income.category === 'RENT') return 'орендар (юрособа)';
                                                if (income.category === 'DIVIDEND') return 'компанія';
                                                if (income.category === 'INTEREST') return 'банк';
                                                if (income.category === 'ROYALTY') return 'платформа / видавець';
                                                if (income.category === 'PROPERTY_SALE') return 'нотаріус / покупець';
                                                return 'податковий агент';
                                            })();

                                            const pitEst = perPeriod * pitRate;
                                            const pitEstAnnual = pitEst * (isMonth ? activeMonths : 1);

                                            return (
                                                <div className="rounded-lg border border-slate-200 overflow-hidden">
                                                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-200">
                                                        <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                                                            Сплачений податок
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-3 px-3 py-2.5">
                                                        <Switch
                                                            checked={pitPaid}
                                                            onCheckedChange={(c) => {
                                                                updateIncome(index, 'pitPaid', c);
                                                                updateIncome(index, 'hasProofOfTax', c);
                                                                if (!c) updateIncome(index, 'taxWithheld', 0);
                                                            }}
                                                            id={`pit-agent-${index}`}
                                                            className="shrink-0"
                                                        />
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-1.5">
                                                                <Label htmlFor={`pit-agent-${index}`} className="text-sm font-medium text-slate-700 cursor-pointer">
                                                                    {pitLabel} утримано
                                                                </Label>
                                                                <Tooltip>
                                                                    <TooltipTrigger asChild>
                                                                        <button type="button" className="text-slate-400 hover:text-slate-600">
                                                                            <Info className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    </TooltipTrigger>
                                                                    <TooltipContent className="w-max text-xs leading-relaxed">
                                                                        {t('wizard.income.employerWithheldByAgent', { agent: agentLabel })}
                                                                    </TooltipContent>
                                                                </Tooltip>
                                                                <span className="ml-auto text-xs font-mono text-slate-500">
                                                                    ~{fmt(pitEst)} {cur}{isMonth ? '/міс' : ''}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-slate-400 mt-0.5">
                                                                {t('wizard.income.employerPitPercentWithheld', { percent: String(Math.round(pitRate * 100)) })}
                                                            </p>
                                                            {pitPaid && (
                                                                <div className="mt-2 animate-in fade-in slide-in-from-top-1">
                                                                    <Input
                                                                        type="number" min="0" step="0.01"
                                                                        value={income.taxWithheld || ''}
                                                                        onChange={(e) => updateIncome(index, 'taxWithheld', parseFloat(e.target.value) || 0)}
                                                                        placeholder={`0 - авто ~${fmt(pitEst)} ${cur}${isMonth ? '/міс' : ''}`}
                                                                        className="h-8 text-xs bg-white"
                                                                    />
                                                                    <p className="text-xs text-slate-400 mt-1">
                                                                        {isMonth
                                                                            ? t('wizard.income.employerMonthlyAmountHint', { amount: fmt(pitEst), currency: cur })
                                                                            : t('wizard.income.employerYearlyAmountHint', { amount: fmt(pitEstAnnual), currency: cur })}
                                                                    </p>
                                                                    {withheldExceedsIncome && (
                                                                        <p className="text-xs font-medium text-red-500 mt-1">
                                                                                {t('wizard.income.withheld_exceeds_income', { withheld: income.taxWithheld.toLocaleString(), currency: income.currency || countryCurrency, annual: annualGross.toLocaleString() })}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </div>

                                {/* Card footer: delete button */}
                                <div className="px-6 py-3 border-t border-slate-200 flex justify-end bg-white">
                                    <Button variant="outline" size="sm" onClick={() => removeIncome(index)} className="text-red-600 border-red-200 hover:text-red-700 hover:bg-red-50 hover:border-red-300">
                                        <Trash2 className="w-4 h-4" /> {tr('wizard.income.remove', 'Видалити джерело доходу')}
                                    </Button>
                                </div>
                            </Card>
                        );
                    })}
                </div>

                <Button variant="outline" onClick={() => addIncome()}>
                    <Plus className="w-4 h-4 mr-2" /> {t('wizard.income.addSource') || 'Додати джерело доходу'}
                </Button>
            </div>
        );
    }

    // --- ASSETS IN UKRAINE ---

    // --- SOCIAL INSURANCE ---
    if (stepId === 'social_insurance') {
        const cc = (profile.residencePeriods[0]?.country || 'BG').toUpperCase();
        const isPL = cc === 'PL';
        const isBG = cc === 'BG';
        const isDE = cc === 'DE';
        const isUA = cc === 'UA';

        const isSelfEmployed = profile.isSelfInsured === 'YES';
        const upd = (patch: Partial<NonNullable<typeof profile.socialInsurance>>) =>
            setProfile(p => ({
                ...p,
                socialInsurance: { ...(p.socialInsurance || EMPTY_SOCIAL_INSURANCE), ...patch }
            }));

        // UA has no self-insured concept in this step — FOP is handled separately
        const showSelfInsuredToggle = !isUA;

        // Contributions field config per country
        const contribConfig = (() => {
            if (isPL || isDE) return { label: `Сплачені внески ZUS за рік (PLN)`, field: 'contributionsPaidInPL' as const };
            if (isBG)         return { label: `Сплачені внески за рік (BGN)`,     field: 'contributionsPaidInBG' as const };
            if (isUA)         return { label: `Сплачені ЄСВ за рік (UAH)`,        field: 'contributionsPaidInUkraine' as const };
            return null;
        })();

        const showContribField = isUA
            ? true  // Always show for UA (ЄСВ is always relevant)
            : isSelfEmployed && !!contribConfig;

        return (
            <div className="space-y-5 animate-in fade-in max-w-2xl">
                <div>
                    <h3 className="text-xl font-semibold mb-1">
                        {isPL ? 'Соціальне страхування (ZUS)' :
                         isBG ? 'Соціальне страхування (НОИ)' :
                         isDE ? 'Соціальне страхування' :
                                'Єдиний соціальний внесок (ЄСВ)'}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        {isUA
                            ? 'Вкажіть суму ЄСВ, сплачену протягом звітного року.'
                            : 'Вкажіть, чи сплачували ви внески як самозайнята особа.'}
                    </p>
                </div>

                <div className="space-y-3">
                    {/* Self-insured toggle — not shown for UA */}
                    {showSelfInsuredToggle && (
                        <div className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3.5">
                            <div>
                                <p className="text-sm font-medium">
                                    {isPL ? 'Ви самозайняті / сплачуєте ZUS?' :
                                     isDE ? 'Ви самозайняті (Selbstständig)?' :
                                            'Ви самозастраховані (самоосигуряваща се особа)?'}
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    {isPL ? 'ФОП, фрілансер або власник бізнесу, зареєстрований у ZUS' :
                                     isDE ? 'Freiberufler, Gewerbetreibender або Selbstständige' :
                                            'Самоосигуряваща се особа за КСО'}
                                </p>
                            </div>
                            <Switch
                                checked={isSelfEmployed}
                                onCheckedChange={(checked) =>
                                    setProfile(p => ({ ...p, isSelfInsured: checked ? 'YES' : 'NO' }))
                                }
                            />
                        </div>
                    )}

                    {/* Contributions paid field */}
                    {showContribField && contribConfig && (
                        <div className="space-y-1.5 rounded-lg border border-border bg-card px-4 py-3.5">
                            <label className="text-sm font-medium">{contribConfig.label}</label>
                            <p className="text-xs text-muted-foreground">
                                Сума буде зарахована і зменшить нарахований обов'язок
                            </p>
                            <Input
                                type="number"
                                placeholder="0"
                                min="0"
                                value={profile.socialInsurance?.[contribConfig.field] || ''}
                                onChange={(e) => upd({ [contribConfig.field]: parseFloat(e.target.value) || 0 })}
                                className="max-w-xs mt-1"
                            />
                        </div>
                    )}

                    {/* BG only: advance PIT payments (авансов данък, чл. 67а ЗДДФЛ) */}
                    {isBG && isSelfEmployed && (
                        <div className="space-y-1.5 rounded-lg border border-border bg-card px-4 py-3.5">
                            <label className="text-sm font-medium">
                                Авансов данък, сплачений протягом року (BGN)
                            </label>
                            <p className="text-xs text-muted-foreground">
                                Самозайняті особи сплачують авансовий ПДФО щоквартально (чл. 67а ЗДДФЛ).
                                Введіть загальну суму авансових платежів за рік — вона буде зарахована проти підсумкового ПДФО у декларації.
                            </p>
                            <Input
                                type="number"
                                placeholder="0"
                                min="0"
                                value={profile.socialInsurance?.advanceTaxPaidBG || ''}
                                onChange={(e) => upd({ advanceTaxPaidBG: parseFloat(e.target.value) || 0 })}
                                className="max-w-xs mt-1"
                            />
                        </div>
                    )}

                    {/* Hint when toggle is OFF */}
                    {showSelfInsuredToggle && !isSelfEmployed && (
                        <p className="text-xs text-muted-foreground px-1">
                            Якщо ви найманий працівник — внески утримуються роботодавцем автоматично.
                        </p>
                    )}
                </div>
            </div>
        );
    }

    // --- FINANCIAL ASSISTANCE ---
    if (stepId === 'financial_assistance') {
        const countryCode = (profile.residencePeriods[0]?.country || 'BG').toUpperCase();
        const normalizedCountryCode = countryCode;
        const currency = getCountryCurrency(normalizedCountryCode, profile.taxYear);
        
        // Get country-specific translations
        const titleKey = normalizedCountryCode === 'PL'
            ? 'wizard.financial_assistance.pl.title'
            : normalizedCountryCode === 'BG'
                ? 'wizard.financial_assistance.bg.title'
                : '';
        const descKey = normalizedCountryCode === 'PL'
            ? 'wizard.financial_assistance.pl.desc'
            : normalizedCountryCode === 'BG'
                ? 'wizard.financial_assistance.bg.desc'
                : '';

        const fallbackTitle = 'Фінансова допомога';
        const fallbackDesc = normalizedCountryCode === 'PL'
            ? 'Чи отримували ви фінансову допомогу в Польщі?'
            : normalizedCountryCode === 'BG'
                ? 'Чи отримували ви фінансову допомогу?'
                : `Чи отримували ви фінансову допомогу у ${normalizedCountryCode}?`;
        
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div>
                    <h3 className="text-xl font-medium mb-2">
                        {titleKey ? tr(titleKey, fallbackTitle) : fallbackTitle}
                    </h3>
                    <p className="text-muted-foreground">
                        {descKey ? tr(descKey, fallbackDesc) : fallbackDesc}
                    </p>
                </div>
                <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <Label className="text-base">
                            {tr('wizard.financial_assistance.governmentAid', 'Чи отримували державну допомогу?')}
                        </Label>
                        <Switch
                            checked={profile.financialAssistance?.receivedGovernmentAid || false}
                            onCheckedChange={(checked) => setProfile(p => ({
                                ...p,
                                financialAssistance: {
                                    ...(p.financialAssistance || EMPTY_FINANCIAL_ASSISTANCE),
                                    receivedGovernmentAid: checked
                                }
                            }))}
                        />
                    </div>

                    {profile.financialAssistance?.receivedGovernmentAid && (
                        <div className="pt-2 space-y-3 animate-in fade-in">
                            <div className="space-y-2">
                                <Label className="text-sm">
                                    {tr('wizard.financial_assistance.governmentAidAmount', `Сума держдопомоги (${currency})`)}
                                </Label>
                                <Input
                                    type="number"
                                    placeholder="0"
                                    min="0"
                                    value={profile.financialAssistance?.governmentAidDetails?.reduce((sum, d) => sum + (d.amount || 0), 0) || ''}
                                    onChange={(e) => {
                                        const amount = parseFloat(e.target.value) || 0;
                                        setProfile(p => ({
                                            ...p,
                                            financialAssistance: {
                                                ...(p.financialAssistance || EMPTY_FINANCIAL_ASSISTANCE),
                                                governmentAidDetails: [{
                                                    type: 'GENERAL',
                                                    amount: amount,
                                                    currency: currency
                                                }]
                                            }
                                        }));
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t">
                        <Label className="text-base">
                            {tr('wizard.financial_assistance.transfers', 'Чи отримували перекази від родичів/друзів?')}
                        </Label>
                        <Switch
                            checked={profile.financialAssistance?.receivedTransfers || false}
                            onCheckedChange={(checked) => setProfile(p => ({
                                ...p,
                                financialAssistance: {
                                    ...(p.financialAssistance || EMPTY_FINANCIAL_ASSISTANCE),
                                    receivedTransfers: checked
                                }
                            }))}
                        />
                    </div>

                    {profile.financialAssistance?.receivedTransfers && (
                        <div className="pt-2 space-y-3 animate-in fade-in">
                            <div className="space-y-2">
                                <Label className="text-sm">
                                    {tr('wizard.financial_assistance.transferAmount', `Сума переказів (${currency})`)}
                                </Label>
                                <Input
                                    type="number"
                                    placeholder="0"
                                    min="0"
                                    value={profile.financialAssistance?.transferDetails?.reduce((sum, d) => sum + (d.amount || 0), 0) || ''}
                                    onChange={(e) => {
                                        const amount = parseFloat(e.target.value) || 0;
                                        setProfile(p => ({
                                            ...p,
                                            financialAssistance: {
                                                ...(p.financialAssistance || EMPTY_FINANCIAL_ASSISTANCE),
                                                transferDetails: [{
                                                    from: 'RELATIVES',
                                                    amount,
                                                    currency
                                                }]
                                            }
                                        }));
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t">
                        <Label className="text-base">
                            {tr('wizard.financial_assistance.humanitarian', 'Чи отримували гуманітарну допомогу?')}
                        </Label>
                        <Switch
                            checked={profile.financialAssistance?.receivedHumanitarianAid || false}
                            onCheckedChange={(checked) => setProfile(p => ({
                                ...p,
                                financialAssistance: {
                                    ...(p.financialAssistance || EMPTY_FINANCIAL_ASSISTANCE),
                                    receivedHumanitarianAid: checked
                                }
                            }))}
                        />
                    </div>

                    <p className="text-xs text-muted-foreground pt-2">
                        {tr('wizard.financial_assistance.note', 'Цей крок необовʼязковий. Якщо не отримували допомогу - можете пропустити.')}
                    </p>
                </Card>
            </div>
        );
    }

    // --- GOVERNMENT BENEFITS (DE / FR / ES) ---
    if (stepId === 'government_benefits') {
        const cc = (profile.residencePeriods[0]?.country || '').toUpperCase();
        const isDE = cc === 'DE';
        const isFR = cc === 'FR';
        const isES = cc === 'ES';

        const gb = profile.governmentBenefits;
        const upd = (patch: Partial<NonNullable<typeof profile.governmentBenefits>>) =>
            setProfile(p => ({ ...p, governmentBenefits: { ...(p.governmentBenefits || {}), ...patch } }));

        return (
            <div className="space-y-5 animate-in fade-in max-w-2xl">
                <div>
                    <h3 className="text-xl font-semibold mb-1">
                        {isDE ? 'Соціальні виплати держави' :
                         isFR ? 'Допомога від держави (France Travail / CAF)' :
                                'Державні виплати (SEPE / paro)'}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        {isDE ? 'Деякі виплати впливають на ставку податку або зобовʼязують подавати декларацію.' :
                         isFR ? 'Виплата ARE від France Travail є оподатковуваним доходом і обовʼязує подавати декларацію.' :
                                'Виплата paro від SEPE є оподатковуваним доходом і обовʼязує подавати Modelo 100.'}
                    </p>
                </div>

                <div className="space-y-3">
                    {/* DE: Arbeitslosengeld I */}
                    {isDE && (
                        <div className="rounded-lg border border-border bg-card px-4 py-3.5 space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium">Отримували Arbeitslosengeld I (ALG I)?</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        Страхова допомога по безробіттю. Не оподатковується, але підвищує ставку на інші доходи (§32b EStG).
                                        Якщо отримано &gt;410 EUR — подання Steuererklärung обовʼязкове.
                                    </p>
                                </div>
                                <Switch
                                    checked={(gb?.alg1Amount ?? 0) > 0}
                                    onCheckedChange={(checked) => upd({ alg1Amount: checked ? 0 : undefined })}
                                />
                            </div>
                            {(gb?.alg1Amount !== undefined) && (gb?.alg1Amount ?? 0) >= 0 && (gb?.alg1Amount !== undefined) && (
                                <div className="space-y-1">
                                    <label className="text-sm font-medium">Сума ALG I за рік (EUR)</label>
                                    <Input
                                        type="number" min="0" placeholder="0"
                                        value={gb?.alg1Amount ?? ''}
                                        onChange={(e) => upd({ alg1Amount: parseFloat(e.target.value) || 0 })}
                                        className="max-w-xs"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* DE: Bürgergeld */}
                    {isDE && (
                        <div className="rounded-lg border border-border bg-card px-4 py-3.5 space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium">Отримували Bürgergeld?</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        Базова соціальна допомога. Не оподатковується, не впливає на ставку. Вказується лише для довідки.
                                    </p>
                                </div>
                                <Switch
                                    checked={(gb?.buergergeldAmount ?? 0) > 0}
                                    onCheckedChange={(checked) => upd({ buergergeldAmount: checked ? 0 : undefined })}
                                />
                            </div>
                            {(gb?.buergergeldAmount !== undefined) && (
                                <div className="space-y-1">
                                    <label className="text-sm font-medium">Сума Bürgergeld за рік (EUR)</label>
                                    <Input
                                        type="number" min="0" placeholder="0"
                                        value={gb?.buergergeldAmount ?? ''}
                                        onChange={(e) => upd({ buergergeldAmount: parseFloat(e.target.value) || 0 })}
                                        className="max-w-xs"
                                    />
                                    <p className="text-xs text-muted-foreground">Не впливає на розрахунок податку.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* FR: ARE */}
                    {isFR && (
                        <div className="rounded-lg border border-border bg-card px-4 py-3.5 space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium">Отримували ARE (допомога по безробіттю від France Travail)?</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        ARE — Aide au Retour à l'Emploi. Повністю оподатковується як звичайний дохід.
                                        Не плутати з RSA, APL (CAF-виплати) — ті не оподатковуються.
                                    </p>
                                </div>
                                <Switch
                                    checked={(gb?.areAmount ?? 0) > 0}
                                    onCheckedChange={(checked) => upd({ areAmount: checked ? 0 : undefined })}
                                />
                            </div>
                            {(gb?.areAmount !== undefined) && (
                                <div className="space-y-1">
                                    <label className="text-sm font-medium">Сума ARE за рік (EUR)</label>
                                    <Input
                                        type="number" min="0" placeholder="0"
                                        value={gb?.areAmount ?? ''}
                                        onChange={(e) => upd({ areAmount: parseFloat(e.target.value) || 0 })}
                                        className="max-w-xs"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* ES: SEPE */}
                    {isES && (
                        <div className="rounded-lg border border-border bg-card px-4 py-3.5 space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium">Отримували пособіє по безробіттю від SEPE (paro)?</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        Subsidio por desempleo — повністю оподатковується IRPF. SEPE утримує податок у джерела,
                                        але подача Modelo 100 все одно обовʼязкова.
                                    </p>
                                </div>
                                <Switch
                                    checked={(gb?.sepeAmount ?? 0) > 0}
                                    onCheckedChange={(checked) => upd({ sepeAmount: checked ? 0 : undefined })}
                                />
                            </div>
                            {(gb?.sepeAmount !== undefined) && (
                                <div className="space-y-1">
                                    <label className="text-sm font-medium">Сума SEPE за рік (EUR)</label>
                                    <Input
                                        type="number" min="0" placeholder="0"
                                        value={gb?.sepeAmount ?? ''}
                                        onChange={(e) => upd({ sepeAmount: parseFloat(e.target.value) || 0 })}
                                        className="max-w-xs"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* Universal: humanitarian aid — informational */}
                    <div className="rounded-lg border border-border bg-card px-4 py-3.5 flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium">Отримували гуманітарну допомогу?</p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Допомога від міжнародних організацій, благодійних фондів, від родичів/друзів.
                                Не оподатковується і не впливає на розрахунок.
                            </p>
                        </div>
                        <Switch
                            checked={gb?.humanitarianAidReceived || false}
                            onCheckedChange={(checked) => upd({ humanitarianAidReceived: checked })}
                        />
                    </div>

                    <p className="text-xs text-muted-foreground px-1">
                        Якщо нічого з переліченого не отримували — просто натисніть «Далі».
                    </p>
                </div>
            </div>
        );
    }

    // --- INHERITANCE & GIFTS (UA only, ст. 174 ПКУ) ---
    if (stepId === 'income_inheritance') {
        const items = profile.ukraineInheritance?.items ?? [];
        const militaryRate = (profile.taxYear || 2025) >= 2025 ? 0.05 : 0.015;

        const addItem = () => {
            const id = crypto.randomUUID?.() ?? `inh_${Date.now()}`;
            const newItem = { id, relationshipType: 'FIRST_DEGREE' as const, amount: 0, currency: 'UAH' };
            setProfile(prev => ({
                ...prev,
                ukraineInheritance: { items: [...(prev.ukraineInheritance?.items ?? []), newItem] }
            }));
        };

        const removeItem = (id: string) => {
            setProfile(prev => ({
                ...prev,
                ukraineInheritance: { items: (prev.ukraineInheritance?.items ?? []).filter(i => i.id !== id) }
            }));
        };

        const updateItem = (id: string, patch: Partial<typeof items[0]>) => {
            setProfile(prev => ({
                ...prev,
                ukraineInheritance: {
                    items: (prev.ukraineInheritance?.items ?? []).map(i => i.id === id ? { ...i, ...patch } : i)
                }
            }));
        };

        const calcTax = (item: typeof items[0]) => {
            const pit = item.relationshipType === 'FIRST_DEGREE' ? 0
                : item.relationshipType === 'NON_RESIDENT' ? 0.18 : 0.05;
            const ml = item.relationshipType === 'FIRST_DEGREE' ? 0 : militaryRate;
            return { pit: item.amount * pit, ml: item.amount * ml };
        };

        const mlPct = (militaryRate * 100).toFixed(0);
        const RELATIONSHIP_OPTIONS = [
            {
                value: 'FIRST_DEGREE' as const,
                label: tr('wizard.income.inheritanceRelFirstDegreeLabel', 'Перший ступінь споріднення'),
                desc: tr('wizard.income.inheritanceRelFirstDegreeDesc', 'Батьки, діти, чоловік/дружина, брати/сестри — 0% ПДФО, 0% ВЗ (п. 174.2.1 ПКУ)'),
                pitLabel: '0%',
                color: 'text-green-400',
            },
            {
                value: 'OTHER_RESIDENT' as const,
                label: tr('wizard.income.inheritanceRelOtherResidentLabel', 'Інша особа — резидент України'),
                desc: tr('wizard.income.inheritanceRelOtherResidentDesc', `Далекі родичі, друзі — 5% ПДФО + ${mlPct}% ВЗ (п. 174.2.2 ПКУ)`).replace('{{ml}}', mlPct),
                pitLabel: `5% + ${mlPct}% ВЗ`,
                color: 'text-yellow-400',
            },
            {
                value: 'NON_RESIDENT' as const,
                label: tr('wizard.income.inheritanceRelNonResidentLabel', 'Нерезидент України'),
                desc: tr('wizard.income.inheritanceRelNonResidentDesc', `Особа без статусу резидента — 18% ПДФО + ${mlPct}% ВЗ (п. 174.2.3 ПКУ)`).replace('{{ml}}', mlPct),
                pitLabel: `18% + ${mlPct}% ВЗ`,
                color: 'text-red-400',
            },
        ];

        const hasAnyTaxable = items.some(i => i.relationshipType !== 'FIRST_DEGREE');

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-border pb-4">
                    <h3 className="text-2xl font-bold mb-2">{t('wizard.income.inheritanceTitle')}</h3>
                    <p className="text-muted-foreground">
                        {t('wizard.income.inheritanceSubtitle', { year: String(profile.taxYear) })}
                    </p>
                </div>

                <Card className="bg-blue-500/8 border-blue-500/20">
                    <div className="p-4 flex gap-3">
                        <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-foreground space-y-1">
                            <p>{t('wizard.income.inheritanceFirstDegree')}</p>
                            <p>{t('wizard.income.inheritanceOtherResident')}</p>
                            <p>{t('wizard.income.inheritanceNonResident')}</p>
                            <p className="text-muted-foreground">{t('wizard.income.inheritanceNotaryNote')}</p>
                        </div>
                    </div>
                </Card>

                <div className="space-y-4">
                    {items.map((item, idx) => {
                        const tax = calcTax(item);
                        const totalTax = tax.pit + tax.ml;
                        return (
                            <Card key={item.id} className="p-5 border-l-4 border-l-primary space-y-4">
                                <div className="flex items-center justify-between">
                                    <span className="font-semibold text-sm">{t('wizard.income.inheritanceItemNumber', { n: String(idx + 1) })}</span>
                                    <Button variant="ghost" size="sm" onClick={() => removeItem(item.id)} className="text-red-400 hover:text-red-300 hover:bg-red-950/30 h-8 px-2">
                                        <Trash2 className="w-4 h-4 mr-1" /> {t('common.delete')}
                                    </Button>
                                </div>

                                {/* Relationship type */}
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.income.inheritanceWhoGave')}</Label>
                                    <div className="space-y-2">
                                        {RELATIONSHIP_OPTIONS.map(opt => {
                                            const isSelected = item.relationshipType === opt.value;
                                            return (
                                                <div
                                                    key={opt.value}
                                                    className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                                    onClick={() => updateItem(item.id, { relationshipType: opt.value })}
                                                >
                                                    <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                                        {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                                    </div>
                                                    <div>
                                                        <p className={`text-sm font-medium ${isSelected ? opt.color : ''}`}>{opt.label}</p>
                                                        <p className="text-xs text-muted-foreground">{opt.desc}</p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Amount + currency */}
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="col-span-2 space-y-1.5">
                                        <Label className="text-sm font-semibold">{t('wizard.income.inheritanceAmountLabel')}</Label>
                                        <Input
                                            type="number" min="0" step="0.01" placeholder="0.00"
                                            value={item.amount || ''}
                                            onChange={(e) => updateItem(item.id, { amount: parseFloat(e.target.value) || 0 })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-sm font-semibold">{t('common.currency')}</Label>
                                        <Select value={item.currency} onValueChange={(v) => updateItem(item.id, { currency: v })}>
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                {['UAH', 'EUR', 'USD', 'GBP', 'PLN'].map(c => (
                                                    <SelectItem key={c} value={c}>{c}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {/* Description */}
                                <div className="space-y-1.5">
                                    <Label className="text-sm font-semibold">{t('wizard.income.inheritanceDescription')}</Label>
                                    <Input
                                        placeholder={t('wizard.income.inheritanceDescriptionPlaceholder')}
                                        value={item.description || ''}
                                        onChange={(e) => updateItem(item.id, { description: e.target.value })}
                                    />
                                </div>


                                {/* Tax preview for this item */}
                                {item.amount > 0 && (
                                    <div className={`rounded-md px-3 py-2 text-sm ${totalTax > 0 ? 'bg-yellow-500/10 border border-yellow-500/30' : 'bg-green-500/10 border border-green-500/30'}`}>
                                        {totalTax > 0 ? (
                                            <span className="text-yellow-300">
                                                {t('wizard.income.inheritanceTaxLine', { pit: tax.pit.toLocaleString(language === 'uk' ? 'uk-UA' : 'en-US', { maximumFractionDigits: 2 }), ml: tax.ml.toLocaleString(language === 'uk' ? 'uk-UA' : 'en-US', { maximumFractionDigits: 2 }), total: totalTax.toLocaleString(language === 'uk' ? 'uk-UA' : 'en-US', { maximumFractionDigits: 2 }) })}
                                                {(item.taxAlreadyPaid || 0) > 0 && (
                                                    <span className="text-green-400"> {t('wizard.income.inheritanceAlreadyPaid', { amount: (item.taxAlreadyPaid ?? 0).toLocaleString(language === 'uk' ? 'uk-UA' : 'en-US', { maximumFractionDigits: 2 }) })}</span>
                                                )}
                                            </span>
                                        ) : (
                                            <span className="text-green-400">{t('wizard.income.inheritanceFirstDegreeNoTax')}</span>
                                        )}
                                    </div>
                                )}
                            </Card>
                        );
                    })}
                </div>

                <Button variant="outline" onClick={addItem}>
                    <Plus className="w-4 h-4 mr-2" /> {t('wizard.income.inheritanceAddButton')}
                </Button>

                {hasAnyTaxable && (
                    <Card className="bg-amber-500/10 border-amber-500/30 p-4">
                        <div className="flex gap-3">
                            <Info className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-amber-300">
                                {t('wizard.income.inheritanceMustFile', { nextYear: String((profile.taxYear || 2025) + 1) })}
                            </p>
                        </div>
                    </Card>
                )}

                {items.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">
                        {t('wizard.income.inheritanceNoneHint')}
                    </p>
                )}
            </div>
        );
    }

    return <div>Income Step Logic Error: Unknown step {stepId}</div>;
};
