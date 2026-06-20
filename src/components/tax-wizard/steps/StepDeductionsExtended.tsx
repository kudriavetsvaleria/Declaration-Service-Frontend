import React, { useState } from 'react';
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
import { getCountryCurrency } from '@/lib/tax/core/country-registry';

const DEDUCTION_CURRENCIES = ['BGN', 'EUR', 'USD', 'PLN', 'GBP', 'UAH'];
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export const StepDeductionsExtended: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { t, language } = useLanguage();
    const isEN = language === 'en';
    const numLocale = language === 'uk' ? 'uk-UA' : 'en-US';
    const countryCode = profile.residencePeriods[0]?.country || 'BG';
    const countryCurrency = getCountryCurrency(countryCode, profile.taxYear);
    const [pensionCurrency, setPensionCurrency] = useState(countryCurrency);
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

        const getChildDeduction = (): { amount: number; label: string } => {
            const eligibleChildren = profile.deductions.children.filter(child => {
                const age = getChildAge(child.birthDate);
                if (age === null) return false;
                if (countryCode === 'ES') return age < 25 || child.isDisabled;
                if (countryCode === 'DE') return age < 18 || child.isDisabled || child.isStudying;
                if (age < 18) return true;
                return !child.isWorking || !!child.isStudying || !!child.isDisabled;
            });
            const count = eligibleChildren.length;
            if (count === 0) return { amount: 0, label: '' };

            if (countryCode === 'BG') {
                const base = count === 1 ? 6000 : count === 2 ? 12000 : 18000;
                const disabled = eligibleChildren.filter(c => c.isDisabled).length * 12000;
                return { amount: base + disabled, label: `${base + disabled} BGN вирахування → ${((base + disabled) * 0.1).toFixed(0)} BGN економія` };
            }
            if (countryCode === 'PL') {
                const base = count * 1112.04;
                return { amount: base, label: `${base.toFixed(2)} PLN` };
            }
            if (countryCode === 'DE') {
                const amt = count * 4656;
                return { amount: amt, label: `${amt} EUR Kinderfreibetrag` };
            }
            if (countryCode === 'ES') {
                const rates = [2400, 2700, 4000, 4500];
                let amt = 0;
                eligibleChildren.forEach((c, i) => {
                    amt += rates[Math.min(i, 3)];
                    const age = getChildAge(c.birthDate);
                    if (age !== null && age < 3) amt += 2800;
                });
                return { amount: amt, label: `${amt} EUR mínimo descendientes` };
            }
            if (countryCode === 'FR') {
                const parts = count <= 2 ? count * 0.5 : 1 + (count - 2);
                return { amount: 0, label: isEN ? `+${parts} part(s) to quotient familial` : `+${parts} частин(и) до quotient familial` };
            }
            return { amount: 0, label: '' };
        };

        const childrenSubtitle: Record<string, string> = {
            BG: isEN
                ? 'Base deduction: 6 000 BGN for 1 child, 12 000 for 2, 18 000 for 3+ (Art. 22c ZDDFIL). For children under 18 or non-working adults.'
                : 'Вирахування з бази: 6 000 BGN за 1 дитину, 12 000 за 2, 18 000 за 3+ (ст. 22в ЗДДФЛ). Для дітей до 18 років або повнолітніх, що не працюють.',
            PL: isEN
                ? 'Eligible for relief: 1 112.04 PLN per 1 child, 2 224.08 PLN for 2, 3 336.12 PLN for 3+. For children under 18 or students/disabled up to 25.'
                : 'Ви можете отримати пільги: 1 112.04 PLN за 1 дитину, 2 224.08 PLN за 2, 3 336.12 PLN за 3 і більше. Для дітей до 18 років або студентів/інвалідів до 25 років.',
            DE: isEN
                ? 'Kinderfreibetrag: 4 656 EUR per child deducted from taxable income (§32 EStG). Finanzamt automatically compares with Kindergeld and picks the better option.'
                : 'Kinderfreibetrag: 4 656 EUR на кожну дитину вираховується з оподатковуваного доходу (§32 EStG). Finanzamt автоматично порівнює з Kindergeld і вибирає вигіднішу опцію.',
            FR: isEN
                ? 'Quotient familial: each child increases the number of "parts", lowering your tax rate.'
                : 'Квотієнт familial: кожна дитина збільшує кількість "частин", що знижує ставку.',
            ES: isEN
                ? 'Mínimo por descendientes (Art. 58 LIRPF): 1st child 2 400 EUR, 2nd 2 700, 3rd 4 000, 4th+ 4 500 EUR. For children under 25. If child is under 3 — +2 800 EUR.'
                : 'Mínimo por descendientes (Art. 58 LIRPF): 1-а дитина 2 400 EUR, 2-а 2 700, 3-я 4 000, 4-а+ 4 500 EUR. Для дітей до 25 років. Якщо дитина молодше 3 років — +2 800 EUR.',
        };

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-border pb-4">
                    <h3 className="text-2xl font-bold mb-2">{t('wizard.deductions.childrenTitle') || 'Податкові пільги на дітей'}</h3>
                    <p className="text-muted-foreground">
                        {childrenSubtitle[countryCode] || 'Вкажіть дітей, яких ви утримуєте, щоб отримати відповідні пільги.'}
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
                                    {getChildDeduction().label || getChildDeduction().amount.toLocaleString('uk-UA')}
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
        const isUA = countryCode.toUpperCase() === 'UA';

        // PSP amounts per year (ст. 169 ПКУ): 50% of living wage monthly × 12
        // Living wage (прожитковий мінімум) on Jan 1: 2022→2481, 2023→2684, 2024/2025→3028
        const livingWageByYear: Record<number, number> = { 2022: 2481, 2023: 2684, 2024: 3028, 2025: 3028, 2026: 3541 };
        const lw = livingWageByYear[profile.taxYear] ?? 3028;
        const psp150        = Math.round(lw * 0.5 * 1.5 * 12); // 150% PSP
        const psp200        = Math.round(lw * 0.5 * 2.0 * 12); // 200% PSP

        const UA_CATEGORIES = [
            {
                value: 'GROUP_1_2' as const,
                label: 'Інвалідність I або II групи',
                desc: `ПСП 150% — ${psp150.toLocaleString('uk-UA')} грн/рік (п. 169.1.3 ПКУ)`,
                psp: psp150,
            },
            {
                value: 'CHILDHOOD' as const,
                label: 'Інвалід з дитинства',
                desc: `ПСП 150% — ${psp150.toLocaleString('uk-UA')} грн/рік (п. 169.1.3 ПКУ)`,
                psp: psp150,
            },
            {
                value: 'CHORNOBYL' as const,
                label: 'Ліквідатор ЧАЄС / постраждалий',
                desc: `ПСП 150% — ${psp150.toLocaleString('uk-UA')} грн/рік (п. 169.1.3 ПКУ)`,
                psp: psp150,
            },
            {
                value: 'HERO_UBD' as const,
                label: 'Герой України / УБД',
                desc: `ПСП 200% — ${psp200.toLocaleString('uk-UA')} грн/рік (п. 169.1.4 ПКУ)`,
                psp: psp200,
            },
        ];

        if (isUA) {
            const selectedCategory = profile.deductions.disabilityCategory;
            return (
                <div className="space-y-6 animate-in fade-in max-w-3xl">
                    <div className="border-b border-border pb-4">
                        <h3 className="text-2xl font-bold mb-2">Пільга на інвалідність (ПСП)</h3>
                        <p className="text-muted-foreground">
                            Податкова соціальна пільга (ст. 169 ПКУ) зменшує оподатковувану базу ПДФО для наймних працівників.
                            Застосовується якщо місячна зарплата ≤ {Math.round(lw * 1.4).toLocaleString('uk-UA')} грн ({profile.taxYear} р.).
                        </p>
                    </div>

                    <Card>
                        <CardContent className="p-6 space-y-4">
                            <Label className="text-base font-semibold block mb-2">
                                Оберіть категорію пільги (або пропустіть якщо не підходить жодна):
                            </Label>
                            {/* None option */}
                            <div
                                className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${!selectedCategory ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                onClick={() => setProfile(prev => ({
                                    ...prev,
                                    deductions: { ...prev.deductions, hasDisability: false, disabilityCategory: undefined }
                                }))}
                            >
                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${!selectedCategory ? 'border-primary' : 'border-muted-foreground'}`}>
                                    {!selectedCategory && <div className="w-2 h-2 rounded-full bg-primary" />}
                                </div>
                                <span className="text-sm font-medium">Не є інвалідом / не маю права на пільгу</span>
                            </div>
                            {UA_CATEGORIES.map(cat => {
                                const isSelected = selectedCategory === cat.value;
                                return (
                                    <div
                                        key={cat.value}
                                        className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                        onClick={() => setProfile(prev => ({
                                            ...prev,
                                            deductions: { ...prev.deductions, hasDisability: true, disabilityCategory: cat.value }
                                        }))}
                                    >
                                        <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                            {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                        </div>
                                        <p className="text-sm font-medium">{cat.label}</p>
                                    </div>
                                );
                            })}
                        </CardContent>
                    </Card>

                    {selectedCategory && (() => {
                        const chosen = UA_CATEGORIES.find(c => c.value === selectedCategory)!;
                        const pctLabel = selectedCategory === 'HERO_UBD' ? '200%' : '150%';
                        return (
                            <Card className="bg-blue-500/8 border-blue-500/20">
                                <CardContent className="p-4 flex gap-3">
                                    <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                                    <div className="text-sm text-blue-300 space-y-1">
                                        <p>
                                            <strong>{chosen.label}</strong> — ПСП {pctLabel},{' '}
                                            річна сума <strong>{chosen.psp.toLocaleString('uk-UA')} грн</strong>.
                                        </p>
                                        <p>
                                            Зменшує базу ПДФО (18%). Пільга діє лише якщо місячна зарплата не перевищує{' '}
                                            <strong>{Math.round(lw * 1.4).toLocaleString('uk-UA')} грн</strong> ({profile.taxYear} р.).
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })()}
                </div>
            );
        }

        // Non-UA: generic disability question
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
        const isUA = countryCode.toUpperCase() === 'UA';

        // ── Ukraine: ст. 166.3.1 ПКУ ─────────────────────────────────────────
        if (isUA) {
            const hasMortgage = profile.deductions.mortgageInterest.hasMortgage;
            const interestPaid = profile.deductions.mortgageInterest.interestPaid || 0;
            return (
                <div className="space-y-6 animate-in fade-in max-w-3xl">
                    <div className="border-b border-border pb-4">
                        <h3 className="text-2xl font-bold mb-2">Іпотечні відсотки</h3>
                        <p className="text-muted-foreground">
                            Відсотки за іпотекою на основне місце проживання вираховуються з бази ПДФО (ст. 166.3.1 ПКУ).
                        </p>
                    </div>

                    <Card className="bg-blue-500/8 border-blue-500/20">
                        <CardContent className="p-4 flex gap-3">
                            <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                            <div className="text-sm text-blue-300 space-y-1">
                                <p>
                                    <strong>Умови:</strong> тільки для <strong>основного місця проживання</strong> (де ви зареєстровані). Вік значення не має.
                                </p>
                                <p>
                                    <strong>Коефіцієнт площі:</strong> якщо площа ≤ 100 м² — вираховується вся сума відсотків. Якщо більше — пропорційно: 100 ÷ фактична площа (ст. 175 ПКУ).
                                </p>
                                <p>
                                    Зменшує лише <strong>ПДФО (18%)</strong>. Військовий збір не зменшується. Документи: кредитний договір + довідка банку про сплачені відсотки.
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-6 space-y-6">
                            <div className="space-y-3">
                                <Label className="text-base font-semibold">Чи маєте ви іпотеку на основне місце проживання?</Label>
                                <div className="flex gap-3">
                                    {([
                                        { value: 'YES', label: 'Так' },
                                        { value: 'NO', label: 'Ні' },
                                    ] as const).map(option => {
                                        const isSelected = (hasMortgage ? 'YES' : 'NO') === option.value;
                                        return (
                                            <div
                                                key={option.value}
                                                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 cursor-pointer transition-all select-none ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                                onClick={() => setProfile(prev => ({
                                                    ...prev,
                                                    deductions: {
                                                        ...prev.deductions,
                                                        mortgageInterest: {
                                                            ...prev.deductions.mortgageInterest,
                                                            hasMortgage: option.value === 'YES',
                                                            propertyType: 'PRIMARY',
                                                            interestPaid: option.value === 'NO' ? 0 : prev.deductions.mortgageInterest.interestPaid,
                                                        }
                                                    }
                                                }))}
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

                            {hasMortgage && (
                                <div className="space-y-2 pt-4 border-t animate-in fade-in">
                                    <Label className="text-sm font-semibold">
                                        Сума відсотків, сплачених у {profile.taxYear} році (UAH)
                                    </Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={interestPaid || ''}
                                        onChange={(e) => setProfile(prev => ({
                                            ...prev,
                                            deductions: {
                                                ...prev.deductions,
                                                mortgageInterest: {
                                                    ...prev.deductions.mortgageInterest,
                                                    interestPaid: parseFloat(e.target.value) || 0,
                                                    propertyType: 'PRIMARY',
                                                }
                                            }
                                        }))}
                                        placeholder="0.00"
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        Знайдіть суму у щорічній довідці банку про сплачені відсотки.
                                    </p>
                                    {interestPaid > 0 && (
                                        <p className="text-xs text-green-400 font-medium">
                                            Економія на ПДФО: ~{Math.round(interestPaid * 0.18).toLocaleString('uk-UA')} грн
                                        </p>
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            );
        }

        // ── Bulgaria / other: young-family mortgage ───────────────────────────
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

        const updateEducationExpense = (index: number, field: 'type' | 'amount' | 'description' | 'currency' | 'period' | 'months', value: any) => {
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

        const educationTitles: Record<string, string> = {
            BG: 'Витрати на освіту',
            UA: 'Витрати на навчання',
            DE: 'Витрати на навчання (Berufsausbildungskosten)',
        };
        const minWageByYear: Record<number, number> = { 2022: 6500, 2023: 6700, 2024: 7100, 2025: 8000, 2026: 8000 };
        const eduMinWage = minWageByYear[profile.taxYear] ?? 8000;
        const eduMonthlyLimit = 3 * eduMinWage;
        const eduAnnualLimit = eduMonthlyLimit * 12;

        const educationSubtitles: Record<string, string> = {
            BG: 'Ви можете отримати пільгу на витрати на освіту для себе, чоловіка/дружини або дітей. Ліміт: 5 000 BGN/рік (ст. 22б ЗДДФЛ).',
            UA: `Витрати на навчання в українських закладах зменшують базу ПДФО (18%). Ліміт: 3 × мінзарплата за місяць навчання — до ${eduAnnualLimit.toLocaleString('uk-UA')} грн/рік (ст. 166.3.3 ПКУ).`,
            DE: 'Витрати на першу вищу освіту або професійну підготовку вираховуються як Sonderausgaben. Ліміт: 6 000 EUR/рік (§10 Abs. 1 Nr. 7 EStG). Витрати на підвищення кваліфікації для поточної роботи вже включені в Arbeitnehmer-Pauschbetrag.',
        };

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-border pb-4">
                    <h3 className="text-2xl font-bold mb-2">
                        {educationTitles[countryCode] || t('wizard.deductions.educationTitle') || 'Витрати на освіту'}
                    </h3>
                    <p className="text-muted-foreground">
                        {educationSubtitles[countryCode] || t('wizard.deductions.educationSubtitle') || 'Ви можете отримати пільгу на витрати на освіту для себе, чоловіка/дружини або дітей.'}
                    </p>
                </div>

                {countryCode.toUpperCase() === 'UA' && (
                    <Card className="bg-blue-500/8 border-blue-500/20">
                        <CardContent className="p-4 flex gap-3">
                            <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                            <div className="text-sm text-blue-300 space-y-1">
                                <p>
                                    <strong>{t('wizard.deductions.uaEducationHowItWorksTitle')}</strong> {t('wizard.deductions.uaEducationHowItWorks')}
                                </p>
                                <p>
                                    {t('wizard.deductions.uaEducationLimit', { monthly: eduMonthlyLimit.toLocaleString(numLocale), year: String(profile.taxYear), annual: eduAnnualLimit.toLocaleString(numLocale) })}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                )}

                <div className="space-y-4">
                    {profile.deductions.education.expenses.map((expense, index) => {
                        const months = Math.min(12, Math.max(1, expense.months ?? 12));
                        const annualAmount = (expense.amount || 0) * months;
                        return (
                        <Card key={expense.id} className="p-5 border-l-4 border-l-primary space-y-4">
                            {/* Row 1: Для кого + Видалити */}
                            <div className="flex items-center justify-between gap-4">
                                <div className="flex-1 space-y-1.5">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.forWhom')}</Label>
                                    <Select
                                        value={expense.type}
                                        onValueChange={(v) => updateEducationExpense(index, 'type', v)}
                                    >
                                        <SelectTrigger className="w-48">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="SELF">{t('wizard.deductions.educationForSelf')}</SelectItem>
                                            <SelectItem value="CHILD">{t('wizard.deductions.educationForChild')}</SelectItem>
                                            <SelectItem value="SPOUSE">{t('wizard.deductions.educationForSpouse')}</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => removeEducationExpense(index)} className="text-red-400 hover:text-red-300 hover:bg-red-950/30 mt-5">
                                    <Trash2 className="w-4 h-4 mr-1" /> {t('common.delete')}
                                </Button>
                            </div>

                            {/* Row 2: Сума/міс + Місяців + Валюта */}
                            <div className="grid grid-cols-3 gap-3">
                                <div className="space-y-1.5">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.educationMonthlyAmount')}</Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={expense.amount || ''}
                                        onChange={(e) => updateEducationExpense(index, 'amount', parseFloat(e.target.value) || 0)}
                                        placeholder="0.00"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.educationMonths')}</Label>
                                    <Input
                                        type="number"
                                        min="1"
                                        max="12"
                                        value={months}
                                        onChange={(e) => updateEducationExpense(index, 'months', Math.min(12, Math.max(1, parseInt(e.target.value) || 1)))}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-sm font-semibold">{t('common.currency')}</Label>
                                    <Select
                                        value={expense.currency || countryCurrency}
                                        onValueChange={(v) => updateEducationExpense(index, 'currency', v)}
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {availableCurrencies.map(c => (
                                                <SelectItem key={c} value={c}>{c}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {/* Підсумок за рік */}
                            {(expense.amount || 0) > 0 && (
                                <div className="flex items-center justify-end gap-2 text-sm">
                                    <span className="text-muted-foreground">{t('wizard.deductions.educationTotalPerYear')}</span>
                                    <span className="font-semibold text-foreground">
                                        {annualAmount.toLocaleString(numLocale, { maximumFractionDigits: 0 })} {expense.currency || countryCurrency}
                                    </span>
                                </div>
                            )}
                        </Card>
                        );
                    })}
                </div>

                <div>
                    <Button variant="outline" onClick={addEducationExpense}>
                        <Plus className="w-4 h-4 mr-2" /> {t('wizard.deductions.addEducationExpense') || 'Add Education Expense'}
                    </Button>
                </div>

                {profile.deductions.education.expenses.length > 0 && (() => {
                    // Рахуємо річну суму: amount × months (як і в розрахунку)
                    const totals = profile.deductions.education.expenses.reduce<Record<string, number>>((acc, e) => {
                        const cur = e.currency || countryCurrency;
                        const months = Math.min(12, Math.max(1, e.months ?? 12));
                        acc[cur] = (acc[cur] || 0) + (e.amount || 0) * months;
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
        const cc = (profile.residencePeriods[0]?.country || 'BG').toUpperCase();
        const isFR = cc === 'FR';
        const isES = cc === 'ES';

        // Health field: only relevant for BG, DE, UA
        const showHealth = !isFR && !isES;

        const titles: Record<string, string> = {
            DE: isEN ? 'Vorsorgeaufwendungen (insurance contributions)' : 'Vorsorgeaufwendungen (страхові внески)',
            FR: isEN ? 'Retirement savings (PER / épargne retraite)' : 'Пенсійні заощадження',
            ES: isEN ? 'Pension plan (plan de pensiones)' : 'Plan de pensiones (пенсійний план)',
        };
        const subtitles: Record<string, string> = {
            DE: isEN ? 'Voluntary pension and insurance contributions. Combined cap — 27 566 EUR (§10 EStG).' : 'Добровільні пенсійні та страхові внески. Загальний ліміт — 27 566 EUR (§10 EStG).',
            FR: isEN ? 'Contributions to PER/PERP/Madelin are deductible from income. Cap — 12 000 EUR.' : 'Внески на PER/PERP/Madelin вираховуються з доходу. Ліміт — 12 000 EUR.',
            ES: isEN ? 'Contributions to plan de pensiones are deductible from IRPF base. Cap — 1 500 EUR.' : 'Внески на plan de pensiones вираховуються з бази IRPF. Ліміт — 1 500 EUR.',
        };
        const pensionLabels: Record<string, string> = {
            DE: isEN ? 'Pension contributions — Altersvorsorge (EUR)' : 'Пенсійні внески — Altersvorsorge (EUR)',
            FR: isEN ? 'Contributions to PER / PERP / Madelin' : 'Внески на PER / PERP / Madelin',
            ES: isEN ? 'Contributions to plan de pensiones (EUR)' : 'Внески на plan de pensiones (EUR)',
            BG: isEN ? 'Voluntary pension contributions (BGN)' : 'Добровільні пенсійні внески (BGN)',
            UA: isEN ? 'Voluntary pension contributions (UAH)' : 'Добровільні пенсійні внески (UAH)',
        };
        const healthLabels: Record<string, string> = {
            DE: isEN ? 'Health insurance — Krankenversicherung (EUR)' : 'Медичне страхування — Krankenversicherung (EUR)',
            BG: isEN ? 'Voluntary health insurance (BGN)' : 'Добровільне медичне страхування (BGN)',
            UA: isEN ? 'Voluntary health insurance (UAH)' : 'Добровільне медичне страхування (UAH)',
        };
        const caps: Record<string, string> = {
            DE: isEN ? 'Combined pension + health cap: 27 566 EUR' : 'Ліміт пенсія + медицина разом: 27 566 EUR',
            FR: isEN ? 'Cap: 12 000 EUR' : 'Ліміт: 12 000 EUR',
            ES: isEN ? 'Cap: 1 500 EUR' : 'Ліміт: 1 500 EUR',
        };

        const voluntaryYear = profile.taxYear || 2025;
        const voluntaryLwByYear: Record<number, number> = { 2022: 2481, 2023: 2684, 2024: 3028, 2025: 3028, 2026: 3541 };
        const voluntaryLw = voluntaryLwByYear[voluntaryYear] ?? 3541;
        const voluntaryAnnualCap = Math.round(voluntaryLw * 1.4 * 12);

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-border pb-4">
                    <h3 className="text-2xl font-bold mb-2">
                        {titles[cc] || t('wizard.deductions.voluntaryTitle') || 'Добровільні внески'}
                    </h3>
                    <p className="text-muted-foreground">
                        {subtitles[cc] || t('wizard.deductions.voluntarySubtitle') || 'Ви можете отримати пільгу на добровільні пенсійні та медичні внески.'}
                    </p>
                </div>

                {cc === 'UA' && (
                    <Card className="bg-blue-500/8 border-blue-500/20">
                        <CardContent className="p-4 flex gap-3">
                            <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                            <div className="text-sm text-blue-300 space-y-1">
                                <p>
                                    <strong>Умова:</strong> тільки внески до <strong>ліцензованих НПФ</strong> (недержавних пенсійних фондів) та офіційні договори <strong>ДМС</strong> (добровільного медичного страхування). Зменшують лише ПДФО (18%), ВЗ не зменшується.
                                </p>
                                <p>
                                    <strong>Ліміт:</strong> 1,4 × прожитковий мінімум × 12 = <strong>{voluntaryAnnualCap.toLocaleString('uk-UA')} грн/рік ({voluntaryYear} р.)</strong>. Суми понад ліміт не враховуються (ст. 166.3.5 ПКУ).
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                )}

                <Card>
                    <CardContent className="p-6 space-y-6">
                        <div className="space-y-2">
                            <Label className="text-sm font-semibold">
                                {pensionLabels[cc] || t('wizard.deductions.voluntaryPension') || 'Добровільні пенсійні внески'}
                            </Label>
                            <div className="flex gap-2">
                                <Select value={pensionCurrency} onValueChange={setPensionCurrency}>
                                    <SelectTrigger className="w-[90px] flex-shrink-0">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availableCurrencies.map(c => (
                                            <SelectItem key={c} value={c}>{c}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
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
                        </div>

                        {showHealth && (
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">
                                    {healthLabels[cc] || t('wizard.deductions.voluntaryHealth') || 'Добровільне медичне страхування'}
                                </Label>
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
                        )}

                        {caps[cc] && (
                            <p className="text-xs text-muted-foreground">{caps[cc]}</p>
                        )}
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

        const updateDonation = (index: number, field: 'organization' | 'amount' | 'isPublicBenefit' | 'currency', value: any) => {
            setProfile(prev => {
                const newDonations = [...prev.deductions.donations];
                newDonations[index] = { ...newDonations[index], [field]: value };
                return {
                    ...prev,
                    deductions: { ...prev.deductions, donations: newDonations }
                };
            });
        };

        const donationCountry = countryCode.toUpperCase();
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-border pb-4">
                    <h3 className="text-2xl font-bold mb-2">{t('wizard.deductions.donationsTitle') || 'Charitable Donations'}</h3>
                    <p className="text-muted-foreground">{t('wizard.deductions.donationsSubtitle') || 'You can deduct donations to public benefit and charitable organizations.'}</p>
                </div>

                {donationCountry === 'UA' && (
                    <Card className="bg-blue-500/8 border-blue-500/20">
                        <CardContent className="p-4 flex gap-3">
                            <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                            <div className="text-sm text-blue-300 space-y-1">
                                <p>
                                    <strong>Умова:</strong> тільки пожертви <strong>зареєстрованим в Україні НКО</strong>, внесеним до Реєстру неприбуткових організацій. Пожертви фізособам або незареєстрованим організаціям не підходять.
                                </p>
                                <p>
                                    <strong>Ліміт:</strong> <strong>4% від загального річного доходу</strong> (ст. 166.3.2 ПКУ). Зменшує лише ПДФО (18%), ВЗ не зменшується.
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {(donationCountry === 'FR' || donationCountry === 'ES') && (
                    <Card className="bg-blue-50 border-blue-200">
                        <CardContent className="p-4 flex gap-3">
                            <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-blue-900">
                                {donationCountry === 'FR'
                                    ? isEN
                                        ? "In France, donations are a TAX CREDIT (réduction d'impôt), not a deduction from income. The credit reduces the tax owed after calculation. Calculated automatically."
                                        : "У Франції пожертви — це ПОДАТКОВИЙ КРЕДИТ (réduction d'impôt), а не вирахування з доходу. Кредит зменшує суму податку після розрахунку. Розраховується автоматично."
                                    : isEN
                                        ? 'In Spain, donations are a TAX CREDIT (deducción), not a deduction from income. The credit reduces IRPF owed after calculation. Calculated automatically.'
                                        : 'В Іспанії пожертви — це ПОДАТКОВИЙ КРЕДИТ (deducción), а не вирахування з доходу. Кредит зменшує суму IRPF після розрахунку. Розраховується автоматично.'}
                            </p>
                        </CardContent>
                    </Card>
                )}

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
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">{t('wizard.deductions.donationAmount') || 'Сума'}</Label>
                                    <div className="flex gap-2">
                                        <Input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            className="w-32 h-10"
                                            value={donation.amount || ''}
                                            onChange={(e) => updateDonation(index, 'amount', parseFloat(e.target.value) || 0)}
                                            placeholder="0.00"
                                        />
                                        <Select
                                            value={donation.currency || countryCurrency}
                                            onValueChange={(v) => updateDonation(index, 'currency', v)}
                                        >
                                            <SelectTrigger className="w-24 h-10 shrink-0">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {availableCurrencies.map(c => (
                                                    <SelectItem key={c} value={c}>{c}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                <div className="pb-0.5">
                                    <Button variant="ghost" size="sm" onClick={() => removeDonation(index)} className="text-red-500 hover:text-red-700">
                                        <Trash2 className="w-4 h-4 mr-1" /> {t('wizard.remove') || 'Видалити'}
                                    </Button>
                                </div>
                            </div>
                            {donationCountry !== 'UA' && (
                                <div className="mt-3 flex items-center gap-2">
                                    <Switch
                                        checked={donation.isPublicBenefit || false}
                                        onCheckedChange={(checked) => updateDonation(index, 'isPublicBenefit', checked)}
                                    />
                                    <Label className="text-sm">{t('wizard.deductions.publicBenefit') || 'Організація суспільної користі (більша пільга)'}</Label>
                                </div>
                            )}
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

    // --- MEDICAL EXPENSES DEDUCTION (DE / PL) ---
    if (stepId === 'deductions_medical') {
        const medicalCountry = countryCode.toUpperCase();

        // Approximate zumutbare Belastung for the DE banner (§33 Abs. 3 EStG).
        // We use total income as a proxy for taxable income at this point in the wizard.
        const approxIncome = profile.incomes.reduce((sum, inc) => {
            const annual = inc.period === 'MONTH'
                ? (inc.grossAmount || 0) * (inc.monthsActive || 12)
                : (inc.grossAmount || 0);
            return sum + annual;
        }, 0);
        const childCount = (profile.deductions.children || []).length;
        const rates = childCount === 0 ? [0.05, 0.06, 0.07]
            : childCount <= 2 ? [0.04, 0.05, 0.06]
            : [0.02, 0.03, 0.04];
        const b1 = 15340, b2 = 51130;
        const approxThreshold = Math.round(
            Math.min(approxIncome, b1) * rates[0] +
            Math.max(0, Math.min(approxIncome, b2) - b1) * rates[1] +
            Math.max(0, approxIncome - b2) * rates[2]
        );

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.medicalTitle') || 'Пільга на медичні витрати'}</h3>
                    <p className="text-slate-600">{t('wizard.deductions.medicalSubtitle') || 'Ви можете отримати пільгу на медичні витрати (до 7,500 PLN на рік).'}</p>
                </div>

                {medicalCountry === 'DE' && (
                    <Card className="bg-blue-50 border-blue-200">
                        <CardContent className="p-4 flex gap-3">
                            <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-blue-900">
                                У Німеччині вираховується лише сума <strong>понад zumutbare Belastung</strong> — особистий поріг (§33 Abs. 3 EStG), що залежить від доходу та кількості дітей.
                                {approxIncome > 0
                                    ? <> Орієнтовний поріг для вашого доходу: <strong>~{approxThreshold.toLocaleString('de-DE')} EUR</strong> — сума понад цю межу вираховується автоматично.</>
                                    : <> Введіть доходи на попередніх кроках для орієнтовного розрахунку порогу.</>}
                            </p>
                        </CardContent>
                    </Card>
                )}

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
        const ikzeLimit = (profile.taxYear || 2026) >= 2026 ? 10408 : 8000;
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.deductions.pensionTitle') || 'Пільга на пенсійні внески'}</h3>
                    <p className="text-slate-600">IKZE: до {ikzeLimit.toLocaleString('pl-PL')} PLN на рік ({profile.taxYear || 2026}). Лише IKZE-внески вираховуються з оподатковуваного доходу.</p>
                </div>

                <Card className="bg-blue-50 border-blue-200">
                    <CardContent className="p-4 flex gap-3">
                        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-blue-900">
                            <strong>IKE (Індивідуальний пенсійний рахунок) не вираховується з доходу</strong> — пільга надається при виплаті (без ПДФО). Вводьте тільки IKZE-внески для отримання вирахування зараз.
                        </p>
                    </CardContent>
                </Card>

                <Card className="p-6 space-y-4">
                    <p className="text-sm text-muted-foreground mb-4">{t('wizard.deductions.pensionNote') || 'Цей крок необов\'язковий. Ви можете пропустити його, якщо не маєте пенсійних внесків.'}</p>

                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <Label className="text-base font-semibold">{t('wizard.deductions.pensionQuestion') || 'Чи маєте ви внески на IKZE?'}</Label>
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
                                        placeholder={`Максимум ${ikzeLimit.toLocaleString('pl-PL')} PLN`}
                                        min="0"
                                        max={ikzeLimit}
                                        value={profile.deductions.pension.ikze || ''}
                                        onChange={(e) => {
                                            const value = Math.min(Math.max(0, parseFloat(e.target.value) || 0), ikzeLimit);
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
                                        Максимум {ikzeLimit.toLocaleString('pl-PL')} PLN на рік ({profile.taxYear || 2026})
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </Card>
            </div>
        );
    }

    // --- FRANCE: FRAIS PROFESSIONNELS (Art. 83 CGI) — abattement 10% vs frais réels ---
    if (stepId === 'deductions_frais_professionnels') {
        const fraisEnabled = profile.frFraisReelsEnabled ?? false;
        const fraisAmount  = profile.frFraisReels ?? 0;

        const employmentIncome = profile.incomes
            .filter(i => i.category === 'EMPLOYMENT')
            .reduce((sum, i) => {
                const annual = i.period === 'MONTH' ? (i.grossAmount || 0) * (i.monthsActive || 12) : (i.grossAmount || 0);
                return sum + annual;
            }, 0);
        const forfait = employmentIncome > 0
            ? Math.min(Math.max(employmentIncome * 0.1, 504), 14171)
            : 0;

        const opts = [
            {
                value: false as const,
                label: isEN ? 'Flat-rate allowance 10% (default)' : 'Абатман forfaitaire 10% (за замовчуванням)',
                desc: forfait > 0
                    ? `≈ ${forfait.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} EUR — ${isEN ? 'no documents required' : 'без документів'}`
                    : isEN ? 'Min 504 EUR, max 14 171 EUR — no documents required' : 'Мін 504 EUR, макс 14 171 EUR — без документів'
            },
            {
                value: true as const,
                label: isEN ? 'Frais réels (actual expenses)' : 'Frais réels (реальні витрати)',
                desc: isEN
                    ? 'Worth it when expenses > 10% of salary. Receipts and documents required (Form 2042).'
                    : 'Вигідно якщо витрати > 10% від зарплати. Потрібні чеки та квитки (Form 2042).'
            }
        ];

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-border pb-4">
                    <h3 className="text-2xl font-bold mb-2">
                        {isEN ? 'Professional expenses — deduction method' : 'Frais professionnels — метод вирахування'}
                    </h3>
                    <p className="text-muted-foreground">
                        {isEN
                            ? 'By default a flat-rate allowance of 10% applies on employment income (min 504 EUR, max 14 171 EUR). You may opt for frais réels if your actual work expenses exceed this amount.'
                            : "За замовчуванням застосовується абатман 10% від доходів з трудової діяльності (мін 504 EUR, макс 14 171 EUR). Ви можете обрати frais réels, якщо реальні витрати перевищують цю суму."}
                    </p>
                </div>

                <Card className="bg-blue-500/8 border-blue-500/20">
                    <CardContent className="p-4 flex gap-3">
                        <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-blue-300 space-y-1">
                            <p>
                                <strong>{isEN ? 'Flat-rate 10%' : 'Абатман 10%'}</strong>:{' '}
                                {isEN
                                    ? `Applied automatically, no documents needed.${forfait > 0 ? ` Estimated ${forfait.toLocaleString('en', { maximumFractionDigits: 0 })} EUR for your income.` : ''}`
                                    : `Автоматично, без документів.${forfait > 0 ? ` Орієнтовно ${forfait.toLocaleString('uk', { maximumFractionDigits: 0 })} EUR для вашого доходу.` : ''}`}
                            </p>
                            <p>
                                <strong>Frais réels</strong>:{' '}
                                {isEN
                                    ? 'Commuting, meals, work clothing, training, home office, etc. All supporting documents must be kept for 3 years.'
                                    : 'Транспорт на роботу, харчування, спецодяг, навчання, домашній офіс тощо. Всі підтверджуючі документи зберігати 3 роки.'}
                            </p>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardContent className="p-6 space-y-6">
                        <div className="space-y-3">
                            <Label className="text-base font-semibold">
                                {isEN ? 'Choose calculation method:' : 'Оберіть метод розрахунку:'}
                            </Label>
                            <div className="space-y-2">
                                {opts.map(opt => {
                                    const isSelected = fraisEnabled === opt.value;
                                    return (
                                        <div
                                            key={String(opt.value)}
                                            className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                            onClick={() => setProfile(prev => ({ ...prev, frFraisReelsEnabled: opt.value, frFraisReels: opt.value ? prev.frFraisReels : undefined }))}
                                        >
                                            <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`}>
                                                {isSelected && <div className="w-2 h-2 rounded-full bg-primary" />}
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium">{opt.label}</p>
                                                <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {fraisEnabled && (
                            <div className="space-y-2 pt-4 border-t animate-in fade-in">
                                <Label className="text-sm font-semibold">
                                    {isEN ? `Total actual professional expenses (EUR)` : `Загальна сума реальних витрат (EUR)`}
                                </Label>
                                <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={fraisAmount || ''}
                                    onChange={(e) => setProfile(prev => ({ ...prev, frFraisReels: parseFloat(e.target.value) || 0 }))}
                                    placeholder="0.00"
                                />
                                <p className="text-xs text-muted-foreground">
                                    {isEN
                                        ? 'Includes: commuting (actual cost or km × rate), meals, work clothing, training, home office, etc.'
                                        : 'Включає: транспорт (реальний або km × ставка), харчування, спецодяг, навчання, домашній офіс тощо.'}
                                </p>
                                {fraisAmount > 0 && forfait > 0 && (
                                    <p className={`text-xs font-medium ${fraisAmount > forfait ? 'text-green-400' : 'text-amber-400'}`}>
                                        {fraisAmount > forfait
                                            ? isEN
                                                ? `✓ Better than flat-rate (${forfait.toFixed(0)} EUR) — saves ${(fraisAmount - forfait).toFixed(0)} EUR from taxable base`
                                                : `✓ Вигідніше ніж форфет (${forfait.toFixed(0)} EUR) — економія ${(fraisAmount - forfait).toFixed(0)} EUR від бази`
                                            : isEN
                                                ? `⚠ Flat-rate (${forfait.toFixed(0)} EUR) is more beneficial — we recommend keeping 10%`
                                                : `⚠ Форфет (${forfait.toFixed(0)} EUR) вигідніший — рекомендуємо залишити 10%`}
                                    </p>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        );
    }

    // --- FRANCE: GARDE D'ENFANTS CREDIT (Art. 200 quater B CGI) ---
    if (stepId === 'deductions_garde_enfants') {
        const childrenUnder6 = profile.deductions.children.filter(c => {
            if (!c.birthDate) return true;
            const age = profile.taxYear - new Date(c.birthDate).getFullYear();
            return age < 6;
        });
        const expenses = profile.frChildCareExpenses ?? 0;
        const credit = Math.min(expenses * 0.50, childrenUnder6.length * 3500);
        const maxCredit = childrenUnder6.length * 3500;

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-border pb-4">
                    <h3 className="text-2xl font-bold mb-2">
                        {isEN ? "Childcare tax credit (garde d'enfants)" : "Кредит на догляд за дітьми (garde d'enfants)"}
                    </h3>
                    <p className="text-muted-foreground">
                        {isEN
                            ? 'Tax credit for childcare expenses for children under 6 outside the home (Art. 200 quater B CGI). 50% of expenses, capped at 3 500 EUR per child.'
                            : 'Податковий кредит на витрати з догляду за дітьми до 6 років поза домом (Art. 200 quater B CGI). 50% витрат, максимум 3 500 EUR на дитину.'}
                    </p>
                </div>

                <Card className="bg-blue-500/8 border-blue-500/20">
                    <CardContent className="p-4 flex gap-3">
                        <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-blue-300 space-y-1">
                            <p>
                                {isEN
                                    ? <>This credit applies to <strong>out-of-home childcare</strong> (crèche, garderie, assistante maternelle agréée) for children under 6. It directly <strong>reduces the tax owed</strong> (not the taxable base).</>
                                    : <>Цей кредит застосовується до витрат на <strong>позадомашній догляд</strong> (crèche, garderie, assistante maternelle agréée) за дітьми до 6 р. Зменшує <strong>суму податку</strong> (не базу).</>}
                            </p>
                            <p>
                                {isEN
                                    ? <>Children under 6 in profile: <strong>{childrenUnder6.length}</strong> — maximum credit: <strong>{maxCredit.toLocaleString('en')} EUR</strong>.</>
                                    : <>Дітей до 6 р. в профілі: <strong>{childrenUnder6.length}</strong> — максимальний кредит: <strong>{maxCredit.toLocaleString('uk')} EUR</strong>.</>}
                            </p>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardContent className="p-6 space-y-4">
                        <div className="space-y-2">
                            <Label className="text-sm font-semibold">
                                {isEN
                                    ? `Childcare expenses in ${profile.taxYear} (EUR)`
                                    : `Витрати на догляд за дітьми у ${profile.taxYear} р. (EUR)`}
                            </Label>
                            <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={expenses || ''}
                                onChange={(e) => setProfile(prev => ({ ...prev, frChildCareExpenses: parseFloat(e.target.value) || 0 }))}
                                placeholder="0.00"
                            />
                            <p className="text-xs text-muted-foreground">
                                {isEN
                                    ? 'Total actual expenses paid to crèche / garderie / assistante maternelle for the year.'
                                    : 'Загальна сума фактичних витрат на crèche / garderie / assistante maternelle за рік.'}
                            </p>
                        </div>

                        {expenses > 0 && (
                            <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg animate-in fade-in">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium text-green-300">
                                        {isEN
                                            ? `Tax credit (50%, max ${maxCredit.toLocaleString('en')} EUR):`
                                            : `Кредит d'impôt (50% витрат, макс ${maxCredit.toLocaleString('uk')} EUR):`}
                                    </span>
                                    <span className="text-lg font-bold text-green-400">{credit.toLocaleString('en', { maximumFractionDigits: 0 })} EUR</span>
                                </div>
                                <p className="text-xs text-green-500/80 mt-1">
                                    {isEN ? 'Directly reduces income tax (IR) owed.' : 'Зменшує суму нарахованого IR безпосередньо.'}
                                </p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        );
    }

    // --- FRANCE: EMPLOI À DOMICILE CREDIT (Art. 199 sexdecies CGI) ---
    if (stepId === 'deductions_emploi_domicile') {
        const expenses = profile.frHomeServiceExpenses ?? 0;
        const cappedExpenses = Math.min(expenses, 12000);
        const credit = cappedExpenses * 0.50;

        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-border pb-4">
                    <h3 className="text-2xl font-bold mb-2">
                        {isEN ? 'Home services tax credit (emploi à domicile)' : 'Кредит на домашні послуги (emploi à domicile)'}
                    </h3>
                    <p className="text-muted-foreground">
                        {isEN
                            ? 'Tax credit for employing a home-help worker (Art. 199 sexdecies CGI). 50% of actual expenses, capped at 12 000 EUR of expenses per year.'
                            : 'Податковий кредит за найм домашнього працівника (Art. 199 sexdecies CGI). 50% реальних витрат, максимум 12 000 EUR витрат на рік.'}
                    </p>
                </div>

                <Card className="bg-blue-500/8 border-blue-500/20">
                    <CardContent className="p-4 flex gap-3">
                        <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-blue-300 space-y-1">
                            <p>
                                {isEN
                                    ? <>Covers: cleaning, elderly/disabled care, gardening, cooking, home tutoring, etc. Services must be provided at your <strong>primary residence</strong>.</>
                                    : <>Охоплює: прибирання, догляд за людьми похилого віку/інвалідами, садівництво, приготування їжі, уроки вдома тощо. Послуги повинні надаватись у вашому <strong>основному місці проживання</strong>.</>}
                            </p>
                            <p>
                                {isEN
                                    ? <>Expense cap: <strong>12 000 EUR/year</strong> (may be higher with children or disability — up to 15 000 EUR in the first year). Credit = 50% of eligible expenses.</>
                                    : <>Ліміт витрат: <strong>12 000 EUR/рік</strong> (може бути вищим за наявності дітей або інвалідності — до 15 000 EUR у перший рік). Кредит = 50% від зарахованих витрат.</>}
                            </p>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardContent className="p-6 space-y-4">
                        <div className="space-y-2">
                            <Label className="text-sm font-semibold">
                                {isEN
                                    ? `Home service expenses in ${profile.taxYear} (EUR)`
                                    : `Витрати на emploi à domicile у ${profile.taxYear} р. (EUR)`}
                            </Label>
                            <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={expenses || ''}
                                onChange={(e) => setProfile(prev => ({ ...prev, frHomeServiceExpenses: parseFloat(e.target.value) || 0 }))}
                                placeholder="0.00"
                            />
                            <p className="text-xs text-muted-foreground">
                                {isEN
                                    ? 'Actual annual expenses (wages + social charges). Amounts over 12 000 EUR are automatically capped.'
                                    : 'Реальні витрати за рік (зарплата + соціальні нарахування). Суми понад 12 000 EUR автоматично обмежуються.'}
                            </p>
                        </div>

                        {expenses > 0 && (
                            <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg animate-in fade-in">
                                <div className="space-y-2">
                                    {expenses > 12000 && (
                                        <p className="text-xs text-amber-400">
                                            {isEN
                                                ? `⚠ Expenses capped at 12 000 EUR (entered: ${expenses.toLocaleString('en')} EUR)`
                                                : `⚠ Витрати обмежено до 12 000 EUR (введено: ${expenses.toLocaleString('uk')} EUR)`}
                                        </p>
                                    )}
                                    <div className="flex justify-between items-center">
                                        <span className="text-sm font-medium text-green-300">
                                            {isEN
                                                ? `Tax credit (50% of ${cappedExpenses.toLocaleString('en')} EUR):`
                                                : `Кредит d'impôt (50% від ${cappedExpenses.toLocaleString('uk')} EUR):`}
                                        </span>
                                        <span className="text-lg font-bold text-green-400">{credit.toLocaleString('en', { maximumFractionDigits: 0 })} EUR</span>
                                    </div>
                                    <p className="text-xs text-green-500/80">
                                        {isEN ? 'Directly reduces income tax (IR) owed.' : 'Зменшує суму нарахованого IR безпосередньо.'}
                                    </p>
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

