import React from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { StepProps } from '@/lib/wizard/types';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export const StepDeductions: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { t } = useLanguage();
    const countryCode = (profile.residencePeriods[0]?.country || 'BG').toUpperCase();
    const isUkraine = countryCode === 'UA';

    // Family Status step
    if (stepId === 'family_status') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <div className="border-b border-slate-200 pb-4">
                    <h3 className="text-2xl font-bold text-slate-900 mb-2">{t('wizard.familyStatus.title') || 'Family Status'}</h3>
                    <p className="text-slate-600">
                        {t('wizard.familyStatus.subtitle') || 'Select your family status for tax calculation purposes.'}
                    </p>
                </div>

                <Card className="p-6">
                    <CardContent className="space-y-6 p-0">
                        <div className="space-y-3">
                            <Label className="text-base font-semibold">{t('wizard.familyStatus.filingMode') || 'Filing Mode'}</Label>
                            <p className="text-sm text-slate-600 mb-4">
                                {t('wizard.familyStatus.filingModeDesc') || 'Choose whether you file as individual or with spouse/dependents.'}
                            </p>
                            <RadioGroup
                                value={profile.filingMode || 'INDIVIDUAL'}
                                onValueChange={(val: 'INDIVIDUAL' | 'JOINT_SPOUSE' | 'SINGLE_PARENT') => 
                                    setProfile(prev => ({ ...prev, filingMode: val }))
                                }
                                className="space-y-3"
                            >
                                <div className="flex items-start space-x-3 p-3 border border-slate-200 rounded-lg hover:bg-blue-50 cursor-pointer">
                                    <RadioGroupItem value="INDIVIDUAL" id="fm-individual" className="mt-1" />
                                    <div className="flex-1">
                                        <Label htmlFor="fm-individual" className="font-medium cursor-pointer">
                                            {t('wizard.familyStatus.single') || 'Single / Individual'}
                                        </Label>
                                        <p className="text-sm text-slate-500">
                                            {t('wizard.familyStatus.singleDesc') || 'Filing as unmarried individual without dependents.'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-start space-x-3 p-3 border border-slate-200 rounded-lg hover:bg-blue-50 cursor-pointer">
                                    <RadioGroupItem value="JOINT_SPOUSE" id="fm-joint" className="mt-1" />
                                    <div className="flex-1">
                                        <Label htmlFor="fm-joint" className="font-medium cursor-pointer">
                                            {t('wizard.familyStatus.married') || 'Married / Joint Filing'}
                                        </Label>
                                        <p className="text-sm text-slate-500">
                                            {t('wizard.familyStatus.marriedDesc') || 'Filing jointly with spouse (may affect tax brackets and deductions).'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-start space-x-3 p-3 border border-slate-200 rounded-lg hover:bg-blue-50 cursor-pointer">
                                    <RadioGroupItem value="SINGLE_PARENT" id="fm-parent" className="mt-1" />
                                    <div className="flex-1">
                                        <Label htmlFor="fm-parent" className="font-medium cursor-pointer">
                                            {t('wizard.familyStatus.singleParent') || 'Single Parent'}
                                        </Label>
                                        <p className="text-sm text-slate-500">
                                            {t('wizard.familyStatus.singleParentDesc') || 'Single parent with dependent children (may qualify for additional benefits).'}
                                        </p>
                                    </div>
                                </div>
                            </RadioGroup>
                        </div>
                    </CardContent>
                </Card>

                <Card className="p-4 bg-blue-50 border-blue-200">
                    <div className="flex gap-3">
                        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-blue-900">
                            <p className="font-medium mb-1">{t('wizard.familyStatus.note') || 'Tax Impact'}</p>
                            <p>{t('wizard.familyStatus.noteText') || 'Your family status affects deductions, tax credits, and applicable tax brackets. Next, you can add information about dependents and spouse.'}</p>
                        </div>
                    </div>
                </Card>
            </div>
        );
    }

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

    if (stepId === 'deductions_intro') {
        return (
            <div className="space-y-6 animate-in fade-in max-w-3xl">
                <Card className="p-6 border-slate-200">
                    <CardContent className="space-y-3 p-0">
                        <h3 className="text-xl font-semibold text-slate-900">{t('wizard.deductions.overviewTitle') || 'Огляд розділу вирахувань та тригерів'}</h3>
                        <p className="text-sm text-slate-600">
                            {t('wizard.deductions.overviewDesc') || 'Далі кроки розділено: окремо кредити/активи, окремо ФОП (для України), окремо сімейний стан і податкові вирахування.'}
                        </p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (stepId === 'deductions_credits') {
        return (
            <div className="space-y-8 animate-in fade-in duration-500">
                <div>
                    <h3 className="text-lg font-medium mb-4">{t('wizard.deductions.loansTitle')}</h3>
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base inline-flex items-center gap-1.5">
                                {t('wizard.deductions.loansDeclarable')}
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <button type="button" className="text-slate-400 hover:text-slate-600">
                                            <Info className="w-3.5 h-3.5" />
                                        </button>
                                    </TooltipTrigger>
                                    <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                        {t('wizard.help.declarableLoans') || 'In some countries, large loan movements may trigger disclosure checks. Enter principal amounts (without interest).'}
                                    </TooltipContent>
                                </Tooltip>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <Label>{t('wizard.deductions.loansGiven')}</Label>
                                    <Input type="number" min="0" value={profile.triggers.loans.givenTotal} onChange={(e) => updateLoans('givenTotal', parseFloat(e.target.value) || 0)} />
                                    <p className="text-xs text-muted-foreground">{t('wizard.deductions.loansGivenDesc')}</p>
                                </div>
                                <div className="space-y-2">
                                    <Label>{t('wizard.deductions.loansReceived')}</Label>
                                    <Input type="number" min="0" value={profile.triggers.loans.receivedTotal} onChange={(e) => updateLoans('receivedTotal', parseFloat(e.target.value) || 0)} />
                                    <p className="text-xs text-muted-foreground">{t('wizard.deductions.loansReceivedDesc')}</p>
                                </div>
                                <div className="space-y-2">
                                    <Label>{t('wizard.deductions.outstanding')}</Label>
                                    <Input type="number" min="0" value={profile.triggers.loans.outstandingTotal} onChange={(e) => updateLoans('outstandingTotal', parseFloat(e.target.value) || 0)} />
                                    <p className="text-xs text-muted-foreground">{t('wizard.deductions.outstandingDesc')}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Separator />

                <div>
                    <h3 className="text-lg font-medium mb-4">{t('wizard.deductions.assetsTitle')}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Card className="flex flex-row items-center justify-between p-6">
                            <div className="space-y-0.5">
                                <Label className="text-base">{t('wizard.deductions.shares')}</Label>
                                <p className="text-xs text-muted-foreground">{t('wizard.deductions.sharesDesc')}</p>
                            </div>
                            <Switch checked={profile.triggers.foreignShares} onCheckedChange={(checked) => setProfile(prev => ({ ...prev, triggers: { ...prev.triggers, foreignShares: checked } }))} />
                        </Card>
                        <Card className="flex flex-row items-center justify-between p-6">
                            <div className="space-y-0.5">
                                <Label className="text-base">{t('wizard.deductions.property')}</Label>
                                <p className="text-xs text-muted-foreground">{t('wizard.deductions.propertyDesc')}</p>
                            </div>
                            <Switch checked={profile.triggers.foreignProperty} onCheckedChange={(checked) => setProfile(prev => ({ ...prev, triggers: { ...prev.triggers, foreignProperty: checked } }))} />
                        </Card>
                    </div>
                </div>
            </div>
        );
    }

    if (stepId === 'deductions_fop') {
        if (!isUkraine) {
            return <div className="text-sm text-muted-foreground">{t('wizard.fop.notApplicable') || 'Цей крок не застосовується для обраної країни.'}</div>;
        }

        return (
            <Card className="p-6 border-slate-200">
                <CardContent className="space-y-5 p-0">
                    <div>
                        <h4 className="text-base font-semibold text-slate-900 mb-2">{t('wizard.fop.title') || 'ФОП / підприємницька діяльність'}</h4>
                        <p className="text-sm text-slate-600">{t('wizard.fop.subtitle') || 'Якщо ви зареєстровані як ФОП в Україні, виберіть режим оподаткування, щоб розрахунок показував окремі ставки, ліміти та внески.'}</p>
                    </div>

                    <div className="space-y-3">
                        <Label className="text-base font-semibold">{t('wizard.fop.status') || 'Ви зареєстровані як ФОП?'}</Label>
                        <RadioGroup
                            value={profile.entrepreneurStatus || 'NONE'}
                            onValueChange={(val: 'NONE' | 'FOP') => setProfile(prev => ({ ...prev, entrepreneurStatus: val }))}
                            className="flex flex-col space-y-2 md:flex-row md:space-y-0 md:space-x-6"
                        >
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="NONE" id="fop-none" />
                                <Label htmlFor="fop-none">{t('wizard.fop.no') || 'Ні'}</Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="FOP" id="fop-yes" />
                                <Label htmlFor="fop-yes">{t('wizard.fop.yes') || 'Так'}</Label>
                            </div>
                        </RadioGroup>
                    </div>

                    {profile.entrepreneurStatus === 'FOP' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                            <div className="space-y-2">
                                <Label>{t('wizard.fop.group') || 'Група ФОП'}</Label>
                                <Select
                                    value={profile.fopGroup || '3'}
                                    onValueChange={(val: '1' | '2' | '3' | 'GENERAL') => setProfile(prev => ({ ...prev, fopGroup: val }))}
                                >
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="1">1</SelectItem>
                                        <SelectItem value="2">2</SelectItem>
                                        <SelectItem value="3">3</SelectItem>
                                        <SelectItem value="GENERAL">{t('wizard.fop.generalSystem') || 'Загальна система'}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label className="text-sm">{t('wizard.fop.vat') || 'Платник ПДВ?'}</Label>
                                <div className="flex items-center justify-between rounded-md border px-3 py-2 h-10 bg-slate-50">
                                    <span className="text-sm text-slate-600">{profile.fopVatRegistered ? (t('common.yes') || 'Так') : (t('common.no') || 'Ні')}</span>
                                    <Switch checked={profile.fopVatRegistered || false} onCheckedChange={(checked) => setProfile(prev => ({ ...prev, fopVatRegistered: checked }))} />
                                </div>
                            </div>

                            <div className="md:col-span-2 text-xs text-slate-500 bg-slate-50 border rounded-md p-3">
                                {t('wizard.fop.note') || 'Групи 1–2 мають фіксований щомісячний платіж, група 3 рахується від доходу, загальна система рахує податок із чистого доходу.'}
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        );
    }

    return <div>Deductions Step Logic Error</div>;
};
