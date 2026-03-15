import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { StepProps } from '@/lib/wizard/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { deriveFacts } from '@/lib/tax/facts';
import { getCountryTaxSystem } from '@/lib/tax/core/country-registry';
import { ObligationResult, ResidenceResult } from '@/lib/tax/types';
import { TaxCalculationResult } from '@/lib/tax/calculations';
import { Calculator, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';

export const StepSummary: React.FC<StepProps> = ({ profile, onJump }) => {
    const { t } = useLanguage();
    const [residence, setResidence] = useState<ResidenceResult | null>(null);
    const [obligations, setObligations] = useState<ObligationResult | null>(null);
    const [calc, setCalc] = useState<TaxCalculationResult | null>(null);
    const [showResult, setShowResult] = useState(false);
    const [currency, setCurrency] = useState<string>('EUR');

    useEffect(() => {
        const facts = deriveFacts(profile);
        // Get country code from profile
        const countryCode = profile.residencePeriods[0]?.country || 'BG';
        const taxSystem = getCountryTaxSystem(countryCode);
        
        const res = taxSystem.determineResidence(profile, facts);
        setResidence(res);
        setObligations(taxSystem.determineObligations(profile, facts, res));
        setCalc(taxSystem.calculateTax(profile));
        setCurrency(taxSystem.currency);
    }, [profile]);

    if (!residence || !obligations || !calc) return <div className="p-8 text-center text-muted-foreground">{t('common.loading') || 'Підготовка даних...'}</div>;

    const onCalculate = () => {
        setShowResult(true);
    };
    const countryCode = profile.residencePeriods[0]?.country || 'BG';
    const mainPitForm = obligations.annexes.find(a => a === 'PIT-28' || a === 'PIT-36' || a === 'PIT-37');
    const regimeLabel = profile.taxRegime === 'FLAT_RATE'
        ? '19%'
        : profile.taxRegime === 'LUMP_SUM'
            ? `${((profile.lumpSumRate || 0.085) * 100).toFixed(1)}%`
            : '12%/32%';

    return (
        <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
            <div className="text-center mb-8">
                <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{t('wizard.summary.title') || "Підтвердити та розрахувати"}</h2>
                <p className="text-slate-500 mt-2">{t('wizard.summary.subtitle') || "Будь ласка, перевірте ваші дані нижче перед розрахунком."}</p>
            </div>

            {/* SECTION 1: DATA REVIEW (Always Visible) */}
            <div className="space-y-6">
                {/* Residence Review */}
                <div className="border rounded-md overflow-hidden">
                    <div className="bg-slate-50 px-4 py-3 border-b flex justify-between items-center">
                        <h4 className="font-medium text-slate-700 text-sm">{t('wizard.summary.residencePeriod') || 'Проживання та період'}</h4>
                        <Button variant="ghost" size="sm" className="h-8 text-slate-500 hover:text-slate-900" onClick={() => onJump && onJump('residence_dates')}>
                            {t('common.edit') || 'Редагувати'}
                        </Button>
                    </div>
                    <div className="p-4 text-sm text-slate-600 space-y-2">
                        <div className="flex justify-between">
                            <span>{t('wizard.summary.taxYear') || 'Податковий рік'}:</span>
                            <span className="font-medium text-slate-900">{profile.taxYear}</span>
                        </div>
                        {profile.residencePeriods.map((p, i) => (
                            <div key={i} className="flex justify-between">
                                <span>{(() => { try { return getCountryTaxSystem(p.country).countryName; } catch { return p.country; } })()}:</span>
                                <span className="font-mono">{p.start} — {p.end}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Income Review */}
                <div className="border rounded-md overflow-hidden">
                    <div className="bg-slate-50 px-4 py-3 border-b flex justify-between items-center">
                        <h4 className="font-medium text-slate-700 text-sm">{t('wizard.summary.incomeSources') || 'Джерела доходу'}</h4>
                        <Button variant="ghost" size="sm" className="h-8 text-slate-500 hover:text-slate-900" onClick={() => onJump && onJump('income_list')}>
                            {t('common.edit') || 'Редагувати'}
                        </Button>
                    </div>
                    <Table>
                        <TableBody>
                            {profile.incomes.length === 0 ? (
                                <TableRow>
                                    <TableCell className="text-center text-muted-foreground py-4">{t('wizard.summary.noIncome') || 'Дохід не задекларовано.'}</TableCell>
                                </TableRow>
                            ) : profile.incomes.map((inc, i) => (
                                <TableRow key={i} className="hover:bg-transparent">
                                    <TableCell className="py-2 text-sm text-slate-600">{inc.category}</TableCell>
                                    <TableCell className="py-2 text-sm text-slate-600">{inc.sourceCountry}</TableCell>
                                    <TableCell className="py-2 text-sm text-right font-mono text-slate-900 font-medium">
                                        {inc.grossAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} {inc.currency}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </div>

            {/* SECTION 2: CALCULATE ACTION */}
            {!showResult && (
                <div className="flex flex-col items-center pt-8 pb-12 space-y-4">
                    <div className="flex items-start gap-3 p-4 bg-slate-50 border rounded-md text-sm text-slate-600 max-w-lg">
                        <AlertCircle className="w-5 h-5 shrink-0 text-slate-400" />
                        <p>
                            {t('wizard.summary.confirmData') || 'Натискаючи нижче, ви підтверджуєте, що введені дані повні для обраного періоду. Система згенерує попередню оцінку податку.'}
                        </p>
                    </div>
                    <Button size="lg" className="px-8 py-6 text-lg bg-slate-900 hover:bg-slate-800 transition-all font-medium" onClick={onCalculate}>
                        <Calculator className="w-5 h-5 mr-2" /> {t('wizard.summary.calculateButton') || 'Розрахувати податкові зобов\'язання'}
                    </Button>
                </div>
            )}

            {/* SECTION 3: RESULTS (Conditional) */}
            {showResult && (
                <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500 pt-8 border-t">

                    {/* Tax Calculation Card - Enhanced Professional Design */}
                    <Card className="border-slate-200 shadow-lg overflow-hidden">
                        <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200 pb-5">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-xl font-bold text-slate-900">{t('wizard.summary.preliminary') || 'Попередній розрахунок податку'}</CardTitle>
                                <Badge variant="outline" className="bg-white border-slate-300 text-slate-700">
                                    {t('wizard.summary.taxYear') || 'Податковий рік'} {profile.taxYear}
                                </Badge>
                            </div>
                            <p className="text-sm text-slate-600 mt-2">{t('wizard.summary.detailed') || 'Деталізований розрахунок ваших податкових зобов’язань'}</p>
                        </CardHeader>
                        <CardContent className="pt-6 pb-6">
                            {/* Income Section */}
                            <div className="mb-6 pb-6 border-b border-slate-200">
                                <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">{t('wizard.summary.incomeSummary') || 'Підсумок доходу'}</h4>
                                <div className="space-y-2.5">
                                    <div className="flex justify-between items-center py-1.5">
                                        <span className="text-sm text-slate-600">{t('wizard.summary.totalGrossIncome') || 'Загальний брутто-дохід'}</span>
                                        <span className="font-mono font-semibold text-slate-900 text-base">
                                            {calc.totalIncomeBGN.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs text-slate-500 font-normal">{currency}</span>
                                        </span>
                                    </div>
                                    {Object.keys(calc.currencyBreakdown).length > 0 && (
                                        <div className="mt-3 pt-3 border-t border-slate-100">
                                            <p className="text-xs text-slate-500 mb-2">{t('wizard.summary.byCurrency') || 'За валютами:'}</p>
                                            <div className="space-y-1">
                                                {Object.entries(calc.currencyBreakdown).map(([curr, amount]) => (
                                                    <div key={curr} className="flex justify-between text-xs text-slate-500">
                                                        <span>{curr}:</span>
                                                        <span className="font-mono">{amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Deductions Section */}
                            {(calc.socialSecurityBGN > 0 || calc.healthInsuranceBGN > 0) && (
                                <div className="mb-6 pb-6 border-b border-slate-200">
                                    <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">{t('wizard.summary.socialContributions') || 'Соціальні внески'}</h4>
                                    <div className="space-y-2.5">
                                        {calc.socialSecurityBGN > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <div>
                                                    <span className="text-sm text-slate-600">{countryCode === 'PL' ? 'ZUS (пенсійні/інвалідні)' : 'Соціальне страхування'}</span>
                                                    <span className="text-xs text-slate-400 ml-2">{countryCode === 'PL' ? '11.26%' : '13.18%'}</span>
                                                </div>
                                                <span className="font-mono text-sm text-red-600 font-medium">
                                                    -{calc.socialSecurityBGN.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        {calc.healthInsuranceBGN > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <div>
                                                    <span className="text-sm text-slate-600">{countryCode === 'PL' ? 'Медичне страхування' : 'Медичне страхування'}</span>
                                                    <span className="text-xs text-slate-400 ml-2">{countryCode === 'PL' ? '9%' : '3.2%'}</span>
                                                </div>
                                                <span className="font-mono text-sm text-red-600 font-medium">
                                                    -{calc.healthInsuranceBGN.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Tax Calculation Section */}
                            <div className="mb-6">
                                <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">{t('wizard.summary.taxCalculation') || 'Розрахунок податку'}</h4>
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center py-2 bg-slate-50 rounded-md px-3">
                                        <span className="text-sm font-medium text-slate-700">{t('wizard.summary.taxableIncome') || 'Оподатковуваний дохід'}</span>
                                        <span className="font-mono font-semibold text-slate-900">
                                            {calc.totalTaxableIncomeBGN.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs text-slate-500 font-normal">{currency}</span>
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center py-2">
                                        <div>
                                            <span className="text-sm text-slate-600">{t('wizard.summary.incomeTax') || 'Податок на дохід'}</span>
                                            <span className="text-xs text-slate-400 ml-2">{countryCode === 'PL' ? regimeLabel : '10%'}</span>
                                        </div>
                                        <span className="font-mono text-sm font-medium text-slate-900">
                                            {calc.estimatedTaxBGN.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                        </span>
                                    </div>
                                    {calc.taxPaidBGN > 0 && (
                                        <div className="flex justify-between items-center py-2 bg-green-50 rounded-md px-3 border border-green-200">
                                            <span className="text-sm text-green-700 font-medium">{t('wizard.summary.taxAlreadyPaid') || 'Податок вже сплачено/утримано'}</span>
                                            <span className="font-mono text-sm font-semibold text-green-700">
                                                -{calc.taxPaidBGN.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Deductions Section */}
                            {calc.deductions && calc.deductions.total > 0 && (
                                <div className="mb-6 pb-6 border-b border-slate-200">
                                    <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">{t('wizard.summary.totalDeductions') || 'Податкові пільги'}</h4>
                                    <div className="space-y-2.5">
                                        {calc.deductions.children > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">Children Deduction</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    -{calc.deductions.children.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.disability > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">Disability Deduction</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    -{calc.deductions.disability.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.mortgage > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">Mortgage Interest</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    -{calc.deductions.mortgage.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.education > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">Education Expenses</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    -{calc.deductions.education.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.voluntary > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">Voluntary Contributions</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    -{calc.deductions.voluntary.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.donations > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">Charitable Donations</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    -{calc.deductions.donations.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.renovation > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">Home Renovation</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    -{calc.deductions.renovation.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex justify-between items-center py-2 bg-green-50 rounded-md px-3 mt-2 border border-green-200">
                                            <span className="text-sm font-semibold text-green-800">{t('wizard.summary.totalDeductions') || 'Загальні пільги'}</span>
                                            <span className="font-mono text-base font-bold text-green-900">
                                                -{calc.deductions.total.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Special Income Taxes */}
                            {(calc.dividendTax > 0 || calc.rentTax > 0 || (calc.interestTax && calc.interestTax > 0) || (calc.propertySaleTax && calc.propertySaleTax > 0)) && (
                                <div className="mb-6 pb-6 border-b border-slate-200">
                                    <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">{t('wizard.summary.specialIncomeTaxes') || 'Податки на спеціальні доходи'}</h4>
                                    <div className="space-y-2.5">
                                        {calc.dividendTax > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <div>
                                                    <span className="text-sm text-slate-600">{t('wizard.summary.dividendTax') || 'Податок на дивіденди'}</span>
                                                    <span className="text-xs text-slate-400 ml-2">{countryCode === 'PL' ? '19%' : '5%'}</span>
                                                </div>
                                                <span className="font-mono text-sm font-medium text-slate-900">
                                                    {calc.dividendTax.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        {calc.rentTax > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <div>
                                                    <span className="text-sm text-slate-600">{t('wizard.summary.rentTax') || 'Податок на оренду'}</span>
                                                    <span className="text-xs text-slate-400 ml-2">{countryCode === 'PL' ? `${((profile.taxRegime === 'LUMP_SUM' ? (profile.lumpSumRate || 0.085) : 0.085) * 100).toFixed(1)}%` : '10% після 10% вирахування'}</span>
                                                </div>
                                                <span className="font-mono text-sm font-medium text-slate-900">
                                                    {calc.rentTax.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        {calc.interestTax && calc.interestTax > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <div>
                                                    <span className="text-sm text-slate-600">{t('wizard.summary.interestTax') || 'Податок на відсотки'}</span>
                                                    <span className="text-xs text-slate-400 ml-2">{countryCode === 'PL' ? '19%' : '10%'}</span>
                                                </div>
                                                <span className="font-mono text-sm font-medium text-slate-900">
                                                    {calc.interestTax.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                        {calc.propertySaleTax && calc.propertySaleTax > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <div>
                                                    <span className="text-sm text-slate-600">{t('wizard.summary.propertySaleTax') || 'Податок на продаж майна'}</span>
                                                    <span className="text-xs text-slate-400 ml-2">{countryCode === 'PL' ? '19%' : '10%'}</span>
                                                </div>
                                                <span className="font-mono text-sm font-medium text-slate-900">
                                                    {calc.propertySaleTax.toLocaleString('en-US', { minimumFractionDigits: 2 })} <span className="text-xs">{currency}</span>
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Final Result - Enhanced */}
                            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white rounded-lg p-6 shadow-xl border border-slate-700">
                                <div className="text-center">
                                    <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold mb-2">{t('wizard.summary.estimatedTaxDue') || 'Орієнтовний податок до сплати'}</p>
                                    <div className="flex items-baseline justify-center gap-2">
                                        <p className="text-4xl font-bold tracking-tight">
                                            {calc.finalTaxDue !== undefined ? calc.finalTaxDue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : calc.remainingTaxBGN > 0 ? calc.remainingTaxBGN.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00"}
                                        </p>
                                        <span className="text-lg text-slate-300 font-medium">{currency}</span>
                                    </div>
                                    {calc.earlyFilingDiscount > 0 && (
                                        <p className="text-sm text-green-300 mt-2 font-medium">
                                            {t('wizard.summary.earlyFilingDiscount') || 'Знижка за ранню подачу'}: -{calc.earlyFilingDiscount.toLocaleString('en-US', { minimumFractionDigits: 2 })} {currency}
                                        </p>
                                    )}
                                    {calc.overpayment && calc.overpayment > 0 && (
                                        <p className="text-sm text-blue-300 mt-2 font-medium">
                                            {t('wizard.summary.taxOverpayment') || 'Переплата податку'}: {calc.overpayment.toLocaleString('en-US', { minimumFractionDigits: 2 })} {currency}
                                        </p>
                                    )}
                                    {(calc.finalTaxDue === 0 || calc.remainingTaxBGN === 0) && calc.earlyFilingDiscount === 0 && !(calc.overpayment && calc.overpayment > 0) && (
                                        <p className="text-sm text-green-300 mt-2 font-medium">✓ {t('wizard.summary.noAdditionalTaxDue') || 'Додатковий податок відсутній'}</p>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Status & Obligations - Clean Professional Look */}
                    <div className="grid md:grid-cols-2 gap-6">
                        <Card className="border-slate-200 shadow-sm">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-base font-medium text-slate-600">{t('wizard.summary.taxResidencyStatus') || 'Статус податкового резидентства'}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-baseline gap-3">
                                    <span className="text-xl font-bold text-slate-900">
                                        {residence.status === 'RESIDENT' ? (t('wizard.summary.taxResident') || 'Податковий резидент') : residence.status === 'NON_RESIDENT' ? (t('wizard.summary.nonResident') || 'Нерезидент') : (t('wizard.summary.uncertain') || 'Невизначено')}
                                    </span>
                                    <Badge variant="outline" className="font-normal text-slate-500 border-slate-300">{residence.confidence}</Badge>
                                </div>
                                <ul className="mt-3 space-y-1">
                                    {residence.reasons.map((r, i) => (
                                        <li key={i} className="text-sm text-slate-500 flex items-start">
                                            <span className="mr-2">•</span> {r}
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>

                        <Card className="border-slate-200 shadow-sm">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-base font-medium text-slate-600">{t('wizard.summary.filingObligation') || 'Обовʼязок подання'}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-baseline gap-3">
                                    <span className="text-xl font-bold text-slate-900">
                                        {obligations.verdict.replace(/_/g, ' ')}
                                    </span>
                                </div>
                                <p className="text-sm text-slate-500 mt-3">{t('wizard.summary.filingHint') || 'Рішення сформовано на основі введених даних.'}</p>
                                {countryCode === 'PL' && mainPitForm && (
                                    <p className="text-sm text-slate-600 mt-2">
                                        {t('wizard.summary.pitForm') || 'Рекомендована PIT-форма'}: <span className="font-semibold">{mainPitForm}</span>
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    <div className="flex justify-center pt-6">
                        <p className="text-xs text-slate-400 max-w-md text-center">{t('wizard.summary.disclaimer') || 'Це автоматичний попередній розрахунок і не є офіційною податковою консультацією.'}</p>
                    </div>
                </div>
            )}
        </div>
    );
};
