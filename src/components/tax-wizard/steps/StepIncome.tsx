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
import { Card, CardContent } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { CurrencySelector } from '@/components/ui/currency-selector';
import { Currency, Money } from '@/lib/tax/money';
import { Globe } from 'lucide-react';

const INCOME_CATEGORIES: Array<TaxProfile['incomes'][0]['category']> = [
    'EMPLOYMENT', 'FREELANCE', 'RENT', 'DIVIDEND', 'INTEREST', 'PENSION', 'ROYALTY', 'PROPERTY_SALE', 'OTHER'
];

const CURRENCIES = ['EUR', 'USD', 'BGN', 'GBP', 'UAH'];

export const StepIncome: React.FC<StepProps> = ({ profile, setProfile, stepId, displayCurrency = 'EUR', setDisplayCurrency }) => {
    const { t } = useLanguage();
    
    // Helper function to format amounts in display currency
    const formatAmount = (amount: number, sourceCurrency: Currency = 'BGN'): { amount: number; currency: Currency } => {
        if (displayCurrency === sourceCurrency) {
            return { amount, currency: displayCurrency };
        }
        const money = Money.of(amount, sourceCurrency);
        const converted = money.toCurrency(displayCurrency);
        return { amount: converted.rounded(2), currency: displayCurrency };
    };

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
                    currency: 'EUR' // Default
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
                    <h3 className="text-2xl font-bold text-slate-900 mb-3">{t('wizard.income.title') || 'Income Sources'}</h3>
                    <p className="text-slate-600 leading-relaxed">{t('wizard.income.subtitle') || 'Select all types of income you received during the tax year. You can add multiple sources of the same type.'}</p>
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
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.income.detailsTitle') || 'Income Details'}</h3>
                    <p className="text-sm text-slate-600">{t('wizard.income.detailsSubtitle') || 'Enter detailed information for each income source'}</p>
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
                                                <SelectTrigger className="w-[110px] h-10"><SelectValue /></SelectTrigger>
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
                                                className="h-10 text-base"
                                            />
                                        </div>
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
        const assets = profile.ukraineAssets || {
            hasProperty: false,
            hasBankAccounts: false,
            hasBusiness: false,
            soldAssets: false
        };

        const updateAssets = (field: keyof typeof assets, value: any) => {
            setProfile(prev => ({
                ...prev,
                ukraineAssets: {
                    ...prev.ukraineAssets,
                    ...assets,
                    [field]: value
                } as any
            }));
        };

        const addSoldAsset = () => {
            const newAsset = { type: '', saleAmount: 0, taxPaidInUkraine: 0 };
            setProfile(prev => ({
                ...prev,
                ukraineAssets: {
                    ...prev.ukraineAssets,
                    ...assets,
                    soldAssetsDetails: [...(prev.ukraineAssets?.soldAssetsDetails || []), newAsset]
                } as any
            }));
        };

        const removeSoldAsset = (index: number) => {
            setProfile(prev => ({
                ...prev,
                ukraineAssets: {
                    ...prev.ukraineAssets,
                    ...assets,
                    soldAssetsDetails: prev.ukraineAssets?.soldAssetsDetails?.filter((_, i) => i !== index) || []
                } as any
            }));
        };

        const updateSoldAsset = (index: number, field: string, value: any) => {
            setProfile(prev => {
                const details = [...(prev.ukraineAssets?.soldAssetsDetails || [])];
                details[index] = { ...details[index], [field]: value };
                return {
                    ...prev,
                    ukraineAssets: {
                        ...prev.ukraineAssets,
                        ...assets,
                        soldAssetsDetails: details
                    } as any
                };
            });
        };

        const togglePropertyType = (type: 'APARTMENT' | 'HOUSE' | 'LAND') => {
            const currentTypes = assets.propertyTypes || [];
            const newTypes = currentTypes.includes(type)
                ? currentTypes.filter(t => t !== type)
                : [...currentTypes, type];
            updateAssets('propertyTypes', newTypes);
        };

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.assets_ukraine.title')}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.assets_ukraine.subtitle')}</p>
                        </div>
                        {setDisplayCurrency && (
                            <div className="flex items-center gap-2">
                                <Globe className="w-4 h-4 text-slate-500" />
                                <CurrencySelector 
                                    value={displayCurrency}
                                    onChange={setDisplayCurrency}
                                    availableCurrencies={['EUR', 'BGN', 'UAH']}
                                />
                            </div>
                        )}
                    </div>
                </div>

                <Card>
                    <CardContent className="p-6 space-y-6">
                        {/* Property */}
                        <div className="space-y-4">
                            <Label className="text-base font-semibold">{t('wizard.assets_ukraine.hasProperty')}</Label>
                            <RadioGroup
                                value={assets.hasProperty ? 'YES' : 'NO'}
                                onValueChange={(val) => updateAssets('hasProperty', val === 'YES')}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="prop-yes" />
                                    <Label htmlFor="prop-yes" className="cursor-pointer">{t('common.yes')}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="prop-no" />
                                    <Label htmlFor="prop-no" className="cursor-pointer">{t('common.no')}</Label>
                                </div>
                            </RadioGroup>
                            {assets.hasProperty && (
                                <div className="space-y-4 pl-4 border-l-2 border-slate-200 animate-in fade-in">
                                    <div className="space-y-2">
                                        <Label>{t('wizard.assets_ukraine.propertyTypes')}</Label>
                                        <div className="flex flex-wrap gap-3">
                                            {(['APARTMENT', 'HOUSE', 'LAND'] as const).map(type => (
                                                <div key={type} className="flex items-center space-x-2">
                                                    <Checkbox
                                                        checked={assets.propertyTypes?.includes(type) || false}
                                                        onCheckedChange={() => togglePropertyType(type)}
                                                        id={`prop-type-${type}`}
                                                    />
                                                    <Label htmlFor={`prop-type-${type}`} className="cursor-pointer">
                                                        {type === 'APARTMENT' && t('wizard.assets_ukraine.propertyTypeApartment')}
                                                        {type === 'HOUSE' && t('wizard.assets_ukraine.propertyTypeHouse')}
                                                        {type === 'LAND' && t('wizard.assets_ukraine.propertyTypeLand')}
                                                    </Label>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>{t('wizard.assets_ukraine.propertyRentalIncome')}</Label>
                                        <Input
                                            type="number"
                                            value={assets.propertyRentalIncome || ''}
                                            onChange={(e) => updateAssets('propertyRentalIncome', parseFloat(e.target.value) || 0)}
                                            placeholder="0"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="border-t pt-4" />

                        {/* Bank Accounts */}
                        <div className="space-y-4">
                            <Label className="text-base font-semibold">{t('wizard.assets_ukraine.hasBankAccounts')}</Label>
                            <RadioGroup
                                value={assets.hasBankAccounts ? 'YES' : 'NO'}
                                onValueChange={(val) => updateAssets('hasBankAccounts', val === 'YES')}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="bank-yes" />
                                    <Label htmlFor="bank-yes" className="cursor-pointer">{t('common.yes')}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="bank-no" />
                                    <Label htmlFor="bank-no" className="cursor-pointer">{t('common.no')}</Label>
                                </div>
                            </RadioGroup>
                            {assets.hasBankAccounts && (
                                <div className="space-y-2 pl-4 border-l-2 border-slate-200 animate-in fade-in">
                                    <Label>{t('wizard.assets_ukraine.bankInterestIncome')}</Label>
                                    <Input
                                        type="number"
                                        value={assets.bankInterestIncome || ''}
                                        onChange={(e) => updateAssets('bankInterestIncome', parseFloat(e.target.value) || 0)}
                                        placeholder="0"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="border-t pt-4" />

                        {/* Business */}
                        <div className="space-y-4">
                            <Label className="text-base font-semibold">{t('wizard.assets_ukraine.hasBusiness')}</Label>
                            <RadioGroup
                                value={assets.hasBusiness ? 'YES' : 'NO'}
                                onValueChange={(val) => updateAssets('hasBusiness', val === 'YES')}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="biz-yes" />
                                    <Label htmlFor="biz-yes" className="cursor-pointer">{t('common.yes')}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="biz-no" />
                                    <Label htmlFor="biz-no" className="cursor-pointer">{t('common.no')}</Label>
                                </div>
                            </RadioGroup>
                            {assets.hasBusiness && (
                                <div className="space-y-4 pl-4 border-l-2 border-slate-200 animate-in fade-in">
                                    <div className="space-y-2">
                                        <Label>{t('wizard.assets_ukraine.businessOwnership')}</Label>
                                        <Input
                                            type="number"
                                            min="0"
                                            max="100"
                                            value={assets.businessOwnership || ''}
                                            onChange={(e) => updateAssets('businessOwnership', parseFloat(e.target.value) || 0)}
                                            placeholder="0"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>{t('wizard.assets_ukraine.businessType')}</Label>
                                        <Input
                                            value={assets.businessType || ''}
                                            onChange={(e) => updateAssets('businessType', e.target.value)}
                                            placeholder=""
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>{t('wizard.assets_ukraine.businessDividends')}</Label>
                                        <Input
                                            type="number"
                                            value={assets.businessDividends || ''}
                                            onChange={(e) => updateAssets('businessDividends', parseFloat(e.target.value) || 0)}
                                            placeholder="0"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="border-t pt-4" />

                        {/* Sold Assets */}
                        <div className="space-y-4">
                            <Label className="text-base font-semibold">{t('wizard.assets_ukraine.soldAssets')}</Label>
                            <RadioGroup
                                value={assets.soldAssets ? 'YES' : 'NO'}
                                onValueChange={(val) => updateAssets('soldAssets', val === 'YES')}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="sold-yes" />
                                    <Label htmlFor="sold-yes" className="cursor-pointer">{t('common.yes')}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="sold-no" />
                                    <Label htmlFor="sold-no" className="cursor-pointer">{t('common.no')}</Label>
                                </div>
                            </RadioGroup>
                            {assets.soldAssets && (
                                <div className="space-y-4 pl-4 border-l-2 border-slate-200 animate-in fade-in">
                                    {(assets.soldAssetsDetails || []).map((asset, idx) => (
                                        <Card key={idx} className="p-4">
                                            <div className="space-y-4">
                                                <div className="space-y-2">
                                                    <Label>{t('wizard.assets_ukraine.soldAssetType')}</Label>
                                                    <Input
                                                        value={asset.type}
                                                        onChange={(e) => updateSoldAsset(idx, 'type', e.target.value)}
                                                        placeholder=""
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label>{t('wizard.assets_ukraine.saleAmount')}</Label>
                                                    <Input
                                                        type="number"
                                                        value={asset.saleAmount || ''}
                                                        onChange={(e) => updateSoldAsset(idx, 'saleAmount', parseFloat(e.target.value) || 0)}
                                                        placeholder="0"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label>{t('wizard.assets_ukraine.taxPaidInUkraine')}</Label>
                                                    <Input
                                                        type="number"
                                                        value={asset.taxPaidInUkraine || ''}
                                                        onChange={(e) => updateSoldAsset(idx, 'taxPaidInUkraine', parseFloat(e.target.value) || 0)}
                                                        placeholder="0"
                                                    />
                                                </div>
                                                <Button variant="ghost" size="sm" onClick={() => removeSoldAsset(idx)} className="text-red-600">
                                                    <Trash2 className="w-4 h-4 mr-2" /> {t('wizard.remove')}
                                                </Button>
                                            </div>
                                        </Card>
                                    ))}
                                    <Button variant="outline" onClick={addSoldAsset}>
                                        <Plus className="w-4 h-4 mr-2" /> {t('wizard.assets_ukraine.addSoldAsset')}
                                    </Button>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // --- SOCIAL INSURANCE ---
    if (stepId === 'social_insurance') {
        const insurance = profile.socialInsurance || {
            isRegisteredInBG: false,
            isVoluntary: false
        };

        const updateInsurance = (field: keyof typeof insurance, value: any) => {
            setProfile(prev => ({
                ...prev,
                socialInsurance: {
                    ...prev.socialInsurance,
                    ...insurance,
                    [field]: value
                } as any
            }));
        };

        const updateEmploymentType = (type: 'EMPLOYEE' | 'SELF_EMPLOYED' | 'BUSINESS_OWNER' | 'UNEMPLOYED') => {
            setProfile(prev => ({ ...prev, employmentType: type }));
        };

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.social_insurance.title')}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.social_insurance.subtitle')}</p>
                        </div>
                        {setDisplayCurrency && (
                            <div className="flex items-center gap-2">
                                <Globe className="w-4 h-4 text-slate-500" />
                                <CurrencySelector 
                                    value={displayCurrency}
                                    onChange={setDisplayCurrency}
                                    availableCurrencies={['EUR', 'BGN', 'UAH']}
                                />
                            </div>
                        )}
                    </div>
                </div>

                <Card>
                    <CardContent className="p-6 space-y-6">
                        {/* Employment Type */}
                        <div className="space-y-4">
                            <Label className="text-base font-semibold">{t('wizard.social_insurance.employmentType')}</Label>
                            <RadioGroup
                                value={profile.employmentType || ''}
                                onValueChange={(val) => updateEmploymentType(val as any)}
                                className="space-y-3"
                            >
                                {(['EMPLOYEE', 'SELF_EMPLOYED', 'BUSINESS_OWNER', 'UNEMPLOYED'] as const).map(type => (
                                    <div key={type} className="flex items-center space-x-2">
                                        <RadioGroupItem value={type} id={`emp-${type}`} />
                                        <Label htmlFor={`emp-${type}`} className="cursor-pointer">
                                            {t(`wizard.social_insurance.employmentTypes.${type}`)}
                                        </Label>
                                    </div>
                                ))}
                            </RadioGroup>
                        </div>

                        <div className="border-t pt-4" />

                        {/* Registration */}
                        <div className="space-y-4">
                            <Label className="text-base font-semibold">{t('wizard.social_insurance.isRegisteredInBG')}</Label>
                            <RadioGroup
                                value={insurance.isRegisteredInBG ? 'YES' : 'NO'}
                                onValueChange={(val) => updateInsurance('isRegisteredInBG', val === 'YES')}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="reg-yes" />
                                    <Label htmlFor="reg-yes" className="cursor-pointer">{t('common.yes')}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="reg-no" />
                                    <Label htmlFor="reg-no" className="cursor-pointer">{t('common.no')}</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        {insurance.isRegisteredInBG && (
                            <div className="space-y-4 pl-4 border-l-2 border-slate-200 animate-in fade-in">
                                <div className="space-y-4">
                                    <Label className="text-base font-semibold">{t('wizard.social_insurance.isVoluntary')}</Label>
                                    <RadioGroup
                                        value={insurance.isVoluntary ? 'YES' : 'NO'}
                                        onValueChange={(val) => updateInsurance('isVoluntary', val === 'YES')}
                                        className="flex gap-6"
                                    >
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="YES" id="vol-yes" />
                                            <Label htmlFor="vol-yes" className="cursor-pointer">{t('common.yes')}</Label>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="NO" id="vol-no" />
                                            <Label htmlFor="vol-no" className="cursor-pointer">{t('common.no')}</Label>
                                        </div>
                                    </RadioGroup>
                                </div>

                                <div className="space-y-2">
                                    <Label>{t('wizard.social_insurance.contributionsPaidInBG')}</Label>
                                    <Input
                                        type="number"
                                        value={insurance.contributionsPaidInBG || ''}
                                        onChange={(e) => updateInsurance('contributionsPaidInBG', parseFloat(e.target.value) || 0)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label>{t('wizard.social_insurance.contributionsPaidInUkraine')}</Label>
                                    <Input
                                        type="number"
                                        value={insurance.contributionsPaidInUkraine || ''}
                                        onChange={(e) => updateInsurance('contributionsPaidInUkraine', parseFloat(e.target.value) || 0)}
                                        placeholder="0"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="border-t pt-4" />

                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <p className="text-sm text-blue-800">{t('wizard.social_insurance.note')}</p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // --- FINANCIAL ASSISTANCE ---
    if (stepId === 'financial_assistance') {
        const assistance = profile.financialAssistance || {
            receivedGovernmentAid: false,
            receivedTransfers: false,
            receivedHumanitarianAid: false
        };

        const updateAssistance = (field: keyof typeof assistance, value: any) => {
            setProfile(prev => ({
                ...prev,
                financialAssistance: {
                    ...prev.financialAssistance,
                    ...assistance,
                    [field]: value
                } as any
            }));
        };

        const addAid = () => {
            const newAid = { type: '', amount: 0, currency: displayCurrency || 'EUR' };
            setProfile(prev => ({
                ...prev,
                financialAssistance: {
                    ...prev.financialAssistance,
                    ...assistance,
                    governmentAidDetails: [...(prev.financialAssistance?.governmentAidDetails || []), newAid]
                } as any
            }));
        };

        const removeAid = (index: number) => {
            setProfile(prev => ({
                ...prev,
                financialAssistance: {
                    ...prev.financialAssistance,
                    ...assistance,
                    governmentAidDetails: prev.financialAssistance?.governmentAidDetails?.filter((_, i) => i !== index) || []
                } as any
            }));
        };

        const updateAid = (index: number, field: string, value: any) => {
            setProfile(prev => {
                const details = [...(prev.financialAssistance?.governmentAidDetails || [])];
                details[index] = { ...details[index], [field]: value };
                return {
                    ...prev,
                    financialAssistance: {
                        ...prev.financialAssistance,
                        ...assistance,
                        governmentAidDetails: details
                    } as any
                };
            });
        };

        const addTransfer = () => {
            const newTransfer = { from: 'RELATIVES' as const, amount: 0, currency: displayCurrency || 'EUR' };
            setProfile(prev => ({
                ...prev,
                financialAssistance: {
                    ...prev.financialAssistance,
                    ...assistance,
                    transferDetails: [...(prev.financialAssistance?.transferDetails || []), newTransfer]
                } as any
            }));
        };

        const removeTransfer = (index: number) => {
            setProfile(prev => ({
                ...prev,
                financialAssistance: {
                    ...prev.financialAssistance,
                    ...assistance,
                    transferDetails: prev.financialAssistance?.transferDetails?.filter((_, i) => i !== index) || []
                } as any
            }));
        };

        const updateTransfer = (index: number, field: string, value: any) => {
            setProfile(prev => {
                const details = [...(prev.financialAssistance?.transferDetails || [])];
                details[index] = { ...details[index], [field]: value };
                return {
                    ...prev,
                    financialAssistance: {
                        ...prev.financialAssistance,
                        ...assistance,
                        transferDetails: details
                    } as any
                };
            });
        };

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.financial_assistance.title')}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.financial_assistance.subtitle')}</p>
                        </div>
                        {setDisplayCurrency && (
                            <div className="flex items-center gap-2">
                                <Globe className="w-4 h-4 text-slate-500" />
                                <CurrencySelector 
                                    value={displayCurrency}
                                    onChange={setDisplayCurrency}
                                    availableCurrencies={['EUR', 'BGN', 'UAH']}
                                />
                            </div>
                        )}
                    </div>
                </div>

                <Card>
                    <CardContent className="p-6 space-y-6">
                        {/* Government Aid */}
                        <div className="space-y-4">
                            <Label className="text-base font-semibold">{t('wizard.financial_assistance.receivedGovernmentAid')}</Label>
                            <RadioGroup
                                value={assistance.receivedGovernmentAid ? 'YES' : 'NO'}
                                onValueChange={(val) => updateAssistance('receivedGovernmentAid', val === 'YES')}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="aid-yes" />
                                    <Label htmlFor="aid-yes" className="cursor-pointer">{t('common.yes')}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="aid-no" />
                                    <Label htmlFor="aid-no" className="cursor-pointer">{t('common.no')}</Label>
                                </div>
                            </RadioGroup>
                            {assistance.receivedGovernmentAid && (
                                <div className="space-y-4 pl-4 border-l-2 border-slate-200 animate-in fade-in">
                                    <Label className="text-sm font-semibold">{t('wizard.financial_assistance.governmentAidDetails')}</Label>
                                    {(assistance.governmentAidDetails || []).map((aid, idx) => (
                                        <Card key={idx} className="p-4">
                                            <div className="space-y-4">
                                                <div className="space-y-2">
                                                    <Label>{t('wizard.financial_assistance.aidType')}</Label>
                                                    <Input
                                                        value={aid.type}
                                                        onChange={(e) => updateAid(idx, 'type', e.target.value)}
                                                        placeholder=""
                                                    />
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <Label>{t('wizard.financial_assistance.aidAmount')}</Label>
                                                        <Input
                                                            type="number"
                                                            value={aid.amount || ''}
                                                            onChange={(e) => updateAid(idx, 'amount', parseFloat(e.target.value) || 0)}
                                                            placeholder="0"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label>Валюта</Label>
                                                        <Select
                                                            value={aid.currency}
                                                            onValueChange={(val) => updateAid(idx, 'currency', val)}
                                                        >
                                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                                            <SelectContent>
                                                                {CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                </div>
                                                <Button variant="ghost" size="sm" onClick={() => removeAid(idx)} className="text-red-600">
                                                    <Trash2 className="w-4 h-4 mr-2" /> {t('wizard.remove')}
                                                </Button>
                                            </div>
                                        </Card>
                                    ))}
                                    <Button variant="outline" onClick={addAid}>
                                        <Plus className="w-4 h-4 mr-2" /> {t('wizard.financial_assistance.addAid')}
                                    </Button>
                                </div>
                            )}
                        </div>

                        <div className="border-t pt-4" />

                        {/* Transfers */}
                        <div className="space-y-4">
                            <Label className="text-base font-semibold">{t('wizard.financial_assistance.receivedTransfers')}</Label>
                            <RadioGroup
                                value={assistance.receivedTransfers ? 'YES' : 'NO'}
                                onValueChange={(val) => updateAssistance('receivedTransfers', val === 'YES')}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="trans-yes" />
                                    <Label htmlFor="trans-yes" className="cursor-pointer">{t('common.yes')}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="trans-no" />
                                    <Label htmlFor="trans-no" className="cursor-pointer">{t('common.no')}</Label>
                                </div>
                            </RadioGroup>
                            {assistance.receivedTransfers && (
                                <div className="space-y-4 pl-4 border-l-2 border-slate-200 animate-in fade-in">
                                    <Label className="text-sm font-semibold">{t('wizard.financial_assistance.transferDetails')}</Label>
                                    {(assistance.transferDetails || []).map((transfer, idx) => (
                                        <Card key={idx} className="p-4">
                                            <div className="space-y-4">
                                                <div className="space-y-2">
                                                    <Label>{t('wizard.financial_assistance.transferFrom')}</Label>
                                                    <Select
                                                        value={transfer.from}
                                                        onValueChange={(val: any) => updateTransfer(idx, 'from', val)}
                                                    >
                                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                                        <SelectContent>
                                                            {(['RELATIVES', 'FRIENDS', 'OTHER'] as const).map(type => (
                                                                <SelectItem key={type} value={type}>
                                                                    {t(`wizard.financial_assistance.transferFromTypes.${type}`)}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <Label>{t('wizard.financial_assistance.transferAmount')}</Label>
                                                        <Input
                                                            type="number"
                                                            value={transfer.amount || ''}
                                                            onChange={(e) => updateTransfer(idx, 'amount', parseFloat(e.target.value) || 0)}
                                                            placeholder="0"
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label>{t('wizard.currency') || 'Currency'}</Label>
                                                        <Select
                                                            value={transfer.currency}
                                                            onValueChange={(val) => updateTransfer(idx, 'currency', val)}
                                                        >
                                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                                            <SelectContent>
                                                                {CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                </div>
                                                <Button variant="ghost" size="sm" onClick={() => removeTransfer(idx)} className="text-red-600">
                                                    <Trash2 className="w-4 h-4 mr-2" /> {t('wizard.remove')}
                                                </Button>
                                            </div>
                                        </Card>
                                    ))}
                                    <Button variant="outline" onClick={addTransfer}>
                                        <Plus className="w-4 h-4 mr-2" /> {t('wizard.financial_assistance.addTransfer')}
                                    </Button>
                                </div>
                            )}
                        </div>

                        <div className="border-t pt-4" />

                        {/* Humanitarian Aid */}
                        <div className="space-y-4">
                            <Label className="text-base font-semibold">{t('wizard.financial_assistance.receivedHumanitarianAid')}</Label>
                            <RadioGroup
                                value={assistance.receivedHumanitarianAid ? 'YES' : 'NO'}
                                onValueChange={(val) => updateAssistance('receivedHumanitarianAid', val === 'YES')}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="hum-yes" />
                                    <Label htmlFor="hum-yes" className="cursor-pointer">{t('common.yes')}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="hum-no" />
                                    <Label htmlFor="hum-no" className="cursor-pointer">{t('common.no')}</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        <div className="border-t pt-4" />

                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <p className="text-sm text-blue-800">{t('wizard.financial_assistance.note')}</p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return <div>Income Step Logic Error: {stepId}</div>;
};
