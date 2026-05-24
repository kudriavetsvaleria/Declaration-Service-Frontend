import React, { useEffect } from 'react';
import { StepProps } from '@/lib/wizard/types';
import { Plus, Trash2, Info } from 'lucide-react';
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
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getCountryCurrency } from '@/lib/tax/core/country-registry';

const INCOME_CATEGORIES: Array<TaxProfile['incomes'][0]['category']> = [
    'EMPLOYMENT', 'FREELANCE', 'BUSINESS', 'RENT', 'DIVIDEND', 'INTEREST', 'PENSION', 'ROYALTY', 'PROPERTY_SALE', 'OTHER'
];

const CURRENCIES = ['BGN', 'EUR', 'USD', 'PLN', 'GBP', 'UAH'];
const EMPTY_UKRAINE_ASSETS = {
    hasProperty: false,
    hasBankAccounts: false,
    hasBusiness: false,
    soldAssets: false
};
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
const EMPTY_SOLD_ASSET = {
    type: '',
    saleAmount: 0,
    taxPaidInUkraine: 0
};

export const StepIncome: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { t } = useLanguage();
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
                if (!i.sourceCountry) {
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
                            Автономна спільнота (Comunidad Autónoma)
                        </h4>
                        <p className="text-xs text-slate-500 mb-4">
                            Регіональна частина IRPF залежить від автономної спільноти. País Vasco та Navarra мають власну систему (foral) — зверніться до місцевого радника.
                        </p>
                        <div className="space-y-2 max-w-sm">
                            <Label>Ваша автономна спільнота</Label>
                            <Select
                                value={profile.autonomousCommunity || ''}
                                onValueChange={(val) => setProfile(p => ({ ...p, autonomousCommunity: val || undefined }))}
                            >
                                <SelectTrigger><SelectValue placeholder="Оберіть регіон…" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="">— Не вказано (тільки державна частина) —</SelectItem>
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
                                Розрахунок включатиме регіональну частину IRPF для обраного регіону.
                            </div>
                        )}
                    </Card>
                )}

                {/* ── Poland: entrepreneur checkbox (affects IKZE cap) ── */}
                {isPoland && (
                    <Card className="p-5 border-slate-200">
                        <h4 className="font-semibold text-slate-900 mb-3">Підприємницька діяльність</h4>
                        <div className="flex items-center gap-3">
                            <Switch
                                checked={!!profile.plIsEntrepreneur}
                                onCheckedChange={(checked) => setProfile(p => ({ ...p, plIsEntrepreneur: checked }))}
                                id="pl-entrepreneur"
                            />
                            <Label htmlFor="pl-entrepreneur" className="text-sm">
                                Ви ведете підприємницьку діяльність (prowadzisz działalność gospodarczą)
                            </Label>
                        </div>
                        <p className="text-xs text-slate-500 mt-2">
                            Впливає на ліміт відрахувань IKZE: для підприємців він вищий у 1,5 рази (2024: до 14 083,20 PLN; 2025: до 15 611,40 PLN).
                        </p>
                    </Card>
                )}

                {/* ── Ukraine FOP: actual ЄСВ ── */}
                {isUkraine && profile.entrepreneurStatus === 'FOP' && profile.taxYear >= 2025 && (
                    <Card className="p-5 border-slate-200">
                        <h4 className="font-semibold text-slate-900 mb-3">Фактично сплачений ЄСВ</h4>
                        <p className="text-xs text-slate-500 mb-3">
                            З 2025 р. звільнення від ЄСВ для ФОП скасовано. Мінімум: 1 760 грн/місяць × 12 = 21 120 грн/рік.
                            Якщо ви сплатили більше або менше мінімуму — вкажіть фактичну суму.
                        </p>
                        <div className="space-y-2 max-w-xs">
                            <Label>Фактично сплачений ЄСВ за рік (UAH)</Label>
                            <Input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder={`Мінімум: 21 120`}
                                value={profile.fopUscActual ?? ''}
                                onChange={(e) => {
                                    const val = e.target.value === '' ? undefined : parseFloat(e.target.value) || 0;
                                    setProfile(p => ({ ...p, fopUscActual: val }));
                                }}
                            />
                            {profile.fopUscActual !== undefined && (
                                <p className="text-xs text-slate-500">
                                    Розрахунок використає введену суму замість мінімального автоматичного значення.
                                </p>
                            )}
                        </div>
                    </Card>
                )}

            </div>
        );
    }

    // --- SUB-STEP 2: LIST / DETAILS ---
    if (stepId === 'income_list') {
        // Categories where employer handles tax - user enters NET income
        const isEmployerPaidCategory = (cat: string) => ['EMPLOYMENT', 'PENSION'].includes(cat);
        // Categories where user might self-pay or have withholding
        const showTaxInput = (cat: string) => ['FREELANCE', 'BUSINESS', 'RENT', 'DIVIDEND', 'INTEREST', 'ROYALTY', 'PROPERTY_SALE', 'OTHER'].includes(cat);

        return (
            <div className="space-y-8 animate-in fade-in max-w-5xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.income.detailsTitle') || 'Деталі доходу'}</h3>
                    <p className="text-sm text-slate-600">{t('wizard.income.detailsSubtitle') || 'Введіть суми та дані про податки.'}</p>
                </div>

                <div className="space-y-6">
                    {profile.incomes.map((income, index) => {
                        const isEmployerPaid = isEmployerPaidCategory(income.category);
                        const canShowTax = showTaxInput(income.category);

                        return (
                            <Card key={income.id} className="p-6 border-l-4 border-l-primary shadow-sm hover:shadow-md transition-shadow">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                                    {/* Row 1: Category & Country */}
                                    <div className="space-y-2">
                                        <Label className="text-sm font-semibold text-slate-700">{t('wizard.income.category') || 'Income Category'}</Label>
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
                                                    <SelectItem key={cat} value={cat} disabled={!isCategoryAllowed(cat)}>
                                                        {t(`wizard.income.cat.${cat}`) || cat}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        {isPoland && !isCategoryAllowed(income.category) && (
                                            <p className="text-xs text-amber-700">
                                                {t('wizard.income.categoryConflict') || 'Ця категорія не сумісна з обраним режимом. Змініть категорію або податковий режим.'}
                                            </p>
                                        )}
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-sm font-semibold text-slate-700">{tr('wizard.income.foreignSourceToggle', 'Дохід з іншої країни')}</Label>
                                        <div className="flex items-center space-x-2">
                                            <Switch
                                                checked={income.sourceCountry != null && income.sourceCountry.toUpperCase() !== countryCode.toUpperCase()}
                                                onCheckedChange={(checked) => {
                                                    if (checked) {
                                                        updateIncome(index, 'sourceCountry', '');
                                                    } else {
                                                        updateIncome(index, 'sourceCountry', countryCode.toUpperCase());
                                                    }
                                                }}
                                                id={`foreign-source-${index}`}
                                            />
                                            <Label htmlFor={`foreign-source-${index}`} className="text-sm font-normal text-slate-500">
                                                {income.sourceCountry != null && income.sourceCountry.toUpperCase() !== countryCode.toUpperCase()
                                                    ? tr('wizard.income.foreignSourceActive', 'Вказати країну джерела')
                                                    : tr('wizard.income.defaultSourceCountry', `За замовчуванням: ${countryCode}`)}
                                            </Label>
                                        </div>

                                        {income.sourceCountry != null && income.sourceCountry.toUpperCase() !== countryCode.toUpperCase() && (
                                            <Input
                                                value={(income.sourceCountry || '').toUpperCase()}
                                                onChange={(e) => updateIncome(index, 'sourceCountry', e.target.value.toUpperCase())}
                                                placeholder="US, DE, UA…"
                                                className="uppercase h-10 max-w-[120px]"
                                                maxLength={2}
                                            />
                                        )}
                                    </div>

                                    {/* Row 2: Income Amount - Conditional Label */}
                                    <div className="space-y-2">
                                        <Label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                                            {isEmployerPaid
                                                ? (t('wizard.income.net_label') || "Net Income (after deductions)")
                                                : (t('wizard.income.gross_label') || "Gross Income (before tax)")}
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <button type="button" className="text-slate-400 hover:text-slate-600">
                                                        <Info className="w-4 h-4" />
                                                    </button>
                                                </TooltipTrigger>
                                                <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                                    {t('wizard.help.grossNet') || 'Gross is before tax and deductions. Net is take-home amount after withholdings. For some categories we may convert net to gross for tax calculation.'}
                                                </TooltipContent>
                                            </Tooltip>
                                        </Label>
                                        <div className="flex gap-2">
                                            <Select
                                                value={income.currency || countryCurrency}
                                                onValueChange={(val: any) => updateIncome(index, 'currency', val)}
                                            >
                                                <SelectTrigger className="w-[100px] h-10"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    {availableCurrencies.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                            <Input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={income.grossAmount || ''}
                                                onChange={(e) => updateIncome(index, 'grossAmount', parseFloat(e.target.value) || 0)}
                                                placeholder="0.00"
                                                className="h-10 text-base flex-1"
                                            />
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
                                                <SelectTrigger className="w-[100px] h-10"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="MONTH">{t('wizard.income.period.month') || 'Month'}</SelectItem>
                                                    <SelectItem value="YEAR">{t('wizard.income.period.year') || 'Year'}</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <p className="text-xs text-slate-500">
                                            {t('wizard.income.period.hint') || 'Виберіть, чи це сума за місяць чи за рік'}
                                        </p>
                                        {(income.period || 'YEAR') === 'MONTH' && (
                                            <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                                                <Label className="text-xs font-semibold text-slate-700">
                                                    {t('wizard.income.months_active_label') || 'How many months did you receive this income?'}
                                                </Label>
                                                <div className="flex items-center gap-2">
                                                    <Input
                                                        type="number"
                                                        min="1"
                                                        max="12"
                                                        value={income.monthsActive || 12}
                                                        onChange={(e) => {
                                                            const raw = parseInt(e.target.value || '12', 10);
                                                            const clamped = Number.isFinite(raw) ? Math.min(12, Math.max(1, raw)) : 12;
                                                            updateIncome(index, 'monthsActive', clamped);
                                                        }}
                                                        className="h-9 w-28"
                                                    />
                                                    <span className="text-xs text-slate-500">
                                                        {t('wizard.income.months_active_hint') || '1-12 months'}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-slate-600">
                                                    {t('wizard.income.months_active_annual_preview') || 'Annualized amount'}: {' '}
                                                    <span className="font-medium">
                                                        {((income.grossAmount || 0) * (income.monthsActive || 12)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </span>
                                                </p>
                                            </div>
                                        )}

                                        {/* BG PROPERTY_SALE: type + holding period → exemption logic */}
                                        {income.category === 'PROPERTY_SALE' && countryCode === 'BG' && (
                                            <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded-md animate-in fade-in space-y-3">
                                                <Label className="text-xs font-semibold text-emerald-900 block">
                                                    Деталі продажу нерухомості (Art. 13 ЗДДФЛ)
                                                </Label>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div className="space-y-1">
                                                        <Label className="text-xs">Тип нерухомості</Label>
                                                        <Select
                                                            value={income.propertySaleType || ''}
                                                            onValueChange={(val: any) => updateIncome(index, 'propertySaleType', val)}
                                                        >
                                                            <SelectTrigger className="h-9"><SelectValue placeholder="Оберіть тип" /></SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="RESIDENTIAL_PRIMARY">Основне місце проживання</SelectItem>
                                                                <SelectItem value="RESIDENTIAL_OTHER">Інша житлова нерухомість</SelectItem>
                                                                <SelectItem value="COMMERCIAL">Комерційна нерухомість</SelectItem>
                                                                <SelectItem value="LAND">Земельна ділянка</SelectItem>
                                                                <SelectItem value="OTHER">Інше</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-1">
                                                        <Label className="text-xs">Років у власності</Label>
                                                        <Input
                                                            type="number" min="0" step="0.5"
                                                            placeholder="напр. 4"
                                                            className="h-9"
                                                            value={income.propertyHoldingYears ?? ''}
                                                            onChange={(e) => updateIncome(index, 'propertyHoldingYears', parseFloat(e.target.value) || 0)}
                                                        />
                                                    </div>
                                                    <div className="space-y-1 sm:col-span-2">
                                                        <Label className="text-xs">Ціна придбання (BGN, необов'язково — для розрахунку приросту)</Label>
                                                        <Input
                                                            type="number" min="0" step="0.01"
                                                            placeholder="0.00"
                                                            className="h-9"
                                                            value={income.propertyPurchasePrice ?? ''}
                                                            onChange={(e) => updateIncome(index, 'propertyPurchasePrice', parseFloat(e.target.value) || 0)}
                                                        />
                                                    </div>
                                                </div>
                                                {/* Show exemption status */}
                                                {income.propertySaleType && income.propertyHoldingYears !== undefined && (
                                                    (() => {
                                                        const yrs = income.propertyHoldingYears ?? 0;
                                                        const exempt =
                                                            (income.propertySaleType === 'RESIDENTIAL_PRIMARY' && yrs >= 3) ||
                                                            (income.propertySaleType === 'RESIDENTIAL_OTHER' && yrs >= 5);
                                                        return (
                                                            <div className={`mt-1 p-2 rounded text-xs font-medium ${exempt ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                                                                {exempt
                                                                    ? '✓ Звільнено від податку (Art. 13 §1 ЗДДФЛ)'
                                                                    : '⚠ Оподатковується 10% від приросту вартості'}
                                                            </div>
                                                        );
                                                    })()
                                                )}
                                            </div>
                                        )}

                                    </div>

                                    {/* Row 2 right: Employer note - only for employer-paid categories */}
                                    {isEmployerPaid && (
                                        <div className="space-y-3 border border-slate-200 rounded-md p-3 bg-slate-50">
                                            <p className="text-xs text-slate-600 font-medium">
                                                {t('wizard.income.employer_note') || 'Введіть суму, яку ви отримали на руки (чистий дохід після всіх утримань).'}
                                            </p>
                                            <div className="flex items-center space-x-2">
                                                <Switch
                                                    checked={income.taxWithheld > 0 || income.hasProofOfTax}
                                                    onCheckedChange={(c) => {
                                                        if (!c) {
                                                            updateIncome(index, 'taxWithheld', 0);
                                                            updateIncome(index, 'hasProofOfTax', false);
                                                        } else {
                                                            updateIncome(index, 'hasProofOfTax', true);
                                                        }
                                                    }}
                                                    id={`employer-tax-${index}`}
                                                />
                                                <Label htmlFor={`employer-tax-${index}`} className="text-xs cursor-pointer">
                                                    {t('wizard.income.employer_withheld_q') || 'Роботодавець утримував та перераховував податок?'}
                                                </Label>
                                            </div>
                                            {(income.taxWithheld > 0 || income.hasProofOfTax) ? (
                                                <div className="pl-3 border-l-2 border-primary space-y-2 animate-in fade-in slide-in-from-top-2">
                                                    <Label className="text-xs text-slate-600">
                                                        {t('wizard.income.employer_withheld_amount') || 'Сума утриманого роботодавцем податку'}
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={income.taxWithheld || ''}
                                                        onChange={(e) => updateIncome(index, 'taxWithheld', parseFloat(e.target.value) || 0)}
                                                        placeholder={t('wizard.income.employer_withheld_placeholder') || '0.00 — якщо точна сума невідома, залиште порожнім'}
                                                        className="h-9 max-w-xs"
                                                    />
                                                    <p className="text-xs text-slate-500">
                                                        {t('wizard.income.employer_withheld_hint') || 'Ця сума відображатиметься у звіті як «Утримано роботодавцем» і НЕ увійде до «Орієнтовний податок до сплати».'}
                                                    </p>
                                                </div>
                                            ) : (
                                                <p className="text-xs text-amber-700">
                                                    {t('wizard.income.employer_no_withholding_hint') || 'Якщо роботодавець не утримував податок — вся розрахована сума увійде до «Орієнтовний податок до сплати».'}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {/* Row 3: Tax Section - Only for non-employer-paid categories */}
                                    {canShowTax && (
                                        <div className="space-y-4 pt-1">
                                            <div className="flex items-center space-x-2">
                                                <Switch
                                                    checked={income.taxWithheld > 0 || income.hasProofOfTax}
                                                    onCheckedChange={(c) => {
                                                        if (!c) {
                                                            updateIncome(index, 'taxWithheld', 0);
                                                            updateIncome(index, 'hasProofOfTax', false);
                                                        } else {
                                                            updateIncome(index, 'hasProofOfTax', true);
                                                        }
                                                    }}
                                                    id={`tax-toggle-${index}`}
                                                />
                                                <Label htmlFor={`tax-toggle-${index}`} className="text-sm font-normal inline-flex items-center gap-1.5">
                                                    {t('wizard.income.tax_withheld_question') || "Was any tax withheld or paid?"}
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <button type="button" className="text-slate-400 hover:text-slate-600">
                                                                <Info className="w-3.5 h-3.5" />
                                                            </button>
                                                        </TooltipTrigger>
                                                        <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                                            {t('wizard.help.taxWithheld') || 'Enable this if employer/bank/platform already withheld tax or you already paid advance tax for this income.'}
                                                        </TooltipContent>
                                                    </Tooltip>
                                                </Label>
                                            </div>

                                            {(income.taxWithheld > 0 || income.hasProofOfTax) && (
                                                <div className="pl-4 border-l-2 space-y-3 animate-in fade-in slide-in-from-top-2">
                                                    <div className="space-y-1">
                                                        <Label className="text-xs">{t('wizard.income.taxPaid') || "Tax Amount Paid/Withheld"}</Label>
                                                        <Input
                                                            type="number"
                                                            value={income.taxWithheld}
                                                            onChange={(e) => updateIncome(index, 'taxWithheld', parseFloat(e.target.value) || 0)}
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {income.category === 'BUSINESS' && (
                                                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-md animate-in fade-in">
                                                    <Label className="text-xs font-semibold text-amber-900 mb-2 block">
                                                        {t('wizard.income.business_type_label') || 'Is this turnover or net income?'}
                                                    </Label>
                                                    <div className="space-y-2">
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
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                                <div className="mt-6 pt-4 border-t border-slate-200 flex justify-end">
                                    <Button variant="ghost" size="sm" onClick={() => removeIncome(index)} className="text-red-600 hover:text-red-700 hover:bg-red-50">
                                        <Trash2 className="w-4 h-4 mr-2" /> {t('wizard.income.remove') || 'Remove Income Source'}
                                    </Button>
                                </div>
                            </Card>
                        );
                    })}
                </div>

                <div className="pt-4 border-t border-slate-200">
                    <Button variant="outline" onClick={() => addIncome()} className="w-full md:w-auto">
                        <Plus className="w-4 h-4 mr-2" /> {t('wizard.income.addSource') || 'Add Income Source'}
                    </Button>
                </div>
            </div>
        );
    }

    // --- ASSETS IN UKRAINE ---
    if (stepId === 'assets_ukraine') {
        const assetsTitle = countryCode === 'UA'
            ? 'Assets in Ukraine'
            : `Foreign Assets and Cross-Border Context (${countryCode})`;
        const assetsSubtitle = countryCode === 'UA'
            ? 'Do you have assets in Ukraine that need to be declared?'
            : 'Do you have foreign assets, cross-border income, or assets in Ukraine that may affect declaration obligations?';

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.assets_ukraine.title') || assetsTitle}</h3>
                    <p className="text-muted-foreground">{t('wizard.assets_ukraine.subtitle') || assetsSubtitle}</p>
                </div>

                <Card className="p-6 space-y-6">
                    {/* Property Assets */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <Label className="text-base font-semibold">{t('wizard.assets_ukraine.property') || 'Real Estate (Property)'}</Label>
                                <p className="text-sm text-muted-foreground mt-1">
                                    {t('wizard.assets_ukraine.propertyDesc') || 'Do you own apartments, houses, or land in Ukraine?'}
                                </p>
                            </div>
                            <Switch
                                checked={profile.ukraineAssets?.hasProperty || false}
                                onCheckedChange={(checked) => setProfile(p => ({
                                    ...p,
                                    ukraineAssets: {
                                        ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                        hasProperty: checked
                                    },
                                    triggers: {
                                        ...p.triggers,
                                        foreignProperty: checked
                                    }
                                }))}
                            />
                        </div>

                        {profile.ukraineAssets?.hasProperty && (
                            <div className="pl-4 border-l-2 border-primary space-y-3 animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="text-sm">{t('wizard.assets_ukraine.propertyTypes') || 'Property Types'}</Label>
                                    <div className="flex flex-wrap gap-2">
                                        {['APARTMENT', 'HOUSE', 'LAND'].map(type => (
                                            <Button
                                                key={type}
                                                variant={profile.ukraineAssets?.propertyTypes?.includes(type as any) ? 'default' : 'outline'}
                                                size="sm"
                                                onClick={() => {
                                                    const current = profile.ukraineAssets?.propertyTypes || [];
                                                    const newTypes = current.includes(type as any)
                                                        ? current.filter(t => t !== type)
                                                        : [...current, type as any];
                                                    setProfile(p => ({
                                                        ...p,
                                                        ukraineAssets: {
                                                            ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                                            propertyTypes: newTypes
                                                        }
                                                    }));
                                                }}
                                            >
                                                {type === 'APARTMENT' ? t('wizard.assets_ukraine.apartment') || 'Apartment' :
                                                 type === 'HOUSE' ? t('wizard.assets_ukraine.house') || 'House' :
                                                 t('wizard.assets_ukraine.land') || 'Land'}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                                {profile.ukraineAssets?.propertyTypes && profile.ukraineAssets.propertyTypes.length > 0 && (
                                    <div className="space-y-2">
                                        <Label className="text-sm">{t('wizard.assets_ukraine.rentalIncome') || `Rental Income (${countryCurrency}, optional)`}</Label>
                                        <Input
                                            type="number"
                                            placeholder="0"
                                            min="0"
                                            value={profile.ukraineAssets?.propertyRentalIncome || ''}
                                            onChange={(e) => setProfile(p => ({
                                                ...p,
                                                ukraineAssets: {
                                                    ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                                    propertyRentalIncome: parseFloat(e.target.value) || 0
                                                }
                                            }))}
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <Separator />

                    {/* Bank Accounts */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <Label className="text-base font-semibold">{t('wizard.assets_ukraine.bankAccounts') || 'Bank Accounts'}</Label>
                                <p className="text-sm text-muted-foreground mt-1">
                                    {t('wizard.assets_ukraine.bankAccountsDesc') || 'Do you have bank accounts in Ukraine?'}
                                </p>
                            </div>
                            <Switch
                                checked={profile.ukraineAssets?.hasBankAccounts || false}
                                onCheckedChange={(checked) => setProfile(p => ({
                                    ...p,
                                    ukraineAssets: {
                                        ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                        hasBankAccounts: checked
                                    }
                                }))}
                            />
                        </div>
                    </div>

                    <Separator />

                    {/* Business Assets */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <Label className="text-base font-semibold">{t('wizard.assets_ukraine.business') || 'Business'}</Label>
                                <p className="text-sm text-muted-foreground mt-1">
                                    {t('wizard.assets_ukraine.businessDesc') || 'Do you own a business in Ukraine?'}
                                </p>
                            </div>
                            <Switch
                                checked={profile.ukraineAssets?.hasBusiness || false}
                                onCheckedChange={(checked) => setProfile(p => ({
                                    ...p,
                                    ukraineAssets: {
                                        ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                        hasBusiness: checked
                                    }
                                }))}
                            />
                        </div>
                    </div>

                    <Separator />

                    {/* Asset Sales */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <Label className="text-base font-semibold">{t('wizard.assets_ukraine.sales') || 'Asset Sales'}</Label>
                                <p className="text-sm text-muted-foreground mt-1">
                                    {t('wizard.assets_ukraine.salesDesc') || 'Did you sell any assets in Ukraine during the tax year?'}
                                </p>
                            </div>
                            <Switch
                                checked={profile.ukraineAssets?.soldAssets || false}
                                onCheckedChange={(checked) => {
                                    setProfile(p => ({
                                        ...p,
                                        ukraineAssets: {
                                            ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                            soldAssets: checked,
                                            soldAssetsDetails: checked
                                                ? (p.ukraineAssets?.soldAssetsDetails && p.ukraineAssets.soldAssetsDetails.length > 0
                                                    ? p.ukraineAssets.soldAssetsDetails
                                                    : [{ ...EMPTY_SOLD_ASSET }])
                                                : []
                                        }
                                    }));
                                }}
                            />
                        </div>

                        {profile.ukraineAssets?.soldAssets && (
                            <div className="pl-4 border-l-2 border-primary space-y-3 animate-in fade-in">
                                {(profile.ukraineAssets.soldAssetsDetails || []).map((detail, detailIndex) => (
                                    <Card key={detailIndex} className="p-3 space-y-2">
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                            <Input
                                                placeholder={t('wizard.assets_ukraine.salesType') || 'Тип активу'}
                                                value={detail.type || ''}
                                                onChange={(e) => setProfile(p => {
                                                    const current = [...(p.ukraineAssets?.soldAssetsDetails || [])];
                                                    current[detailIndex] = { ...current[detailIndex], type: e.target.value };
                                                    return {
                                                        ...p,
                                                        ukraineAssets: {
                                                            ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                                            soldAssets: true,
                                                            soldAssetsDetails: current
                                                        }
                                                    };
                                                })}
                                            />
                                            <Input
                                                type="number"
                                                min="0"
                                                placeholder={t('wizard.assets_ukraine.salesAmount') || `Сума продажу (${countryCurrency})`}
                                                value={detail.saleAmount || ''}
                                                onChange={(e) => setProfile(p => {
                                                    const current = [...(p.ukraineAssets?.soldAssetsDetails || [])];
                                                    current[detailIndex] = { ...current[detailIndex], saleAmount: parseFloat(e.target.value) || 0 };
                                                    return {
                                                        ...p,
                                                        ukraineAssets: {
                                                            ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                                            soldAssets: true,
                                                            soldAssetsDetails: current
                                                        }
                                                    };
                                                })}
                                            />
                                            <Input
                                                type="number"
                                                min="0"
                                                placeholder={t('wizard.assets_ukraine.taxPaidUA') || `Податок сплачено (${countryCurrency})`}
                                                value={detail.taxPaidInUkraine || ''}
                                                onChange={(e) => setProfile(p => {
                                                    const current = [...(p.ukraineAssets?.soldAssetsDetails || [])];
                                                    current[detailIndex] = { ...current[detailIndex], taxPaidInUkraine: parseFloat(e.target.value) || 0 };
                                                    return {
                                                        ...p,
                                                        ukraineAssets: {
                                                            ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                                            soldAssets: true,
                                                            soldAssetsDetails: current
                                                        }
                                                    };
                                                })}
                                            />
                                        </div>
                                        <div className="flex justify-end">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => setProfile(p => {
                                                    const current = [...(p.ukraineAssets?.soldAssetsDetails || [])];
                                                    current.splice(detailIndex, 1);
                                                    return {
                                                        ...p,
                                                        ukraineAssets: {
                                                            ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                                            soldAssets: current.length > 0,
                                                            soldAssetsDetails: current
                                                        }
                                                    };
                                                })}
                                            >
                                                <Trash2 className="w-4 h-4 mr-1" /> {t('wizard.remove') || 'Видалити'}
                                            </Button>
                                        </div>
                                    </Card>
                                ))}

                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setProfile(p => ({
                                        ...p,
                                        ukraineAssets: {
                                            ...(p.ukraineAssets || EMPTY_UKRAINE_ASSETS),
                                            soldAssets: true,
                                            soldAssetsDetails: [...(p.ukraineAssets?.soldAssetsDetails || []), { ...EMPTY_SOLD_ASSET }]
                                        }
                                    }))}
                                >
                                    <Plus className="w-4 h-4 mr-2" /> {t('wizard.assets_ukraine.addSale') || 'Додати продаж'}
                                </Button>
                            </div>
                        )}
                    </div>

                    <div className="pt-4 border-t">
                        <p className="text-xs text-muted-foreground">
                            {t('wizard.assets_ukraine.note') || 'Note: This information may be required for tax declaration purposes depending on your country of residence.'}
                        </p>
                    </div>
                </Card>
            </div>
        );
    }

    // --- SOCIAL INSURANCE ---
    if (stepId === 'social_insurance') {
        // Determine country from profile - check all residence periods
        const countryCode = profile.residencePeriods && profile.residencePeriods.length > 0 
            ? profile.residencePeriods[0].country 
            : 'BG';
        const normalizedCountryCode = (countryCode || 'BG').toUpperCase();
        const isPL = normalizedCountryCode === 'PL';
        const isBG = normalizedCountryCode === 'BG';
        
        // Get country-specific translation keys
        const titleKey = isPL
            ? 'wizard.social_insurance.pl.title'
            : isBG
                ? 'wizard.social_insurance.bg.title'
                : '';
        const descKey = isPL
            ? 'wizard.social_insurance.pl.desc'
            : isBG
                ? 'wizard.social_insurance.bg.desc'
                : '';
        const questionKey = isPL
            ? 'wizard.social_insurance.pl.question'
            : isBG
                ? 'wizard.social_insurance.bg.question'
                : '';
        
        // Fallback texts based on country (only if translation not found)
        const fallbackTitle = isPL ? 'Соціальне страхування (ZUS)' : 'Соціальне страхування';
        const fallbackDesc = isPL 
            ? 'Чи зареєстровані ви в системі соціального страхування Польщі (ZUS)?' 
            : isBG
                ? 'Чи зареєстровані ви в системі соціального страхування в Болгарії?'
                : `Чи зареєстровані ви в системі соціального страхування у ${normalizedCountryCode}?`;
        const fallbackQuestion = isPL 
            ? 'Ви самозастраховані в Польщі (ZUS)?' 
            : isBG
                ? 'Ви самозастраховані в Болгарії?'
                : 'Ви самозастраховані?';
        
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
                            {questionKey ? tr(questionKey, fallbackQuestion) : fallbackQuestion}
                        </Label>
                        <Switch
                            checked={profile.isSelfInsured === 'YES'}
                            onCheckedChange={(checked) => setProfile(p => ({ ...p, isSelfInsured: checked ? 'YES' : 'NO' }))}
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <Label className="text-sm">
                            {isPL
                                ? tr('wizard.social_insurance.pl.registered', 'Чи зареєстровані ви в польській системі страхування?')
                                : tr('wizard.social_insurance.bg.registered', 'Чи зареєстровані ви в системі страхування?')}
                        </Label>
                        <Switch
                            checked={profile.socialInsurance?.isRegisteredInBG || false}
                            onCheckedChange={(checked) => setProfile(p => ({
                                ...p,
                                socialInsurance: {
                                    ...(p.socialInsurance || EMPTY_SOCIAL_INSURANCE),
                                    isRegisteredInBG: checked
                                }
                            }))}
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <Label className="text-sm">
                            {isPL
                                ? tr('wizard.social_insurance.pl.voluntary', 'Добровільне страхування?')
                                : tr('wizard.social_insurance.bg.voluntary', 'Добровільне страхування?')}
                        </Label>
                        <Switch
                            checked={profile.socialInsurance?.isVoluntary || false}
                            onCheckedChange={(checked) => setProfile(p => ({
                                ...p,
                                socialInsurance: {
                                    ...(p.socialInsurance || EMPTY_SOCIAL_INSURANCE),
                                    isVoluntary: checked
                                }
                            }))}
                        />
                    </div>
                    
                    {isPL && profile.isSelfInsured === 'YES' && (
                        <div className="pt-4 border-t space-y-3 animate-in fade-in">
                            <div className="space-y-2">
                                <Label className="text-sm">{tr('wizard.social_insurance.pl.contributionsPaid', 'Сплачені внески в Польщі (PLN)')}</Label>
                                                                <Label className="text-sm">{tr('wizard.social_insurance.pl.contributionsPaid', `Сплачені внески в Польщі (${countryCurrency})`)}</Label>
                                <Input
                                    type="number"
                                    placeholder="0"
                                    min="0"
                                    value={profile.socialInsurance?.contributionsPaidInPL || ''}
                                    onChange={(e) => setProfile(p => ({
                                        ...p,
                                        socialInsurance: {
                                            ...(p.socialInsurance || EMPTY_SOCIAL_INSURANCE),
                                            contributionsPaidInPL: parseFloat(e.target.value) || 0
                                        }
                                    }))}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-sm">{tr('wizard.social_insurance.pl.contributionsPaidUA', `Сплачені внески в Україні (${countryCurrency}, для потенційного заліку)`)}</Label>
                                <Input
                                    type="number"
                                    placeholder="0"
                                    min="0"
                                    value={profile.socialInsurance?.contributionsPaidInUkraine || ''}
                                    onChange={(e) => setProfile(p => ({
                                        ...p,
                                        socialInsurance: {
                                            ...(p.socialInsurance || EMPTY_SOCIAL_INSURANCE),
                                            contributionsPaidInUkraine: parseFloat(e.target.value) || 0
                                        }
                                    }))}
                                />
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {tr('wizard.social_insurance.pl.note', 'Enter the total amount of ZUS contributions you paid in Poland during the tax year.')}
                            </p>
                        </div>
                    )}
                </Card>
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
                        {tr('wizard.financial_assistance.note', 'Цей крок необовʼязковий. Якщо не отримували допомогу — можете пропустити.')}
                    </p>
                </Card>
            </div>
        );
    }

    return <div>Income Step Logic Error: Unknown step {stepId}</div>;
};
