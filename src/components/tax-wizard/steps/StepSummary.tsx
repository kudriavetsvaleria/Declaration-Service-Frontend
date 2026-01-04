import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { StepProps } from '@/lib/wizard/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { deriveFacts } from '@/lib/tax/facts';
import { determineResidence } from '@/lib/tax/residence';
import { determineObligations } from '@/lib/tax/obligations';
import { ObligationResult, ResidenceResult } from '@/lib/tax/types';
import { calculateTax, TaxCalculationResult } from '@/lib/tax/calculations';
import { Calculator, AlertCircle, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import { CurrencySelector } from '@/components/ui/currency-selector';
import { Currency, Money, getDisplayCurrency } from '@/lib/tax/money';

export const StepSummary: React.FC<StepProps> = ({ profile, onJump, displayCurrency = 'EUR', setDisplayCurrency }) => {
    const { t } = useLanguage();
    const [residence, setResidence] = useState<ResidenceResult | null>(null);
    const [obligations, setObligations] = useState<ObligationResult | null>(null);
    const [calc, setCalc] = useState<TaxCalculationResult | null>(null);
    const [showResult, setShowResult] = useState(false);

    useEffect(() => {
        const facts = deriveFacts(profile);
        const res = determineResidence(profile, facts);
        setResidence(res);
        setObligations(determineObligations(profile, facts, res));
        setCalc(calculateTax(profile));
    }, [profile]);

    if (!residence || !obligations || !calc) return <div className="p-8 text-center text-muted-foreground">{t('wizard.summary.preparingData') || 'Preparing data...'}</div>;

    const onCalculate = () => {
        setShowResult(true);
    };

    // Helper function to convert BGN amount to display currency
    const formatAmount = (bgnAmount: number): { amount: number; currency: string } => {
        if (displayCurrency === 'BGN') {
            return { amount: bgnAmount, currency: 'BGN' };
        }
        const money = Money.bgn(bgnAmount);
        const converted = money.toCurrency(displayCurrency);
        return { amount: converted.rounded(2), currency: displayCurrency };
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
            <div className="text-center mb-8">
                <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{t('wizard.summary.title') || "Confirm & Calculate"}</h2>
                <p className="text-slate-500 mt-2">{t('wizard.summary.subtitle') || "Please verify your data below before calculating."}</p>
            </div>

            {/* SECTION 1: DATA REVIEW (Always Visible) */}
            <div className="space-y-6">
                {/* Residence Review */}
                <div className="border rounded-md overflow-hidden">
                    <div className="bg-slate-50 px-4 py-3 border-b flex justify-between items-center">
                        <h4 className="font-medium text-slate-700 text-sm">{t('wizard.summary.residencePeriod') || 'Residence & Period'}</h4>
                        <Button variant="ghost" size="sm" className="h-8 text-slate-500 hover:text-slate-900" onClick={() => onJump && onJump('residence_dates')}>
                            {t('wizard.summary.edit') || 'Edit'}
                        </Button>
                    </div>
                    <div className="p-4 text-sm text-slate-600 space-y-2">
                        <div className="flex justify-between">
                            <span>{t('wizard.summary.taxYear') || 'Tax Year'}:</span>
                            <span className="font-medium text-slate-900">{profile.taxYear}</span>
                        </div>
                        {profile.residencePeriods.map((p, i) => (
                            <div key={i} className="flex justify-between">
                                <span>{p.country === 'BG' ? 'Bulgaria' : p.country}:</span>
                                <span className="font-mono">{p.start} — {p.end}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Income Review */}
                <div className="border rounded-md overflow-hidden">
                    <div className="bg-slate-50 px-4 py-3 border-b flex justify-between items-center">
                        <h4 className="font-medium text-slate-700 text-sm">{t('wizard.summary.incomeSources') || 'Income Sources'}</h4>
                        <Button variant="ghost" size="sm" className="h-8 text-slate-500 hover:text-slate-900" onClick={() => onJump && onJump('income_list')}>
                            {t('wizard.summary.edit') || 'Edit'}
                        </Button>
                    </div>
                    <Table>
                        <TableBody>
                            {profile.incomes.length === 0 ? (
                                <TableRow>
                                    <TableCell className="text-center text-muted-foreground py-4">{t('wizard.summary.noIncomeDeclared') || 'No income declared.'}</TableCell>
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
                            {t('wizard.summary.confirmMessage') || 'By clicking below, you confirm that the data entered is complete for the selected period. The system will generate a preliminary tax estimation.'}
                        </p>
                    </div>
                    <Button size="lg" className="px-8 py-6 text-lg bg-slate-900 hover:bg-slate-800 transition-all font-medium" onClick={onCalculate}>
                        <Calculator className="w-5 h-5 mr-2" /> {t('wizard.summary.calculateTax') || 'Calculate Tax Obligations'}
                    </Button>
                </div>
            )}

            {/* SECTION 3: RESULTS (Conditional) */}
            {showResult && (
                <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500 pt-8 border-t">

                    {/* Tax Calculation Card - Enhanced Professional Design */}
                    <Card className="border-slate-200 shadow-lg overflow-hidden">
                        <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200 pb-5">
                            <div className="flex items-center justify-between flex-wrap gap-3">
                                <CardTitle className="text-xl font-bold text-slate-900">{t('wizard.summary.preliminaryTaxCalculation') || 'Preliminary Tax Calculation'}</CardTitle>
                                <div className="flex items-center gap-3">
                                    <div className="flex items-center gap-2">
                                        <Globe className="w-4 h-4 text-slate-500" />
                                        <CurrencySelector 
                                            value={displayCurrency}
                                            onChange={setDisplayCurrency}
                                            availableCurrencies={['EUR', 'BGN', 'UAH']}
                                        />
                                    </div>
                                    <Badge variant="outline" className="bg-white border-slate-300 text-slate-700">
                                        {t('wizard.summary.taxYear') || 'Tax Year'} {profile.taxYear}
                                    </Badge>
                                </div>
                            </div>
                            <p className="text-sm text-slate-600 mt-2">{t('wizard.summary.detailedBreakdown') || 'Detailed breakdown of your tax obligations'}</p>
                        </CardHeader>
                        <CardContent className="pt-6 pb-6">
                            {/* Income Section */}
                            <div className="mb-6 pb-6 border-b border-slate-200">
                                <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">{t('wizard.summary.incomeSummary') || 'Income Summary'}</h4>
                                <div className="space-y-2.5">
                                    <div className="flex justify-between items-center py-1.5">
                                        <span className="text-sm text-slate-600">{t('wizard.summary.totalGrossIncome') || 'Total Gross Income'}</span>
                                        <span className="font-mono font-semibold text-slate-900 text-base">
                                            {(() => {
                                                const { amount, currency } = formatAmount(calc.totalIncomeBGN);
                                                return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
                                            })()}
                                        </span>
                                    </div>
                                    {Object.keys(calc.currencyBreakdown).length > 0 && (
                                        <div className="mt-3 pt-3 border-t border-slate-100">
                                            <p className="text-xs text-slate-500 mb-2">{t('wizard.summary.byCurrency') || 'By Currency:'}</p>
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
                                    <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">Social Contributions</h4>
                                    <div className="space-y-2.5">
                                        {calc.socialSecurityBGN > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <div>
                                                    <span className="text-sm text-slate-600">Social Security (ДОО)</span>
                                                    <span className="text-xs text-slate-400 ml-2">13.18%</span>
                                                </div>
                                                <span className="font-mono text-sm text-red-600 font-medium">
                                                    {(() => {
                                                        const { amount, currency } = formatAmount(calc.socialSecurityBGN);
                                                        return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                        {calc.healthInsuranceBGN > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <div>
                                                    <span className="text-sm text-slate-600">Health Insurance (ЗО)</span>
                                                    <span className="text-xs text-slate-400 ml-2">3.2%</span>
                                                </div>
                                                <span className="font-mono text-sm text-red-600 font-medium">
                                                    {(() => {
                                                        const { amount, currency } = formatAmount(calc.healthInsuranceBGN);
                                                        return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Tax Calculation Section */}
                            <div className="mb-6">
                                <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">{t('wizard.summary.taxCalculationSection') || 'Tax Calculation'}</h4>
                                <div className="space-y-3">
                                    <div className="flex justify-between items-center py-2 bg-slate-50 rounded-md px-3">
                                        <span className="text-sm font-medium text-slate-700">{t('wizard.summary.taxableIncome') || 'Taxable Income'}</span>
                                        <span className="font-mono font-semibold text-slate-900">
                                            {(() => {
                                                const { amount, currency } = formatAmount(calc.totalTaxableIncomeBGN);
                                                return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
                                            })()}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center py-2">
                                        <div>
                                            <span className="text-sm text-slate-600">{t('wizard.summary.incomeTax') || 'Income Tax'}</span>
                                            <span className="text-xs text-slate-400 ml-2">10% flat rate</span>
                                        </div>
                                        <span className="font-mono text-sm font-medium text-slate-900">
                                            {(() => {
                                                const { amount, currency } = formatAmount(calc.estimatedTaxBGN);
                                                return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
                                            })()}
                                        </span>
                                    </div>
                                    {calc.taxPaidBGN > 0 ? (
                                        <div className="flex justify-between items-center py-2 bg-green-50 rounded-md px-3 border border-green-200">
                                            <span className="text-sm text-green-700 font-medium">{t('wizard.summary.taxAlreadyPaid') || 'Tax Already Paid/Withheld'}</span>
                                            <span className="font-mono text-sm font-semibold text-green-700">
                                                {(() => {
                                                    const { amount, currency } = formatAmount(calc.taxPaidBGN);
                                                    return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
                                                })()}
                                            </span>
                                        </div>
                                    ) : (
                                        <div className="flex justify-between items-center py-2 bg-yellow-50 rounded-md px-3 border border-yellow-200">
                                            <span className="text-sm text-yellow-700 font-medium">{t('wizard.summary.taxAlreadyPaid') || 'Tax Already Paid/Withheld'}</span>
                                            <span className="font-mono text-sm font-semibold text-yellow-700">
                                                0.00 {displayCurrency}
                                                <span className="text-xs ml-2 text-yellow-600">(не вказано)</span>
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Deductions Section */}
                            {calc.deductions && calc.deductions.total > 0 && (
                                <div className="mb-6 pb-6 border-b border-slate-200">
                                    <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">{t('wizard.summary.deductions') || 'Tax Deductions'}</h4>
                                    <div className="space-y-2.5">
                                        {calc.deductions.children > 0 && (
                                            <div className="space-y-1">
                                                <div className="flex justify-between items-center py-1.5">
                                                    <span className="text-sm text-slate-600">{t('wizard.summary.childrenDeduction') || 'Children Deduction (Base)'}</span>
                                                    <span className="font-mono text-sm text-slate-600 font-medium">
                                                        {(() => {
                                                            const { amount, currency } = formatAmount(calc.deductions.children);
                                                            return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                        })()}
                                                    </span>
                                                </div>
                                                {calc.deductions.childrenTaxSaved > 0 && (
                                                    <div className="flex justify-between items-center py-1 pl-4 border-l-2 border-green-300">
                                                        <span className="text-xs text-slate-500">{t('wizard.summary.childrenTaxSaved') || 'Tax Saved (10%)'}</span>
                                                        <span className="font-mono text-xs text-green-600 font-medium">
                                                            {(() => {
                                                                const { amount, currency } = formatAmount(calc.deductions.childrenTaxSaved);
                                                                return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                            })()}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                        {calc.deductions.disability > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">{t('wizard.summary.disabilityDeduction') || 'Disability Deduction'}</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    {(() => {
                                                        const { amount, currency } = formatAmount(calc.deductions.disability);
                                                        return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.mortgage > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">{t('wizard.summary.mortgageInterest') || 'Mortgage Interest'}</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    {(() => {
                                                        const { amount, currency } = formatAmount(calc.deductions.mortgage);
                                                        return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.education > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">{t('wizard.summary.educationExpenses') || 'Education Expenses'}</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    {(() => {
                                                        const { amount, currency } = formatAmount(calc.deductions.education);
                                                        return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.voluntary > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">{t('wizard.summary.voluntaryContributions') || 'Voluntary Contributions'}</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    {(() => {
                                                        const { amount, currency } = formatAmount(calc.deductions.voluntary);
                                                        return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.donations > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">{t('wizard.summary.charitableDonations') || 'Charitable Donations'}</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    {(() => {
                                                        const { amount, currency } = formatAmount(calc.deductions.donations);
                                                        return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                        {calc.deductions.renovation > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <span className="text-sm text-slate-600">{t('wizard.summary.homeRenovation') || 'Home Renovation'}</span>
                                                <span className="font-mono text-sm text-green-600 font-medium">
                                                    {(() => {
                                                        const { amount, currency } = formatAmount(calc.deductions.renovation);
                                                        return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex justify-between items-center py-2 bg-green-50 rounded-md px-3 mt-2 border border-green-200">
                                            <span className="text-sm font-semibold text-green-800">{t('wizard.summary.totalDeductions') || 'Total Deductions'}</span>
                                            <span className="font-mono text-base font-bold text-green-900">
                                                {(() => {
                                                    const { amount, currency } = formatAmount(calc.deductions.total);
                                                    return `-${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                })()}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Special Income Taxes */}
                            {(calc.dividendTax > 0 || calc.rentTax > 0) && (
                                <div className="mb-6 pb-6 border-b border-slate-200">
                                    <h4 className="text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wide">{t('wizard.summary.specialIncomeTaxes') || 'Special Income Taxes'}</h4>
                                    <div className="space-y-2.5">
                                        {calc.dividendTax > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <div>
                                                    <span className="text-sm text-slate-600">{t('wizard.summary.dividendTax') || 'Dividend Tax'}</span>
                                                    <span className="text-xs text-slate-400 ml-2">5% rate</span>
                                                </div>
                                                <span className="font-mono text-sm font-medium text-slate-900">
                                                    {(() => {
                                                        const { amount, currency } = formatAmount(calc.dividendTax);
                                                        return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                        {calc.rentTax > 0 && (
                                            <div className="flex justify-between items-center py-1.5">
                                                <div>
                                                    <span className="text-sm text-slate-600">{t('wizard.summary.rentTax') || 'Rent Tax'}</span>
                                                    <span className="text-xs text-slate-400 ml-2">10% after 10% deduction</span>
                                                </div>
                                                <span className="font-mono text-sm font-medium text-slate-900">
                                                    {(() => {
                                                        const { amount, currency } = formatAmount(calc.rentTax);
                                                        return `${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                                    })()}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Final Result - Enhanced */}
                            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white rounded-lg p-6 shadow-xl border border-slate-700">
                                <div className="text-center">
                                    <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold mb-2">{t('wizard.summary.estimatedTaxDue') || 'Estimated Tax Due'}</p>
                                    <div className="flex items-baseline justify-center gap-2">
                                        <p className="text-4xl font-bold tracking-tight">
                                            {(() => {
                                                const taxDue = calc.finalTaxDue !== undefined ? calc.finalTaxDue : (calc.remainingTaxBGN > 0 ? calc.remainingTaxBGN : 0);
                                                const { amount } = formatAmount(taxDue);
                                                return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                                            })()}
                                        </p>
                                        <span className="text-lg text-slate-300 font-medium">{displayCurrency}</span>
                                    </div>
                                    {calc.earlyFilingDiscount > 0 && (
                                        <p className="text-sm text-green-300 mt-2 font-medium">
                                            {(() => {
                                                const { amount, currency } = formatAmount(calc.earlyFilingDiscount);
                                                return `✓ ${t('wizard.summary.earlyFilingDiscount') || 'Early filing discount'}: -${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${currency}`;
                                            })()}
                                        </p>
                                    )}
                                    {(calc.finalTaxDue === 0 || calc.remainingTaxBGN === 0) && calc.earlyFilingDiscount === 0 && (
                                        <p className="text-sm text-green-300 mt-2 font-medium">✓ {t('wizard.summary.noAdditionalTaxDue') || 'No additional tax due'}</p>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Status & Obligations - Clean Professional Look */}
                    <div className="grid md:grid-cols-2 gap-6">
                        <Card className="border-slate-200 shadow-sm">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-base font-medium text-slate-600">{t('wizard.summary.taxResidencyStatus') || 'Tax Residency Status'}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-baseline gap-3">
                                    <span className="text-xl font-bold text-slate-900">
                                        {t(`wizard.summary.status.${residence.status}`) || (residence.status === 'RESIDENT' ? 'Tax Resident' : residence.status === 'NON_RESIDENT' ? 'Non-Resident' : 'Uncertain')}
                                    </span>
                                    <Badge variant="outline" className="font-normal text-slate-500 border-slate-300">{residence.confidence} {t('wizard.summary.confidence') || 'Confidence'}</Badge>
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
                                <CardTitle className="text-base font-medium text-slate-600">{t('wizard.summary.filingObligation') || 'Filing Obligation'}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-baseline gap-3">
                                    <span className="text-xl font-bold text-slate-900">
                                        {t(`wizard.summary.verdict.${obligations.verdict}`) || obligations.verdict.replace(/_/g, ' ')}
                                    </span>
                                </div>
                                <p className="text-sm text-slate-500 mt-3">
                                    {t('wizard.summary.filingObligationDescription') || 'Based on your inputs, you are required to submit an annual tax declaration.'}
                                </p>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="flex justify-center pt-6">
                        <p className="text-xs text-slate-400 max-w-md text-center">
                            {t('wizard.summary.disclaimer') || 'Disclaimer: This is an automated estimation for educational purposes. It does not constitute official tax advice. Please consult with a professional accountant for your final filing.'}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};
