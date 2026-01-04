import React, { useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { StepProps } from '@/lib/wizard/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Plus, Trash2, Info, Globe } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CurrencySelector } from '@/components/ui/currency-selector';
import { Currency, Money } from '@/lib/tax/money';

export const StepDeductionsExtended: React.FC<StepProps> = ({ profile, setProfile, stepId, displayCurrency = 'EUR', setDisplayCurrency }) => {
    const { t } = useLanguage();
    
    // Helper function to format amounts in display currency
    const formatAmount = (bgnAmount: number): { amount: number; currency: Currency } => {
        if (displayCurrency === 'BGN') {
            return { amount: bgnAmount, currency: 'BGN' };
        }
        const money = Money.bgn(bgnAmount);
        const converted = money.toCurrency(displayCurrency);
        return { amount: converted.rounded(2), currency: displayCurrency };
    };

    // --- CHILDREN DEDUCTIONS ---
    if (stepId === 'deductions_children') {
        const addChild = () => {
            const newId = typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `child_${Date.now()}`;
            setProfile(prev => ({
                ...prev,
                deductions: {
                    ...prev.deductions,
                    children: [...prev.deductions.children, { id: newId, birthDate: '' }]
                }
            }));
        };

        const removeChild = (index: number) => {
            setProfile(prev => ({
                ...prev,
                deductions: {
                    ...prev.deductions,
                    children: prev.deductions.children.filter((_, i) => i !== index)
                }
            }));
        };

        const updateChild = (index: number, field: 'birthDate' | 'isDisabled' | 'isWorking' | 'isStudying', value: string | boolean) => {
            setProfile(prev => {
                const newChildren = [...prev.deductions.children];
                newChildren[index] = { ...newChildren[index], [field]: value };
                return {
                    ...prev,
                    deductions: { ...prev.deductions, children: newChildren }
                };
            });
        };

        // Calculate child's age based on birth date and tax year
        const getChildAge = (birthDate: string): number | null => {
            if (!birthDate) return null;
            const birth = new Date(birthDate);
            const taxYearEnd = new Date(`${profile.taxYear}-12-31`);
            const age = taxYearEnd.getFullYear() - birth.getFullYear();
            const monthDiff = taxYearEnd.getMonth() - birth.getMonth();
            if (monthDiff < 0 || (monthDiff === 0 && taxYearEnd.getDate() < birth.getDate())) {
                return age - 1;
            }
            return age;
        };

        // Check if child is eligible for deduction
        // IMPORTANT: Child relief is ONLY for minors (<18)
        // Adult children are NOT eligible, even if studying/not working
        const isChildEligible = (child: typeof profile.deductions.children[0]): boolean => {
            const age = getChildAge(child.birthDate);
            if (age === null) return false;
            
            // ONLY children under 18 are eligible for child relief
            return age < 18;
        };

        const getChildDeduction = () => {
            // Count only MINOR children (<18)
            const eligibleChildren = profile.deductions.children.filter(child => {
                const age = getChildAge(child.birthDate);
                return age !== null && age < 18; // Only minors eligible
            });
            
            const count = eligibleChildren.length;
            if (count === 0) return { base: 0, taxSaved: 0 };
            // Base deduction amounts (BGN)
            const baseDeduction = count === 1 ? 6000 : (count === 2 ? 12000 : 18000);
            // Tax saved = 10% of base deduction (max ~600 BGN for 1 child)
            const taxSaved = Math.min(baseDeduction * 0.10, 600 * count);
            
            return { base: baseDeduction, taxSaved };
        };

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.childrenTitle') || 'Children Deductions'}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.deductions.childrenSubtitle') || 'Tax relief for children: only for children under 18 years old. Base deduction: 6000 BGN for 1 child (reduces taxable base). Tax saved: up to 600 BGN (10% of deduction).'}</p>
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

                <div className="space-y-4">
                    {profile.deductions.children.map((child, index) => {
                        const age = getChildAge(child.birthDate);
                        const isEligible = isChildEligible(child);
                        
                        return (
                            <Card key={child.id} className={`p-4 border-l-4 ${isEligible ? 'border-l-primary' : 'border-l-red-500'}`}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label className="text-sm font-semibold">{t('wizard.deductions.child') || 'Child'} {index + 1} - {t('wizard.deductions.birthDate') || 'Birth Date'}</Label>
                                        <Input
                                            type="date"
                                            value={child.birthDate}
                                            onChange={(e) => updateChild(index, 'birthDate', e.target.value)}
                                            max={`${profile.taxYear}-12-31`}
                                        />
                                        {age !== null && (
                                            <p className="text-xs text-slate-500">
                                                {t('wizard.deductions.age') || 'Age'}: {age} {t('wizard.deductions.years') || 'years'} ({age < 18 ? t('wizard.deductions.minor') || 'Minor' : t('wizard.deductions.adult') || 'Adult'})
                                            </p>
                                        )}
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-sm font-semibold flex items-center gap-2">
                                            {t('wizard.deductions.hasDisability') || 'Has Disability (50%+)'}
                                            <Info className="w-4 h-4 text-slate-400" />
                                        </Label>
                                        <div className="flex items-center space-x-2">
                                            <Switch
                                                checked={child.isDisabled || false}
                                                onCheckedChange={(checked) => updateChild(index, 'isDisabled', checked)}
                                            />
                                            <span className="text-sm text-slate-600">
                                                {child.isDisabled ? (t('common.yes') || 'Yes') : (t('common.no') || 'No')}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                
                                {/* Show additional fields for adults (18+) */}
                                {age !== null && age >= 18 && (
                                    <div className="mt-4 pt-4 border-t space-y-4 animate-in fade-in">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label className="text-sm font-semibold flex items-center gap-2">
                                                    {t('wizard.deductions.isWorking') || 'Is the child working?'}
                                                    <Info className="w-4 h-4 text-slate-400" />
                                                </Label>
                                                <div className="flex items-center space-x-2">
                                                    <Switch
                                                        checked={child.isWorking || false}
                                                        onCheckedChange={(checked) => updateChild(index, 'isWorking', checked)}
                                                    />
                                                    <span className="text-sm text-slate-600">
                                                        {child.isWorking ? (t('common.yes') || 'Yes') : (t('common.no') || 'No')}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-sm font-semibold flex items-center gap-2">
                                                    {t('wizard.deductions.isStudying') || 'Is the child studying?'}
                                                    <Info className="w-4 h-4 text-slate-400" />
                                                </Label>
                                                <div className="flex items-center space-x-2">
                                                    <Switch
                                                        checked={child.isStudying || false}
                                                        onCheckedChange={(checked) => updateChild(index, 'isStudying', checked)}
                                                    />
                                                    <span className="text-sm text-slate-600">
                                                        {child.isStudying ? (t('common.yes') || 'Yes') : (t('common.no') || 'No')}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        {!isEligible && (
                                            <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                                                <p className="text-sm text-red-800 font-medium">
                                                    {t('wizard.deductions.notEligible') || '⚠ This child is not eligible for child relief: only children under 18 are eligible. Adult children do not qualify for this deduction.'}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}
                                
                                {isEligible && age !== null && (
                                    <div className="mt-4 pt-4 border-t">
                                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                            ✓ {t('wizard.deductions.eligible') || 'Eligible for deduction'}
                                        </Badge>
                                    </div>
                                )}
                                
                                <div className="mt-4 flex justify-end">
                                    <Button variant="ghost" size="sm" onClick={() => removeChild(index)} className="text-red-600">
                                        <Trash2 className="w-4 h-4 mr-2" /> {t('wizard.remove') || 'Remove'}
                                    </Button>
                                </div>
                            </Card>
                        );
                    })}
                </div>

                <div className="pt-4 border-t">
                    <Button variant="outline" onClick={addChild}>
                        <Plus className="w-4 h-4 mr-2" /> {t('wizard.deductions.addChild') || 'Add Child'}
                    </Button>
                </div>

                {profile.deductions.children.length > 0 && (() => {
                    const deduction = getChildDeduction();
                    return (
                        <Card className="bg-green-50 border-green-200">
                            <CardContent className="p-4 space-y-2">
                                <div className="flex justify-between items-center">
                                    <span className="font-semibold text-green-800">{t('wizard.deductions.totalChildrenDeduction') || 'Base Deduction (reduces taxable income)'}:</span>
                                    <span className="text-lg font-bold text-green-900">
                                        {(() => {
                                            const { amount, currency } = formatAmount(deduction.base);
                                            return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                        })()}
                                    </span>
                                </div>
                                {deduction.taxSaved > 0 && (
                                    <div className="flex justify-between items-center pt-2 border-t border-green-300">
                                        <span className="text-sm text-green-700">{t('wizard.deductions.childrenTaxSaved') || 'Tax Saved (10%)'}:</span>
                                        <span className="text-base font-semibold text-green-900">
                                            {(() => {
                                                const { amount, currency } = formatAmount(deduction.taxSaved);
                                                return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                            })()}
                                        </span>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    );
                })()}
            </div>
        );
    }

    // --- DISABILITY DEDUCTION ---
    if (stepId === 'deductions_disability') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.disabilityTitle') || 'Disability Deduction'}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.deductions.disabilitySubtitle') || 'If you or your dependents have a disability of 50% or more, you may be eligible for additional deductions.'}</p>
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
                                {t('wizard.deductions.disabilityQuestion') || 'Do you or your dependents have a disability of 50% or more?'}
                                <Info className="w-4 h-4 text-slate-400" />
                            </Label>
                            <RadioGroup
                                value={profile.deductions.hasDisability ? 'YES' : 'NO'}
                                onValueChange={(val) => setProfile(prev => ({
                                    ...prev,
                                    deductions: {
                                        ...prev.deductions,
                                        hasDisability: val === 'YES'
                                    }
                                }))}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="dis-yes" />
                                    <Label htmlFor="dis-yes" className="cursor-pointer">{t('common.yes') || 'Yes'}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="dis-no" />
                                    <Label htmlFor="dis-no" className="cursor-pointer">{t('common.no') || 'No'}</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        {profile.deductions.hasDisability && (
                            <div className="space-y-2 pt-4 border-t animate-in fade-in">
                                <Label className="text-sm font-semibold">{t('wizard.deductions.disabilityPercentage') || 'Disability Percentage'}</Label>
                                <Input
                                    type="number"
                                    min="50"
                                    max="100"
                                    value={profile.deductions.disabilityPercentage || ''}
                                    onChange={(e) => setProfile(prev => ({
                                        ...prev,
                                        deductions: {
                                            ...prev.deductions,
                                            disabilityPercentage: parseInt(e.target.value) || undefined
                                        }
                                    }))}
                                    placeholder="50-100"
                                />
                                <p className="text-xs text-slate-500">{t('wizard.deductions.disabilityPercentageHint') || 'Enter the disability percentage (must be 50% or higher)'}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        );
    }

    // --- MORTGAGE INTEREST DEDUCTION ---
    if (stepId === 'deductions_mortgage') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.mortgageTitle') || 'Mortgage Interest Deduction'}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.deductions.mortgageSubtitle') || 'Young families (under 35) can deduct mortgage interest paid for their primary residence.'}</p>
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
                            <Label className="text-base font-semibold">{t('wizard.deductions.hasMortgage') || 'Do you have a mortgage?'}</Label>
                            <RadioGroup
                                value={profile.deductions.mortgageInterest.hasMortgage ? 'YES' : 'NO'}
                                onValueChange={(val) => setProfile(prev => ({
                                    ...prev,
                                    deductions: {
                                        ...prev.deductions,
                                        mortgageInterest: {
                                            ...prev.deductions.mortgageInterest,
                                            hasMortgage: val === 'YES'
                                        }
                                    }
                                }))}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="mort-yes" />
                                    <Label htmlFor="mort-yes" className="cursor-pointer">{t('common.yes') || 'Yes'}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="mort-no" />
                                    <Label htmlFor="mort-no" className="cursor-pointer">{t('common.no') || 'No'}</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        {profile.deductions.mortgageInterest.hasMortgage && (
                            <div className="space-y-4 pt-4 border-t animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold flex items-center gap-2">
                                        {t('wizard.deductions.isYoungFamily') || 'Are you under 35 years old?'}
                                        <Info className="w-4 h-4 text-slate-400" />
                                    </Label>
                                    <RadioGroup
                                        value={profile.deductions.mortgageInterest.isYoungFamily ? 'YES' : 'NO'}
                                        onValueChange={(val) => setProfile(prev => ({
                                            ...prev,
                                            deductions: {
                                                ...prev.deductions,
                                                mortgageInterest: {
                                                    ...prev.deductions.mortgageInterest,
                                                    isYoungFamily: val === 'YES'
                                                }
                                            }
                                        }))}
                                        className="flex gap-6"
                                    >
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="YES" id="young-yes" />
                                            <Label htmlFor="young-yes" className="cursor-pointer">{t('common.yes') || 'Yes'}</Label>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="NO" id="young-no" />
                                            <Label htmlFor="young-no" className="cursor-pointer">{t('common.no') || 'No'}</Label>
                                        </div>
                                    </RadioGroup>
                                </div>

                                {profile.deductions.mortgageInterest.isYoungFamily && (
                                    <>
                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold">{t('wizard.deductions.mortgageInterest') || 'Annual Mortgage Interest Paid (BGN)'}</Label>
                                            <Input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={profile.deductions.mortgageInterest.interestPaid || ''}
                                                onChange={(e) => setProfile(prev => ({
                                                    ...prev,
                                                    deductions: {
                                                        ...prev.deductions,
                                                        mortgageInterest: {
                                                            ...prev.deductions.mortgageInterest,
                                                            interestPaid: parseFloat(e.target.value) || 0
                                                        }
                                                    }
                                                }))}
                                                placeholder="0.00"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold">{t('wizard.deductions.propertyType') || 'Property Type'}</Label>
                                            <RadioGroup
                                                value={profile.deductions.mortgageInterest.propertyType || 'PRIMARY'}
                                                onValueChange={(val) => setProfile(prev => ({
                                                    ...prev,
                                                    deductions: {
                                                        ...prev.deductions,
                                                        mortgageInterest: {
                                                            ...prev.deductions.mortgageInterest,
                                                            propertyType: val as 'PRIMARY' | 'SECONDARY'
                                                        }
                                                    }
                                                }))}
                                                className="flex gap-6"
                                            >
                                                <div className="flex items-center space-x-2">
                                                    <RadioGroupItem value="PRIMARY" id="prop-primary" />
                                                    <Label htmlFor="prop-primary" className="cursor-pointer">{t('wizard.deductions.primaryResidence') || 'Primary Residence'}</Label>
                                                </div>
                                                <div className="flex items-center space-x-2">
                                                    <RadioGroupItem value="SECONDARY" id="prop-secondary" />
                                                    <Label htmlFor="prop-secondary" className="cursor-pointer">{t('wizard.deductions.secondaryResidence') || 'Secondary Residence'}</Label>
                                                </div>
                                            </RadioGroup>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        );
    }

    // --- EDUCATION EXPENSES ---
    if (stepId === 'deductions_education') {
        const addEducationExpense = () => {
            const newId = typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `edu_${Date.now()}`;
            setProfile(prev => ({
                ...prev,
                deductions: {
                    ...prev.deductions,
                    education: {
                        ...prev.deductions.education,
                        hasEducationExpenses: true,
                        expenses: [...prev.deductions.education.expenses, {
                            id: newId,
                            type: 'SELF',
                            amount: 0
                        }]
                    }
                }
            }));
        };

        const removeEducationExpense = (index: number) => {
            setProfile(prev => {
                const newExpenses = prev.deductions.education.expenses.filter((_, i) => i !== index);
                return {
                    ...prev,
                    deductions: {
                        ...prev.deductions,
                        education: {
                            ...prev.deductions.education,
                            hasEducationExpenses: newExpenses.length > 0,
                            expenses: newExpenses
                        }
                    }
                };
            });
        };

        const updateEducationExpense = (index: number, field: 'type' | 'amount' | 'description', value: any) => {
            setProfile(prev => {
                const newExpenses = [...prev.deductions.education.expenses];
                newExpenses[index] = { ...newExpenses[index], [field]: value };
                return {
                    ...prev,
                    deductions: {
                        ...prev.deductions,
                        education: { ...prev.deductions.education, expenses: newExpenses }
                    }
                };
            });
        };

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.educationTitle') || 'Education Expenses'}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.deductions.educationSubtitle') || 'You can deduct education expenses for yourself, your spouse, or your children.'}</p>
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

                <div className="space-y-4">
                    {profile.deductions.education.expenses.map((expense, index) => (
                        <Card key={expense.id} className="p-4 border-l-4 border-l-primary">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.forWhom') || 'For Whom?'}</Label>
                                    <select
                                        className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        value={expense.type}
                                        onChange={(e) => updateEducationExpense(index, 'type', e.target.value)}
                                    >
                                        <option value="SELF">{t('wizard.deductions.self') || 'Self'}</option>
                                        <option value="CHILD">{t('wizard.deductions.child') || 'Child'}</option>
                                        <option value="SPOUSE">{t('wizard.deductions.spouse') || 'Spouse'}</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.educationAmount') || 'Amount (BGN)'}</Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={expense.amount || ''}
                                        onChange={(e) => updateEducationExpense(index, 'amount', parseFloat(e.target.value) || 0)}
                                        placeholder="0.00"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.educationDescription') || 'Description (optional)'}</Label>
                                    <Input
                                        value={expense.description || ''}
                                        onChange={(e) => updateEducationExpense(index, 'description', e.target.value)}
                                        placeholder={t('wizard.deductions.educationDescriptionPlaceholder') || 'e.g., University tuition'}
                                    />
                                </div>
                            </div>
                            <div className="mt-4 flex justify-end">
                                <Button variant="ghost" size="sm" onClick={() => removeEducationExpense(index)} className="text-red-600">
                                    <Trash2 className="w-4 h-4 mr-2" /> {t('wizard.remove') || 'Remove'}
                                </Button>
                            </div>
                        </Card>
                    ))}
                </div>

                <div className="pt-4 border-t">
                    <Button variant="outline" onClick={addEducationExpense}>
                        <Plus className="w-4 h-4 mr-2" /> {t('wizard.deductions.addEducationExpense') || 'Add Education Expense'}
                    </Button>
                </div>

                {profile.deductions.education.expenses.length > 0 && (
                    <Card className="bg-blue-50 border-blue-200">
                        <CardContent className="p-4">
                            <div className="flex justify-between items-center">
                                <span className="font-semibold text-blue-800">{t('wizard.deductions.totalEducationExpenses') || 'Total Education Expenses'}:</span>
                                <span className="text-xl font-bold text-blue-900">
                                    {(() => {
                                        const total = profile.deductions.education.expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
                                        const { amount, currency } = formatAmount(total);
                                        return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                    })()}
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        );
    }

    // --- VOLUNTARY CONTRIBUTIONS ---
    if (stepId === 'deductions_voluntary') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.voluntaryTitle') || 'Voluntary Contributions'}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.deductions.voluntarySubtitle') || 'You can deduct voluntary pension and health insurance contributions.'}</p>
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
                            <Label className="text-sm font-semibold">{t('wizard.deductions.voluntaryPension') || 'Voluntary Pension Contributions (BGN)'}</Label>
                            <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={profile.deductions.voluntaryContributions.pension || ''}
                                onChange={(e) => setProfile(prev => ({
                                    ...prev,
                                    deductions: {
                                        ...prev.deductions,
                                        voluntaryContributions: {
                                            ...prev.deductions.voluntaryContributions,
                                            pension: parseFloat(e.target.value) || 0
                                        }
                                    }
                                }))}
                                placeholder="0.00"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-sm font-semibold">{t('wizard.deductions.voluntaryHealth') || 'Voluntary Health Insurance (BGN)'}</Label>
                            <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={profile.deductions.voluntaryContributions.health || ''}
                                onChange={(e) => setProfile(prev => ({
                                    ...prev,
                                    deductions: {
                                        ...prev.deductions,
                                        voluntaryContributions: {
                                            ...prev.deductions.voluntaryContributions,
                                            health: parseFloat(e.target.value) || 0
                                        }
                                    }
                                }))}
                                placeholder="0.00"
                            />
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // --- CHARITABLE DONATIONS ---
    if (stepId === 'deductions_donations') {
        const addDonation = () => {
            const newId = typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `don_${Date.now()}`;
            setProfile(prev => ({
                ...prev,
                deductions: {
                    ...prev.deductions,
                    donations: [...prev.deductions.donations, {
                        id: newId,
                        organization: '',
                        amount: 0
                    }]
                }
            }));
        };

        const removeDonation = (index: number) => {
            setProfile(prev => ({
                ...prev,
                deductions: {
                    ...prev.deductions,
                    donations: prev.deductions.donations.filter((_, i) => i !== index)
                }
            }));
        };

        const updateDonation = (index: number, field: 'organization' | 'amount' | 'isPublicBenefit', value: any) => {
            setProfile(prev => {
                const newDonations = [...prev.deductions.donations];
                newDonations[index] = { ...newDonations[index], [field]: value };
                return {
                    ...prev,
                    deductions: { ...prev.deductions, donations: newDonations }
                };
            });
        };

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.donationsTitle') || 'Charitable Donations'}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.deductions.donationsSubtitle') || 'You can deduct donations to public benefit and charitable organizations.'}</p>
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

                <div className="space-y-4">
                    {profile.deductions.donations.map((donation, index) => (
                        <Card key={donation.id} className="p-4 border-l-4 border-l-primary">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.organizationName') || 'Organization Name'}</Label>
                                    <Input
                                        value={donation.organization}
                                        onChange={(e) => updateDonation(index, 'organization', e.target.value)}
                                        placeholder={t('wizard.deductions.organizationNamePlaceholder') || 'Organization name'}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.donationAmount') || 'Amount (BGN)'}</Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={donation.amount || ''}
                                        onChange={(e) => updateDonation(index, 'amount', parseFloat(e.target.value) || 0)}
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>
                            <div className="mt-4 space-y-2">
                                <div className="flex items-center space-x-2">
                                    <Switch
                                        checked={donation.isPublicBenefit || false}
                                        onCheckedChange={(checked) => updateDonation(index, 'isPublicBenefit', checked)}
                                    />
                                    <Label className="text-sm">{t('wizard.deductions.publicBenefit') || 'Public Benefit Organization (higher deduction)'}</Label>
                                </div>
                            </div>
                            <div className="mt-4 flex justify-end">
                                <Button variant="ghost" size="sm" onClick={() => removeDonation(index)} className="text-red-600">
                                    <Trash2 className="w-4 h-4 mr-2" /> {t('wizard.remove') || 'Remove'}
                                </Button>
                            </div>
                        </Card>
                    ))}
                </div>

                <div className="pt-4 border-t">
                    <Button variant="outline" onClick={addDonation}>
                        <Plus className="w-4 h-4 mr-2" /> {t('wizard.deductions.addDonation') || 'Add Donation'}
                    </Button>
                </div>
            </div>
        );
    }

    // --- HOME RENOVATION ---
    if (stepId === 'deductions_renovation') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h3 className="text-2xl font-bold text-slate-900">{t('wizard.deductions.renovationTitle') || 'Home Renovation Expenses'}</h3>
                            <p className="text-slate-600 mt-1">{t('wizard.deductions.renovationSubtitle') || 'You can deduct home renovation expenses if work was done by a licensed contractor.'}</p>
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
                            <Label className="text-base font-semibold">{t('wizard.deductions.hasRenovation') || 'Did you renovate your home with a contractor?'}</Label>
                            <RadioGroup
                                value={profile.deductions.homeRenovation.hasRenovation ? 'YES' : 'NO'}
                                onValueChange={(val) => setProfile(prev => ({
                                    ...prev,
                                    deductions: {
                                        ...prev.deductions,
                                        homeRenovation: {
                                            ...prev.deductions.homeRenovation,
                                            hasRenovation: val === 'YES'
                                        }
                                    }
                                }))}
                                className="flex gap-6"
                            >
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="YES" id="renov-yes" />
                                    <Label htmlFor="renov-yes" className="cursor-pointer">{t('common.yes') || 'Yes'}</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="NO" id="renov-no" />
                                    <Label htmlFor="renov-no" className="cursor-pointer">{t('common.no') || 'No'}</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        {profile.deductions.homeRenovation.hasRenovation && (
                            <div className="space-y-4 pt-4 border-t animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.renovationAmount') || 'Renovation Amount (BGN)'}</Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={profile.deductions.homeRenovation.amount || ''}
                                        onChange={(e) => setProfile(prev => ({
                                            ...prev,
                                            deductions: {
                                                ...prev.deductions,
                                                homeRenovation: {
                                                    ...prev.deductions.homeRenovation,
                                                    amount: parseFloat(e.target.value) || 0
                                                }
                                            }
                                        }))}
                                        placeholder="0.00"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.contractorName') || 'Contractor Name (optional)'}</Label>
                                    <Input
                                        value={profile.deductions.homeRenovation.contractorName || ''}
                                        onChange={(e) => setProfile(prev => ({
                                            ...prev,
                                            deductions: {
                                                ...prev.deductions,
                                                homeRenovation: {
                                                    ...prev.deductions.homeRenovation,
                                                    contractorName: e.target.value
                                                }
                                            }
                                        }))}
                                        placeholder={t('wizard.deductions.contractorNamePlaceholder') || 'Contractor company name'}
                                    />
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        );
    }

    // Early filing is handled by StepDeductions, not StepDeductionsExtended
    // If we reach here, it means stepId doesn't match any known step
    console.error('StepDeductionsExtended: Unknown stepId:', stepId);
    return (
        <div className="p-8 text-center text-red-600">
            <p className="font-semibold">Error: Unknown deduction step</p>
            <p className="text-sm text-slate-500 mt-2">Step ID: {stepId}</p>
            <p className="text-xs text-slate-400 mt-4">This step should be handled by a different component.</p>
        </div>
    );
};

