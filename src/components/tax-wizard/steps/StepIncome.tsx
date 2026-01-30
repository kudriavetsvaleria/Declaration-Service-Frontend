import React from 'react';
import { StepProps } from '@/lib/wizard/types';
import { Plus, Trash2, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
// Removed unused Table/TableBody/TableCell/TableHead/TableHeader/TableRow imports
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { TaxProfile } from '@/lib/tax/types';
import { useLanguage } from '@/i18n/LanguageContext';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

const INCOME_CATEGORIES: Array<TaxProfile['incomes'][0]['category']> = [
    'EMPLOYMENT', 'FREELANCE', 'RENT', 'DIVIDEND', 'INTEREST', 'PENSION', 'ROYALTY', 'PROPERTY_SALE', 'OTHER'
];

const CURRENCIES = ['EUR', 'USD', 'PLN', 'GBP', 'UAH'];
const PERIODS = [
    { value: 'MONTH', label: 'Month' },
    { value: 'YEAR', label: 'Year' }
] as const;

export const StepIncome: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { t } = useLanguage();

    const addIncome = (category: TaxProfile['incomes'][0]['category'] = 'EMPLOYMENT') => {
        const newId = typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `income_${Date.now()}`;

        setProfile(prev => ({
            ...prev,
            incomes: [
                ...prev.incomes,
                {
                    id: newId,
                    category,
                    sourceCountry: '',
                    grossAmount: 0,
                    taxWithheld: 0,
                    hasProofOfTax: false,
                    currency: 'EUR', // Default
                    period: 'YEAR' // Default to annual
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

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {INCOME_CATEGORIES.map(cat => (
                        <Card
                            key={cat}
                            className={`p-5 cursor-pointer transition-all border-2 hover:shadow-md ${
                                hasCategory(cat) 
                                    ? 'border-primary bg-primary/5 shadow-sm' 
                                    : 'border-slate-200 hover:border-primary/50 bg-white'
                            }`}
                            onClick={() => toggleCategory(cat)}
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
                        </Card>
                    ))}
                </div>

                {/* Zero Income Confirmation */}
                {profile.incomes.length === 0 && (
                    <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                        <p className="text-sm text-amber-800 font-medium">
                            If you had no income in {profile.taxYear}, you can proceed to the next step. Otherwise, please select at least one income category above.
                        </p>
                    </div>
                )}

                {profile.incomes.length > 0 && (
                    <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                        <p className="text-sm text-green-800 font-medium">
                            ✓ {profile.incomes.length} income categor{profile.incomes.length === 1 ? 'y' : 'ies'} selected. Proceed to the next step to enter details.
                        </p>
                    </div>
                )}
            </div>
        );
    }

    // --- SUB-STEP 2: LIST / DETAILS ---
    if (stepId === 'income_list') {
        // Categories where employer handles tax - user enters NET income
        const isEmployerPaidCategory = (cat: string) => ['EMPLOYMENT', 'PENSION'].includes(cat);
        // Categories where user might self-pay or have withholding
        const showTaxInput = (cat: string) => ['FREELANCE', 'RENT', 'DIVIDEND', 'INTEREST', 'ROYALTY', 'PROPERTY_SALE', 'OTHER'].includes(cat);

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
                                            onValueChange={(val: any) => updateIncome(index, 'category', val)}
                                        >
                                            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                {INCOME_CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{t(`wizard.income.cat.${cat}`) || cat}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-sm font-semibold text-slate-700">{t('wizard.country') || 'Source Country'}</Label>
                                        <Input
                                            value={income.sourceCountry}
                                            onChange={(e) => updateIncome(index, 'sourceCountry', e.target.value.toUpperCase())}
                                            placeholder="BG"
                                            className="uppercase h-10"
                                            maxLength={2}
                                        />
                                        <p className="text-xs text-slate-500">ISO country code (e.g., BG, DE, US)</p>
                                    </div>

                                    {/* Row 2: Income Amount - Conditional Label */}
                                    <div className="space-y-2">
                                        <Label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                                            {isEmployerPaid
                                                ? (t('wizard.income.net_label') || "Net Income (after deductions)")
                                                : (t('wizard.income.gross_label') || "Gross Income (before tax)")}
                                            <Info className="w-4 h-4 text-slate-400" />
                                        </Label>
                                        <div className="flex gap-2">
                                            <Select
                                                value={income.currency || 'EUR'}
                                                onValueChange={(val: any) => updateIncome(index, 'currency', val)}
                                            >
                                                <SelectTrigger className="w-[100px] h-10"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    {CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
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
                                                onValueChange={(val: 'MONTH' | 'YEAR') => updateIncome(index, 'period', val)}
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
                                        {isEmployerPaid && (
                                            <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-md">
                                                <p className="text-xs text-blue-700 font-medium">
                                                    {t('wizard.income.employer_note') || "Your employer has already paid taxes on this income. Enter your net (take-home) amount."}
                                                </p>
                                            </div>
                                        )}
                                    </div>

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
                                                <Label htmlFor={`tax-toggle-${index}`} className="text-sm font-normal">
                                                    {t('wizard.income.tax_withheld_question') || "Was any tax withheld or paid?"}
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
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div>
                    <h3 className="text-xl font-medium mb-2">{t('wizard.assets_ukraine.title') || 'Assets in Ukraine'}</h3>
                    <p className="text-muted-foreground">{t('wizard.assets_ukraine.subtitle') || 'Do you have assets in Ukraine that need to be declared?'}</p>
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
                                        ...(p.ukraineAssets || {}),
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
                                                            ...(p.ukraineAssets || {}),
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
                                        <Label className="text-sm">{t('wizard.assets_ukraine.rentalIncome') || 'Rental Income (UAH, optional)'}</Label>
                                        <Input
                                            type="number"
                                            placeholder="0"
                                            min="0"
                                            value={profile.ukraineAssets?.propertyRentalIncome || ''}
                                            onChange={(e) => setProfile(p => ({
                                                ...p,
                                                ukraineAssets: {
                                                    ...(p.ukraineAssets || {}),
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
                                        ...(p.ukraineAssets || {}),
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
                                        ...(p.ukraineAssets || {}),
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
                                checked={false}
                                onCheckedChange={(checked) => {
                                    // Track asset sales if needed
                                }}
                            />
                        </div>

                        {false && (
                            <div className="pl-4 border-l-2 border-primary space-y-3 animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="text-sm">{t('wizard.assets_ukraine.salesAmount') || 'Sale Amount (UAH)'}</Label>
                                    <Input
                                        type="number"
                                        placeholder="0"
                                        min="0"
                                        value={profile.ukraineAssets?.salesAmount || ''}
                                        onChange={(e) => setProfile(p => ({
                                            ...p,
                                            ukraineAssets: {
                                                ...p.ukraineAssets,
                                                salesAmount: parseFloat(e.target.value) || 0
                                            }
                                        }))}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-sm">{t('wizard.assets_ukraine.salesDate') || 'Sale Date'}</Label>
                                    <Input
                                        type="date"
                                        value={profile.ukraineAssets?.salesDate || ''}
                                        onChange={(e) => setProfile(p => ({
                                            ...p,
                                            ukraineAssets: {
                                                ...p.ukraineAssets,
                                                salesDate: e.target.value
                                            }
                                        }))}
                                    />
                                </div>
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
        
        // Force country code to be uppercase
        const normalizedCountryCode = countryCode?.toUpperCase() === 'PL' ? 'PL' : 'BG';
        
        // Get country-specific translations
        const titleKey = normalizedCountryCode === 'PL' 
            ? 'wizard.social_insurance.pl.title' 
            : 'wizard.social_insurance.bg.title';
        const descKey = normalizedCountryCode === 'PL'
            ? 'wizard.social_insurance.pl.desc'
            : 'wizard.social_insurance.bg.desc';
        const questionKey = normalizedCountryCode === 'PL'
            ? 'wizard.social_insurance.pl.question'
            : 'wizard.social_insurance.bg.question';
        
        // Get translations
        const title = t(titleKey);
        const desc = t(descKey);
        const question = t(questionKey);
        
        // Fallback texts based on country (only if translation not found)
        const fallbackTitle = normalizedCountryCode === 'PL' ? 'Соціальне страхування (ZUS)' : 'Соціальне страхування';
        const fallbackDesc = normalizedCountryCode === 'PL' 
            ? 'Чи зареєстровані ви в системі соціального страхування Польщі (ZUS)?' 
            : 'Чи зареєстровані ви в системі соціального страхування в Болгарії?';
        const fallbackQuestion = normalizedCountryCode === 'PL' 
            ? 'Ви самозастраховані в Польщі (ZUS)?' 
            : 'Ви самозастраховані в Болгарії?';
        
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div>
                    <h3 className="text-xl font-medium mb-2">
                        {title || fallbackTitle}
                    </h3>
                    <p className="text-muted-foreground">
                        {desc || fallbackDesc}
                    </p>
                </div>
                <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <Label className="text-base">
                            {question || fallbackQuestion}
                        </Label>
                        <Switch
                            checked={profile.isSelfInsured === 'YES'}
                            onCheckedChange={(checked) => setProfile(p => ({ ...p, isSelfInsured: checked ? 'YES' : 'NO' }))}
                        />
                    </div>
                    
                    {normalizedCountryCode === 'PL' && profile.isSelfInsured === 'YES' && (
                        <div className="pt-4 border-t space-y-3 animate-in fade-in">
                            <div className="space-y-2">
                                <Label className="text-sm">{t('wizard.social_insurance.pl.contributionsPaid') || 'Contributions Paid in Poland (PLN)'}</Label>
                                <Input
                                    type="number"
                                    placeholder="0"
                                    min="0"
                                    value={profile.socialInsurance?.contributionsPaidInBG || ''}
                                    onChange={(e) => setProfile(p => ({
                                        ...p,
                                        socialInsurance: {
                                            ...(p.socialInsurance || {}),
                                            contributionsPaidInBG: parseFloat(e.target.value) || 0
                                        }
                                    }))}
                                />
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {t('wizard.social_insurance.pl.note') || 'Enter the total amount of ZUS contributions you paid in Poland during the tax year.'}
                            </p>
                        </div>
                    )}
                </Card>
            </div>
        );
    }

    // --- FINANCIAL ASSISTANCE ---
    if (stepId === 'financial_assistance') {
        const countryCode = profile.residencePeriods[0]?.country || 'BG';
        const currency = countryCode === 'PL' ? 'PLN' : 'BGN';
        
        // Get country-specific translations
        const titleKey = countryCode === 'PL' 
            ? 'wizard.financial_assistance.pl.title' 
            : 'wizard.financial_assistance.bg.title';
        const descKey = countryCode === 'PL'
            ? 'wizard.financial_assistance.pl.desc'
            : 'wizard.financial_assistance.bg.desc';
        
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div>
                    <h3 className="text-xl font-medium mb-2">
                        {t(titleKey) || 'Financial Assistance'}
                    </h3>
                    <p className="text-muted-foreground">
                        {t(descKey) || (countryCode === 'PL' 
                            ? 'Did you receive any financial assistance in Poland?' 
                            : 'Did you receive any financial assistance?')}
                    </p>
                </div>
                <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <Label className="text-base">
                            {t('wizard.financial_assistance.question') || 'Did you receive financial assistance?'}
                        </Label>
                        <Switch
                            checked={profile.financialAssistance?.receivedGovernmentAid || profile.financialAssistance?.receivedTransfers || false}
                            onCheckedChange={(checked) => setProfile(p => ({
                                ...p,
                                financialAssistance: {
                                    ...(p.financialAssistance || {}),
                                    receivedGovernmentAid: checked,
                                    receivedTransfers: checked
                                }
                            }))}
                        />
                    </div>
                    
                    {(profile.financialAssistance?.receivedGovernmentAid || profile.financialAssistance?.receivedTransfers) && (
                        <div className="pt-4 border-t space-y-3 animate-in fade-in">
                            <div className="space-y-2">
                                <Label className="text-sm">
                                    {t('wizard.financial_assistance.amount') || `Total Amount (${currency})`}
                                </Label>
                                <Input
                                    type="number"
                                    placeholder="0"
                                    min="0"
                                    value={profile.financialAssistance?.governmentAidDetails?.reduce((sum, d) => sum + (d.amount || 0), 0) || 
                                           profile.financialAssistance?.transferDetails?.reduce((sum, d) => sum + (d.amount || 0), 0) || ''}
                                    onChange={(e) => {
                                        const amount = parseFloat(e.target.value) || 0;
                                        setProfile(p => ({
                                            ...p,
                                            financialAssistance: {
                                                ...(p.financialAssistance || {}),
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
                            <p className="text-xs text-muted-foreground">
                                {t('wizard.financial_assistance.note') || 'This step is optional. You can skip it if you didn\'t receive financial assistance.'}
                            </p>
                        </div>
                    )}
                </Card>
            </div>
        );
    }

    return <div>Income Step Logic Error: Unknown step {stepId}</div>;
};
