import React from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { StepProps } from '@/lib/wizard/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getCountryTaxSystem, getCountryCurrency } from '@/lib/tax/core/country-registry';

const DEDUCTION_CURRENCIES = ['BGN', 'EUR', 'USD', 'PLN', 'GBP', 'UAH'];
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export const StepDeductionsExtended: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { t } = useLanguage();
    const countryCode = profile.residencePeriods[0]?.country || 'BG';
    const taxSystem = getCountryTaxSystem(countryCode);
    const currency = taxSystem.currency;
    const countryCurrency = getCountryCurrency(countryCode, profile.taxYear);
    const availableCurrencies = Array.from(new Set([countryCurrency, ...DEDUCTION_CURRENCIES]));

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
        const isChildEligible = (child: typeof profile.deductions.children[0]): boolean => {
            const age = getChildAge(child.birthDate);
            if (age === null) return false;
            
            // Under 18 - always eligible
            if (age < 18) return true;
            
            // 18+ - eligible only if not working OR studying OR disabled
            if (age >= 18) {
                return !child.isWorking || !!child.isStudying || !!child.isDisabled;
            }
            
            return false;
        };

        const getChildDeduction = () => {
            // Count only eligible children
            const eligibleChildren = profile.deductions.children.filter(child => {
                const age = getChildAge(child.birthDate);
                if (age === null) return false;
                if (age < 18) return true; // Under 18 always eligible
                if (age >= 18) {
                    // 18+ eligible only if not working OR studying OR disabled
                    return !child.isWorking || child.isStudying || child.isDisabled;
                }
                return false;
            });
            
            const count = eligibleChildren.length;
            if (count === 0) return 0;
            
            // Country-specific deduction amounts
            if (countryCode === 'PL') {
                // Poland: 1,112.04 PLN per child
                const CHILD_DEDUCTION_BASE = 1112.04;
                const disabledCount = eligibleChildren.filter(c => c.isDisabled).length;
                const baseDeduction = count * CHILD_DEDUCTION_BASE;
                const disabledAdditional = disabledCount * CHILD_DEDUCTION_BASE;
                return baseDeduction + disabledAdditional;
            } else {
                // Bulgaria: 300 EUR for 1, 600 EUR for 2, 900 EUR for 3+
                if (count === 1) return 300;
                if (count === 2) return 600;
                // For 3+, calculate: 900 base + 150 per disabled child
                const disabledCount = eligibleChildren.filter(c => c.isDisabled).length;
                return 900 + (disabledCount * 150);
            }
        };

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.childrenTitle') || 'Children Deductions'}</h3>
                    <p className="text-slate-600">
                        {countryCode === 'PL' 
                            ? (t('wizard.deductions.childrenSubtitlePL') || 'Ви можете отримати пільги на утримуваних дітей: 1,112.04 PLN за 1 дитину, 2,224.08 PLN за 2, 3,336.12 PLN за 3 і більше. Тільки для дітей до 18 років АБО дорослих, які навчаються або мають інвалідність.')
                            : (t('wizard.deductions.childrenSubtitleBG') || 'Ви можете отримати пільги на утримуваних дітей: 300 EUR за 1 дитину, 600 EUR за 2, 900 EUR за 3 і більше. Тільки для дітей до 18 років АБО дорослих, які не працюють (якщо не навчаються або не мають інвалідності).')
                        }
                    </p>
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
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <button type="button" className="text-slate-400 hover:text-slate-600">
                                                        <Info className="w-4 h-4" />
                                                    </button>
                                                </TooltipTrigger>
                                                <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                                    {t('wizard.help.childDisability') || 'Mark this if the child has officially confirmed disability. It may affect eligibility and deduction amount by country.'}
                                                </TooltipContent>
                                            </Tooltip>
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
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <button type="button" className="text-slate-400 hover:text-slate-600">
                                                                <Info className="w-4 h-4" />
                                                            </button>
                                                        </TooltipTrigger>
                                                        <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                                            {t('wizard.help.childWorking') || 'For adult children, employment can reduce or remove deduction eligibility depending on country rules.'}
                                                        </TooltipContent>
                                                    </Tooltip>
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
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <button type="button" className="text-slate-400 hover:text-slate-600">
                                                                <Info className="w-4 h-4" />
                                                            </button>
                                                        </TooltipTrigger>
                                                        <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                                            {t('wizard.help.childStudying') || 'For adult children, active studies can preserve deduction eligibility in many countries.'}
                                                        </TooltipContent>
                                                    </Tooltip>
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
                                                    {t('wizard.deductions.notEligible') || '⚠ This child is not eligible for deduction: adults who work are not eligible unless they are studying or disabled.'}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}
                                
                                <div className="mt-3 pt-3 border-t flex items-center justify-between">
                                    {isEligible && age !== null ? (
                                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                            ✓ {t('wizard.deductions.eligible') || 'Може отримати пільгу'}
                                        </Badge>
                                    ) : <span />}
                                    <Button variant="ghost" size="sm" onClick={() => removeChild(index)} className="text-red-500 hover:text-red-600 hover:bg-red-50">
                                        <Trash2 className="w-3.5 h-3.5 mr-1.5" /> {t('wizard.remove') || 'Видалити'}
                                    </Button>
                                </div>
                            </Card>
                        );
                    })}
                </div>

                <div>
                    <Button variant="outline" onClick={addChild}>
                        <Plus className="w-4 h-4 mr-2" /> {t('wizard.deductions.addChild') || 'Додати дитину'}
                    </Button>
                </div>

                {profile.deductions.children.length > 0 && (
                    <Card className="bg-green-50 border-green-200">
                        <CardContent className="p-4">
                            <div className="flex justify-between items-center">
                                <span className="font-semibold text-green-800">{t('wizard.deductions.totalChildrenDeduction') || 'Total Children Deduction'}:</span>
                                <span className="text-xl font-bold text-green-900">
                                    {getChildDeduction().toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        );
    }

    // --- DISABILITY DEDUCTION ---
    if (stepId === 'deductions_disability') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.disabilityTitle') || 'Disability Deduction'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.disabilitySubtitle') || 'If you or your dependents have a disability of 50% or more, you may be eligible for additional deductions.'}</p>
                </div>

                <Card>
                    <CardContent className="p-6 space-y-6">
                        <div className="space-y-3">
                            <Label className="text-base font-semibold flex items-center gap-2">
                                {t('wizard.deductions.disabilityQuestion') || 'Чи маєте ви або ваші утриманці інвалідність 50% або більше?'}
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button type="button" className="text-slate-400 hover:text-slate-600">
                                            <Info className="w-4 h-4" />
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                        {t('wizard.help.disability') || 'Official disability certificate (50%+) required for this deduction.'}
                                    </TooltipContent>
                                </Tooltip>
                            </Label>
                            <div className="flex gap-3">
                                {([
                                    { value: 'YES', label: t('common.yes') || 'Так' },
                                    { value: 'NO', label: t('common.no') || 'Ні' },
                                ] as const).map(option => {
                                    const isSelected = (profile.deductions.hasDisability ? 'YES' : 'NO') === option.value;
                                    return (
                                        <div
                                            key={option.value}
                                            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 cursor-pointer transition-all select-none ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                            onClick={() => setProfile(prev => ({ ...prev, deductions: { ...prev.deductions, hasDisability: option.value === 'YES' } }))}
                                        >
                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                                {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                            </div>
                                            <span className="text-sm font-medium">{option.label}</span>
                                        </div>
                                    );
                                })}
                            </div>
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
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.mortgageTitle') || 'Mortgage Interest Deduction'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.mortgageSubtitle') || 'Young families (under 35) can deduct mortgage interest paid for their primary residence.'}</p>
                </div>

                <Card>
                    <CardContent className="p-6 space-y-6">
                        <div className="space-y-3">
                            <Label className="text-base font-semibold">{t('wizard.deductions.hasMortgage') || 'Чи є у вас іпотека?'}</Label>
                            <div className="flex gap-3">
                                {([
                                    { value: 'YES', label: t('common.yes') || 'Так' },
                                    { value: 'NO', label: t('common.no') || 'Ні' },
                                ] as const).map(option => {
                                    const isSelected = (profile.deductions.mortgageInterest.hasMortgage ? 'YES' : 'NO') === option.value;
                                    return (
                                        <div
                                            key={option.value}
                                            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 cursor-pointer transition-all select-none ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                            onClick={() => setProfile(prev => ({ ...prev, deductions: { ...prev.deductions, mortgageInterest: { ...prev.deductions.mortgageInterest, hasMortgage: option.value === 'YES' } } }))}
                                        >
                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                                {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                            </div>
                                            <span className="text-sm font-medium">{option.label}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {profile.deductions.mortgageInterest.hasMortgage && (
                            <div className="space-y-4 pt-4 border-t animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.isYoungFamily') || 'Вам немає 35 років?'}</Label>
                                    <div className="flex gap-3">
                                        {([
                                            { value: 'YES', label: t('common.yes') || 'Так' },
                                            { value: 'NO', label: t('common.no') || 'Ні' },
                                        ] as const).map(option => {
                                            const isSelected = (profile.deductions.mortgageInterest.isYoungFamily ? 'YES' : 'NO') === option.value;
                                            return (
                                                <div
                                                    key={option.value}
                                                    className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 cursor-pointer transition-all select-none ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                                    onClick={() => setProfile(prev => ({ ...prev, deductions: { ...prev.deductions, mortgageInterest: { ...prev.deductions.mortgageInterest, isYoungFamily: option.value === 'YES' } } }))}
                                                >
                                                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                                        {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                                    </div>
                                                    <span className="text-sm font-medium">{option.label}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {profile.deductions.mortgageInterest.isYoungFamily && (
                                    <>
                                        <div className="space-y-2">
                                            <Label className="text-sm font-semibold">{t('wizard.deductions.mortgageInterest') || 'Річні відсотки по іпотеці'}</Label>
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
                                            <Label className="text-sm font-semibold">{t('wizard.deductions.propertyType') || 'Тип нерухомості'}</Label>
                                            <div className="flex gap-3">
                                                {([
                                                    { value: 'PRIMARY', label: t('wizard.deductions.primaryResidence') || 'Основне місце проживання' },
                                                    { value: 'SECONDARY', label: t('wizard.deductions.secondaryResidence') || 'Друге житло' },
                                                ] as const).map(option => {
                                                    const isSelected = (profile.deductions.mortgageInterest.propertyType || 'PRIMARY') === option.value;
                                                    return (
                                                        <div
                                                            key={option.value}
                                                            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 cursor-pointer transition-all select-none ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                                            onClick={() => setProfile(prev => ({ ...prev, deductions: { ...prev.deductions, mortgageInterest: { ...prev.deductions.mortgageInterest, propertyType: option.value } } }))}
                                                        >
                                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                                                {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                                            </div>
                                                            <span className="text-sm font-medium">{option.label}</span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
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
                            amount: 0,
                            currency: countryCurrency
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

        const updateEducationExpense = (index: number, field: 'type' | 'amount' | 'description' | 'currency', value: any) => {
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
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.educationTitle') || 'Education Expenses'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.educationSubtitle') || 'You can deduct education expenses for yourself, your spouse, or your children.'}</p>
                </div>

                <div className="space-y-4">
                    {profile.deductions.education.expenses.map((expense, index) => (
                        <Card key={expense.id} className="p-4 border-l-4 border-l-primary">
                            <div className="flex items-end gap-4">
                                <div className="flex-1 space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.forWhom') || 'Для кого?'}</Label>
                                    <Select
                                        value={expense.type}
                                        onValueChange={(v) => updateEducationExpense(index, 'type', v)}
                                    >
                                        <SelectTrigger className="w-full">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="SELF">{t('wizard.deductions.self') || 'Self'}</SelectItem>
                                            <SelectItem value="CHILD">{t('wizard.deductions.child') || 'Child'}</SelectItem>
                                            <SelectItem value="SPOUSE">{t('wizard.deductions.spouse') || 'Spouse'}</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex-1 space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.educationAmount') || 'Сума'}</Label>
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
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.currency') || 'Валюта'}</Label>
                                    <Select
                                        value={expense.currency || countryCurrency}
                                        onValueChange={(v) => updateEducationExpense(index, 'currency', v)}
                                    >
                                        <SelectTrigger className="w-[90px]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {availableCurrencies.map(c => (
                                                <SelectItem key={c} value={c}>{c}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Button variant="ghost" size="sm" onClick={() => removeEducationExpense(index)} className="text-red-500 hover:text-red-700">
                                        <Trash2 className="w-4 h-4 mr-1" /> {t('wizard.remove') || 'Видалити'}
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>

                <div>
                    <Button variant="outline" onClick={addEducationExpense}>
                        <Plus className="w-4 h-4 mr-2" /> {t('wizard.deductions.addEducationExpense') || 'Add Education Expense'}
                    </Button>
                </div>

                {profile.deductions.education.expenses.length > 0 && (() => {
                    const totals = profile.deductions.education.expenses.reduce<Record<string, number>>((acc, e) => {
                        const cur = e.currency || countryCurrency;
                        acc[cur] = (acc[cur] || 0) + (e.amount || 0);
                        return acc;
                    }, {});
                    return (
                    <Card className="bg-blue-50 border-blue-200">
                        <CardContent className="p-4">
                            <div className="flex justify-between items-start gap-4">
                                <span className="font-semibold text-blue-800 pt-1">{t('wizard.deductions.totalEducationExpenses') || 'Загальні витрати на освіту'}:</span>
                                <div className="text-right space-y-0.5">
                                    {Object.entries(totals).map(([cur, total]) => (
                                        <div key={cur} className="text-xl font-bold text-blue-900">
                                            {total.toLocaleString('en-US', { minimumFractionDigits: 2 })} {cur}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    );
                })()}
            </div>
        );
    }

    // --- VOLUNTARY CONTRIBUTIONS ---
    if (stepId === 'deductions_voluntary') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.voluntaryTitle') || 'Voluntary Contributions'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.voluntarySubtitle') || 'You can deduct voluntary pension and health insurance contributions.'}</p>
                </div>

                <Card>
                    <CardContent className="p-6 space-y-6">
                        <div className="space-y-2">
                            <Label className="text-sm font-semibold">{t('wizard.deductions.voluntaryPension') || 'Voluntary Pension Contributions'}</Label>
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
                            <Label className="text-sm font-semibold">{t('wizard.deductions.voluntaryHealth') || 'Voluntary Health Insurance'}</Label>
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
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.donationsTitle') || 'Charitable Donations'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.donationsSubtitle') || 'You can deduct donations to public benefit and charitable organizations.'}</p>
                </div>

                <div className="space-y-4">
                    {profile.deductions.donations.map((donation, index) => (
                        <Card key={donation.id} className="p-4 border-l-4 border-l-primary">
                            <div className="flex items-end gap-4">
                                <div className="flex-1 space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.organizationName') || 'Назва організації'}</Label>
                                    <Input
                                        value={donation.organization}
                                        onChange={(e) => updateDonation(index, 'organization', e.target.value)}
                                        placeholder={t('wizard.deductions.organizationNamePlaceholder') || 'Назва організації'}
                                    />
                                </div>
                                <div className="w-36 space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.donationAmount') || 'Сума'}</Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={donation.amount || ''}
                                        onChange={(e) => updateDonation(index, 'amount', parseFloat(e.target.value) || 0)}
                                        placeholder="0.00"
                                    />
                                </div>
                                <div>
                                    <Button variant="ghost" size="sm" onClick={() => removeDonation(index)} className="text-red-500 hover:text-red-700">
                                        <Trash2 className="w-4 h-4 mr-1" /> {t('wizard.remove') || 'Видалити'}
                                    </Button>
                                </div>
                            </div>
                            <div className="mt-3 flex items-center gap-2">
                                <Switch
                                    checked={donation.isPublicBenefit || false}
                                    onCheckedChange={(checked) => updateDonation(index, 'isPublicBenefit', checked)}
                                />
                                <Label className="text-sm">{t('wizard.deductions.publicBenefit') || 'Організація суспільної користі (більша пільга)'}</Label>
                            </div>
                        </Card>
                    ))}
                </div>

                <div>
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
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.renovationTitle') || 'Home Renovation Expenses'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.renovationSubtitle') || 'You can deduct home renovation expenses if work was done by a licensed contractor.'}</p>
                </div>

                <Card>
                    <CardContent className="p-6 space-y-6">
                        <div className="space-y-3">
                            <Label className="text-base font-semibold">{t('wizard.deductions.renovationQuestion') || 'Чи робили ви ремонт із ліцензованим підрядником?'}</Label>
                            <div className="flex gap-3">
                                {([
                                    { value: 'YES', label: t('common.yes') || 'Так' },
                                    { value: 'NO', label: t('common.no') || 'Ні' },
                                ] as const).map(option => {
                                    const isSelected = (profile.deductions.homeRenovation.hasRenovation ? 'YES' : 'NO') === option.value;
                                    return (
                                        <div
                                            key={option.value}
                                            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 cursor-pointer transition-all select-none ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                            onClick={() => setProfile(prev => ({ ...prev, deductions: { ...prev.deductions, homeRenovation: { ...prev.deductions.homeRenovation, hasRenovation: option.value === 'YES' } } }))}
                                        >
                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                                {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                            </div>
                                            <span className="text-sm font-medium">{option.label}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {profile.deductions.homeRenovation.hasRenovation && (
                            <div className="space-y-4 pt-4 border-t animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.renovationAmount') || 'Renovation Amount'}</Label>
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

    // --- SPOUSE DEDUCTION (Poland) ---
    if (stepId === 'deductions_spouse') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.spouseTitle') || 'Пільга на подружжя'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.spouseSubtitle') || 'Ви можете отримати пільгу на подружжя (до 1,200 PLN на рік).'}</p>
                </div>
                <Card className="p-6 space-y-4">
                    <p className="text-sm text-muted-foreground mb-4">{t('wizard.deductions.spouseNote') || 'Ця пільга доступна для податкових класів III та IV (одружені пари).'}</p>
                    
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <Label className="text-base font-semibold">{t('wizard.deductions.spouseQuestion') || 'Чи маєте ви право на пільгу на подружжя?'}</Label>
                            <Switch
                                checked={profile.deductions.spouse.hasSpouse || false}
                                onCheckedChange={(checked) => setProfile(p => ({
                                    ...p,
                                    deductions: {
                                        ...p.deductions,
                                        spouse: {
                                            ...p.deductions.spouse,
                                            hasSpouse: checked,
                                            amount: checked ? p.deductions.spouse.amount : 0
                                        }
                                    }
                                }))}
                            />
                        </div>
                        
                        {profile.deductions.spouse.hasSpouse && (
                            <div className="pt-4 border-t space-y-3 animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.spouseAmount') || 'Сума пільги (PLN)'}</Label>
                                    <Input
                                        type="number"
                                        placeholder={t('wizard.deductions.spouseAmountPlaceholder') || 'Максимум 1,200 PLN'}
                                        min="0"
                                        max="1200"
                                        value={profile.deductions.spouse.amount || ''}
                                        onChange={(e) => {
                                            const value = Math.min(Math.max(0, parseFloat(e.target.value) || 0), 1200);
                                            setProfile(p => ({
                                                ...p,
                                                deductions: {
                                                    ...p.deductions,
                                                    spouse: {
                                                        ...p.deductions.spouse,
                                                        amount: value
                                                    }
                                                }
                                            }));
                                        }}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {t('wizard.deductions.spouseAmountPlaceholder') || 'Максимум 1,200 PLN на рік'}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </Card>
            </div>
        );
    }

    // --- DEPENDENTS DEDUCTION (Poland) ---
    if (stepId === 'deductions_dependents') {
        const addDependent = () => {
            const newId = typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `dependent_${Date.now()}`;
            setProfile(prev => ({
                ...prev,
                deductions: {
                    ...prev.deductions,
                    dependents: {
                        ...prev.deductions.dependents,
                        hasDependents: true,
                        dependents: [...prev.deductions.dependents.dependents, { id: newId, amount: 0 }]
                    }
                }
            }));
        };

        const removeDependent = (index: number) => {
            setProfile(prev => {
                const newDependents = prev.deductions.dependents.dependents.filter((_, i) => i !== index);
                return {
                    ...prev,
                    deductions: {
                        ...prev.deductions,
                        dependents: {
                            ...prev.deductions.dependents,
                            hasDependents: newDependents.length > 0,
                            dependents: newDependents
                        }
                    }
                };
            });
        };

        const updateDependent = (index: number, field: 'name' | 'amount', value: string | number) => {
            setProfile(prev => {
                const newDependents = [...prev.deductions.dependents.dependents];
                newDependents[index] = { ...newDependents[index], [field]: value };
                return {
                    ...prev,
                    deductions: {
                        ...prev.deductions,
                        dependents: {
                            ...prev.deductions.dependents,
                            dependents: newDependents
                        }
                    }
                };
            });
        };

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.dependentsTitle') || 'Пільга на утриманців'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.dependentsSubtitle') || 'Ви можете отримати пільгу на утриманців (до 1,200 PLN на утриманця на рік).'}</p>
                </div>
                <Card className="p-6 space-y-4">
                    <p className="text-sm text-muted-foreground mb-4">{t('wizard.deductions.dependentsNote') || 'Цей крок необов\'язковий. Ви можете пропустити його, якщо не маєте утриманців.'}</p>
                    
                    <div className="space-y-4">
                        {profile.deductions.dependents.dependents.map((dependent, index) => (
                            <Card key={dependent.id} className="p-4 border-2">
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-sm font-semibold">
                                            {t('wizard.deductions.dependentsTitle') || 'Утриманець'} {index + 1}
                                        </Label>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => removeDependent(index)}
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </div>
                                    
                                    <div className="space-y-2">
                                        <Label className="text-sm">{t('wizard.deductions.dependentName') || 'Ім\'я утриманця (необов\'язково)'}</Label>
                                        <Input
                                            placeholder={t('wizard.deductions.dependentName') || 'Ім\'я утриманця'}
                                            value={dependent.name || ''}
                                            onChange={(e) => updateDependent(index, 'name', e.target.value)}
                                        />
                                    </div>
                                    
                                    <div className="space-y-2">
                                        <Label className="text-sm font-semibold">{t('wizard.deductions.dependentAmount') || 'Сума пільги (PLN)'}</Label>
                                        <Input
                                            type="number"
                                            placeholder={t('wizard.deductions.dependentAmountPlaceholder') || 'Максимум 1,200 PLN'}
                                            min="0"
                                            max="1200"
                                            value={dependent.amount || ''}
                                            onChange={(e) => {
                                                const value = Math.min(Math.max(0, parseFloat(e.target.value) || 0), 1200);
                                                updateDependent(index, 'amount', value);
                                            }}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            {t('wizard.deductions.dependentAmountPlaceholder') || 'Максимум 1,200 PLN на утриманця'}
                                        </p>
                                    </div>
                                </div>
                            </Card>
                        ))}
                        
                        <Button
                            variant="outline"
                            onClick={addDependent}
                            className="w-full"
                        >
                            <Plus className="w-4 h-4 mr-2" /> {t('wizard.deductions.addDependent') || 'Додати утриманця'}
                        </Button>
                    </div>
                </Card>
            </div>
        );
    }

    // --- MEDICAL EXPENSES DEDUCTION (Poland) ---
    if (stepId === 'deductions_medical') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.medicalTitle') || 'Пільга на медичні витрати'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.medicalSubtitle') || 'Ви можете отримати пільгу на медичні витрати (до 7,500 PLN на рік).'}</p>
                </div>
                <Card className="p-6 space-y-4">
                    <p className="text-sm text-muted-foreground mb-4">{t('wizard.deductions.medicalNote') || 'Цей крок необов\'язковий. Ви можете пропустити його, якщо не маєте медичних витрат.'}</p>
                    
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <Label className="text-base font-semibold">{t('wizard.deductions.medicalQuestion') || 'Чи маєте ви медичні витрати?'}</Label>
                            <Switch
                                checked={profile.deductions.medical.hasMedicalExpenses || false}
                                onCheckedChange={(checked) => setProfile(p => ({
                                    ...p,
                                    deductions: {
                                        ...p.deductions,
                                        medical: {
                                            ...p.deductions.medical,
                                            hasMedicalExpenses: checked,
                                            amount: checked ? p.deductions.medical.amount : 0
                                        }
                                    }
                                }))}
                            />
                        </div>
                        
                        {profile.deductions.medical.hasMedicalExpenses && (
                            <div className="pt-4 border-t space-y-3 animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.medicalAmount') || 'Сума медичних витрат (PLN)'}</Label>
                                    <Input
                                        type="number"
                                        placeholder={t('wizard.deductions.medicalAmountPlaceholder') || 'Максимум 7,500 PLN'}
                                        min="0"
                                        max="7500"
                                        value={profile.deductions.medical.amount || ''}
                                        onChange={(e) => {
                                            const value = Math.min(Math.max(0, parseFloat(e.target.value) || 0), 7500);
                                            setProfile(p => ({
                                                ...p,
                                                deductions: {
                                                    ...p.deductions,
                                                    medical: {
                                                        ...p.deductions.medical,
                                                        amount: value
                                                    }
                                                }
                                            }));
                                        }}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {t('wizard.deductions.medicalAmountPlaceholder') || 'Максимум 7,500 PLN на рік'}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </Card>
            </div>
        );
    }

    // --- INTERNET DEDUCTION (Poland) ---
    if (stepId === 'deductions_internet') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.internetTitle') || 'Пільга на інтернет'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.internetSubtitle') || 'Ви можете отримати пільгу на витрати на інтернет (до 760 PLN на рік), якщо у вас є діти.'}</p>
                </div>
                <Card className="p-6 space-y-4">
                    <p className="text-sm text-muted-foreground mb-4">{t('wizard.deductions.internetNote') || 'Ця пільга доступна тільки для сімей з дітьми.'}</p>
                    
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <Label className="text-base font-semibold">{t('wizard.deductions.internetQuestion') || 'Чи маєте ви витрати на інтернет?'}</Label>
                            <Switch
                                checked={profile.deductions.internet.hasInternetExpenses || false}
                                onCheckedChange={(checked) => setProfile(p => ({
                                    ...p,
                                    deductions: {
                                        ...p.deductions,
                                        internet: {
                                            ...p.deductions.internet,
                                            hasInternetExpenses: checked,
                                            amount: checked ? p.deductions.internet.amount : 0
                                        }
                                    }
                                }))}
                            />
                        </div>
                        
                        {profile.deductions.internet.hasInternetExpenses && (
                            <div className="pt-4 border-t space-y-3 animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.internetAmount') || 'Сума витрат на інтернет (PLN)'}</Label>
                                    <Input
                                        type="number"
                                        placeholder={t('wizard.deductions.internetAmountPlaceholder') || 'Максимум 760 PLN'}
                                        min="0"
                                        max="760"
                                        value={profile.deductions.internet.amount || ''}
                                        onChange={(e) => {
                                            const value = Math.min(Math.max(0, parseFloat(e.target.value) || 0), 760);
                                            setProfile(p => ({
                                                ...p,
                                                deductions: {
                                                    ...p.deductions,
                                                    internet: {
                                                        ...p.deductions.internet,
                                                        amount: value
                                                    }
                                                }
                                            }));
                                        }}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {t('wizard.deductions.internetAmountPlaceholder') || 'Максимум 760 PLN на рік'}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </Card>
            </div>
        );
    }

    // --- PENSION CONTRIBUTIONS DEDUCTION (Poland) ---
    if (stepId === 'deductions_pension') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.pensionTitle') || 'Пільга на пенсійні внески'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.pensionSubtitle') || 'Ви можете отримати пільгу на пенсійні внески (IKZE: до 8,000 PLN, IKE: до 12,000 PLN на рік).'}</p>
                </div>
                <Card className="p-6 space-y-4">
                    <p className="text-sm text-muted-foreground mb-4">{t('wizard.deductions.pensionNote') || 'Цей крок необов\'язковий. Ви можете пропустити його, якщо не маєте пенсійних внесків.'}</p>
                    
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <Label className="text-base font-semibold">{t('wizard.deductions.pensionQuestion') || 'Чи маєте ви пенсійні внески?'}</Label>
                            <Switch
                                checked={profile.deductions.pension.hasPensionContributions || false}
                                onCheckedChange={(checked) => setProfile(p => ({
                                    ...p,
                                    deductions: {
                                        ...p.deductions,
                                        pension: {
                                            ...p.deductions.pension,
                                            hasPensionContributions: checked,
                                            ikze: checked ? p.deductions.pension.ikze : 0,
                                            ike: checked ? p.deductions.pension.ike : 0
                                        }
                                    }
                                }))}
                            />
                        </div>
                        
                        {profile.deductions.pension.hasPensionContributions && (
                            <div className="pt-4 border-t space-y-4 animate-in fade-in">
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.pensionIKZE') || 'IKZE внески (PLN)'}</Label>
                                    <Input
                                        type="number"
                                        placeholder={t('wizard.deductions.pensionIKZEPlaceholder') || 'Максимум 8,000 PLN'}
                                        min="0"
                                        max="8000"
                                        value={profile.deductions.pension.ikze || ''}
                                        onChange={(e) => {
                                            const value = Math.min(Math.max(0, parseFloat(e.target.value) || 0), 8000);
                                            setProfile(p => ({
                                                ...p,
                                                deductions: {
                                                    ...p.deductions,
                                                    pension: {
                                                        ...p.deductions.pension,
                                                        ikze: value
                                                    }
                                                }
                                            }));
                                        }}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {t('wizard.deductions.pensionIKZEPlaceholder') || 'Максимум 8,000 PLN на рік'}
                                    </p>
                                </div>
                                
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.pensionIKE') || 'IKE внески (PLN)'}</Label>
                                    <Input
                                        type="number"
                                        placeholder={t('wizard.deductions.pensionIKEPlaceholder') || 'Максимум 12,000 PLN'}
                                        min="0"
                                        max="12000"
                                        value={profile.deductions.pension.ike || ''}
                                        onChange={(e) => {
                                            const value = Math.min(Math.max(0, parseFloat(e.target.value) || 0), 12000);
                                            setProfile(p => ({
                                                ...p,
                                                deductions: {
                                                    ...p.deductions,
                                                    pension: {
                                                        ...p.deductions.pension,
                                                        ike: value
                                                    }
                                                }
                                            }));
                                        }}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {t('wizard.deductions.pensionIKEPlaceholder') || 'Максимум 12,000 PLN на рік'}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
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

