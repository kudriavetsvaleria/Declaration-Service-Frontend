import React from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { StepProps } from '@/lib/wizard/types';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { Info, Globe } from 'lucide-react';
import { CurrencySelector } from '@/components/ui/currency-selector';

export const StepDeductions: React.FC<StepProps> = ({ profile, setProfile, stepId, displayCurrency = 'EUR', setDisplayCurrency }) => {
    const { t } = useLanguage();

    // --- HEALTH INSURANCE ---
    if (stepId === 'deductions_health_insurance') {
        return (
            <div className="space-y-6 animate-in fade-in duration-500 max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.socialHealthTitle') || 'Health Insurance Status'}</h3>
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
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">{t('wizard.deductions.selfInsuredTitle')}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            {t('wizard.deductions.selfInsuredDesc')}
                        </p>
                        <RadioGroup
                            value={profile.isSelfInsured}
                            onValueChange={(val: 'YES' | 'NO' | 'UNKNOWN') => setProfile(prev => ({ ...prev, isSelfInsured: val }))}
                            className="flex flex-col space-y-2 md:flex-row md:space-y-0 md:space-x-6"
                        >
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="YES" id="si-yes" />
                                <Label htmlFor="si-yes">{t('wizard.deductions.yes')}</Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="NO" id="si-no" />
                                <Label htmlFor="si-no">{t('wizard.deductions.noEmployer')}</Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="UNKNOWN" id="si-unk" />
                                <Label htmlFor="si-unk">{t('wizard.deductions.unsure')}</Label>
                            </div>
                        </RadioGroup>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // --- LOANS ---
    if (stepId === 'deductions_loans') {
        const updateLoans = (field: 'givenTotal' | 'receivedTotal' | 'outstandingTotal', value: number) => {
            setProfile(prev => ({
                ...prev,
                triggers: {
                    ...prev.triggers,
                    loans: {
                        ...prev.triggers.loans,
                        [field]: value
                    }
                }
            }));
        };

        return (
            <div className="space-y-6 animate-in fade-in duration-500 max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.loansTitle') || 'Loans & Financials'}</h3>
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
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">{t('wizard.deductions.loansDeclarable')}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="space-y-2">
                                <Label>{t('wizard.deductions.loansGiven')}</Label>
                                <Input
                                    type="number"
                                    min="0"
                                    value={profile.triggers.loans.givenTotal}
                                    onChange={(e) => updateLoans('givenTotal', parseFloat(e.target.value) || 0)}
                                />
                                <p className="text-xs text-muted-foreground">{t('wizard.deductions.loansGivenDesc')}</p>
                            </div>
                            <div className="space-y-2">
                                <Label>{t('wizard.deductions.loansReceived')}</Label>
                                <Input
                                    type="number"
                                    min="0"
                                    value={profile.triggers.loans.receivedTotal}
                                    onChange={(e) => updateLoans('receivedTotal', parseFloat(e.target.value) || 0)}
                                />
                                <p className="text-xs text-muted-foreground">{t('wizard.deductions.loansReceivedDesc')}</p>
                            </div>
                            <div className="space-y-2">
                                <Label>{t('wizard.deductions.outstanding')}</Label>
                                <Input
                                    type="number"
                                    min="0"
                                    value={profile.triggers.loans.outstandingTotal}
                                    onChange={(e) => updateLoans('outstandingTotal', parseFloat(e.target.value) || 0)}
                                />
                                <p className="text-xs text-muted-foreground">{t('wizard.deductions.outstandingDesc')}</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // --- FOREIGN ASSETS ---
    if (stepId === 'deductions_foreign_assets') {
        return (
            <div className="space-y-6 animate-in fade-in duration-500 max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.assetsTitle') || 'Foreign Assets'}</h3>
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="flex flex-row items-center justify-between p-6">
                        <div className="space-y-0.5">
                            <Label className="text-base">{t('wizard.deductions.shares')}</Label>
                            <p className="text-xs text-muted-foreground">{t('wizard.deductions.sharesDesc')}</p>
                        </div>
                        <Switch
                            checked={profile.triggers.foreignShares}
                            onCheckedChange={(checked) => setProfile(prev => ({ ...prev, triggers: { ...prev.triggers, foreignShares: checked } }))}
                        />
                    </Card>
                    <Card className="flex flex-row items-center justify-between p-6">
                        <div className="space-y-0.5">
                            <Label className="text-base">{t('wizard.deductions.property')}</Label>
                            <p className="text-xs text-muted-foreground">{t('wizard.deductions.propertyDesc')}</p>
                        </div>
                        <Switch
                            checked={profile.triggers.foreignProperty}
                            onCheckedChange={(checked) => setProfile(prev => ({ ...prev, triggers: { ...prev.triggers, foreignProperty: checked } }))}
                        />
                    </Card>
                </div>
            </div>
        );
    }

    // Early filing discount step
    if (stepId === 'deductions_early_filing') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.earlyFilingTitle') || 'Early Filing Discount'}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.deductions.earlyFilingSubtitle') || 'If you file your tax declaration online before March 31 and have no outstanding tax obligations, you can receive a 5% discount (maximum 500 BGN).'}</p>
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
                        <div className="space-y-2">
                            <Label className="text-base font-semibold flex items-center gap-2">
                                {t('wizard.deductions.willFileEarly') || 'Will you file before March 31?'}
                                <Info className="w-4 h-4 text-slate-400" />
                            </Label>
                            <RadioGroup
                                value={profile.deductions.earlyFilingDiscount ? 'YES' : 'NO'}
                                onValueChange={(val) => setProfile(prev => ({
                                    ...prev,
                                    deductions: {
                                        ...prev.deductions,
                                        earlyFilingDiscount: val === 'YES'
                                    }
                                }))}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="early-yes" />
                                    <Label htmlFor="early-yes" className="cursor-pointer">{t('wizard.deductions.earlyFilingYes') || 'Yes, I will file before March 31'}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="early-no" />
                                    <Label htmlFor="early-no" className="cursor-pointer">{t('common.no') || 'No'}</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        {profile.deductions.earlyFilingDiscount && (
                            <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-md">
                                <p className="text-sm text-green-800 font-medium">
                                    {t('wizard.deductions.earlyFilingDiscount') || '✓ You will receive a 5% discount on your tax (maximum 500 BGN) if you file online before March 31 and have no outstanding obligations.'}
                                </p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        );
    }

    return <div>Deductions Step Logic Error</div>;
};
