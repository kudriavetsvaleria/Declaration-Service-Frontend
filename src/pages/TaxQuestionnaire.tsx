import { ArrowLeft, ArrowRight, CircleCheck, TrendingUp, CircleAlert, FileText, Upload, Save, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserProfile } from '@/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { useLanguage } from '../i18n/LanguageContext';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { userProfileSchema, UserProfileFormValues } from '@/lib/schemas';
import { toast } from 'sonner';

type TaxQuestionnaireProps = {
  initialData: UserProfile;
  onComplete: (data: UserProfile) => void;
};

type TaxResult = {
  estimatedTax: number;
  taxRate: number;
  netIncome: number;
  recommendations: string[];
};

export function TaxQuestionnaire({ initialData, onComplete }: TaxQuestionnaireProps) {
  const { t } = useLanguage();
  const [currentStep, setCurrentStep] = useState(1);
  const [showResults, setShowResults] = useState(false);
  const [taxResult, setTaxResult] = useState<TaxResult | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const form = useForm<UserProfileFormValues>({
    resolver: zodResolver(userProfileSchema),
    defaultValues: initialData,
    mode: "onChange",
  });

  const { watch, trigger, getValues } = form;

  // Persistence
  useEffect(() => {
    const subscription = watch((value) => {
      localStorage.setItem('tax_wizard_data', JSON.stringify(value));
    });
    return () => subscription.unsubscribe();
  }, [watch]);

  useEffect(() => {
    const saved = localStorage.getItem('tax_wizard_data');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        form.reset(parsed);
      } catch (e) {
        // ignore
      }
    }
  }, [form]);


  const totalSteps = 5;
  const progress = (currentStep / totalSteps) * 100;

  const countries = [
    { value: 'Germany', label: t('questionnaire.germany') },
    { value: 'Poland', label: t('questionnaire.poland') },
    { value: 'Czech Republic', label: t('questionnaire.czechRepublic') },
    { value: 'Netherlands', label: t('questionnaire.netherlands') },
    { value: 'France', label: t('questionnaire.france') },
    { value: 'Italy', label: t('questionnaire.italy') },
    { value: 'Spain', label: t('questionnaire.spain') },
    { value: 'Austria', label: t('questionnaire.austria') },
    { value: 'Belgium', label: t('questionnaire.belgium') },
    { value: 'Other EU Country', label: t('questionnaire.otherEU') },
  ];

  const incomeTypes = [
    { value: 'Employment Income', label: t('questionnaire.incomeEmployment') },
    { value: 'Self-Employment', label: t('questionnaire.incomeSelfEmployment') },
    { value: 'Freelance Work', label: t('questionnaire.incomeFreelance') },
    { value: 'Business Income', label: t('questionnaire.incomeBusiness') },
    { value: 'Mixed Income', label: t('questionnaire.incomeMixed') },
  ];

  const employmentStatuses = [
    { value: 'Full-time Employee', label: t('questionnaire.statusFullTime') },
    { value: 'Part-time Employee', label: t('questionnaire.statusPartTime') },
    { value: 'Self-employed', label: t('questionnaire.statusSelfEmployed') },
    { value: 'Freelancer', label: t('questionnaire.statusFreelancer') },
    { value: 'Contract Worker', label: t('questionnaire.statusContract') },
    { value: 'Unemployed', label: t('questionnaire.statusUnemployed') },
  ];

  const getTranslatedValue = (value: string, type: 'country' | 'income' | 'employment') => {
    if (type === 'country') {
      const country = countries.find(c => c.value === value);
      return country ? country.label : value;
    } else if (type === 'income') {
      const income = incomeTypes.find(i => i.value === value);
      return income ? income.label : value;
    } else if (type === 'employment') {
      const status = employmentStatuses.find(s => s.value === value);
      return status ? status.label : value;
    }
    return value;
  };

  const calculateTax = (data: UserProfileFormValues) => {
    const income = parseFloat(data.annualIncome) || 0;
    let taxRate = 0.20;
    if (income < 20000) taxRate = 0.15;
    else if (income > 50000) taxRate = 0.30;

    const estimatedTax = income * taxRate;
    const netIncome = income - estimatedTax;
    const recommendations = [];

    if (data.employmentStatus.includes('Self-employed') || data.employmentStatus.includes('Freelancer')) {
      recommendations.push(t('questionnaire.rec1'));
      recommendations.push(t('questionnaire.rec2'));
    }

    if (income > 50000) {
      recommendations.push(t('questionnaire.rec3'));
      recommendations.push(t('questionnaire.rec4'));
    }

    const countryVal = data.country || "Unknown";
    const translatedCountry = getTranslatedValue(countryVal, 'country');
    recommendations.push(t('questionnaire.rec5', { country: translatedCountry }));
    recommendations.push(t('questionnaire.rec6', { country: translatedCountry }));

    if (data.incomeType === 'Mixed Income') {
      recommendations.push(t('questionnaire.rec7'));
    }

    return { estimatedTax, taxRate, netIncome, recommendations };
  };

  const handleNext = async () => {
    let isValid = false;
    if (currentStep === 1) isValid = await trigger("country");
    if (currentStep === 2) isValid = await trigger("incomeType");
    if (currentStep === 3) isValid = await trigger("employmentStatus");
    if (currentStep === 4) isValid = await trigger("annualIncome");
    if (currentStep === 5) isValid = true;

    if (isValid) {
      if (currentStep === totalSteps) {
        setTaxResult(calculateTax(getValues()));
        setShowResults(true);
      } else {
        setCurrentStep(prev => prev + 1);
      }
    }
  };

  const handleBack = () => {
    if (showResults) setShowResults(false);
    else if (currentStep > 1) setCurrentStep(prev => prev - 1);
  };

  const handleSaveAndExit = () => {
    toast.success(t('common.saved') || "Draft saved successfully");
  };

  const handleComplete = () => {
    onComplete(getValues() as UserProfile);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === "application/pdf" && file.size <= 10 * 1024 * 1024) {
        setUploadedFile(file);
        toast.success(t('questionnaire.fileUploaded', undefined) || 'PDF uploaded successfully');
      } else {
        toast.error(t('questionnaire.fileInvalid', undefined) || 'Invalid file. PDF only, max 10MB');
      }
    }
  };

  if (showResults && taxResult) {
    const formData = getValues();
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 animate-in fade-in duration-500">
        <div className="mb-8">
          <Progress value={100} className="h-2" />
          <p className="text-center text-muted-foreground mt-2">{t('questionnaire.results')}</p>
        </div>

        <Card className="p-8 bg-card border border-border mb-6 shadow-sm">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <CircleCheck className="w-8 h-8 text-green-600" />
            </div>
            <h1 className="text-foreground text-2xl font-bold mb-2">{t('questionnaire.resultsTitle')}</h1>
            <p className="text-muted-foreground">
              {t('questionnaire.resultsDescription', { country: getTranslatedValue(formData.country, 'country') })}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <div className="bg-accent/50 rounded-lg p-6 text-center border border-border">
              <TrendingUp className="w-8 h-8 text-primary mx-auto mb-3" />
              <p className="text-muted-foreground mb-1">{t('questionnaire.annualIncome')}</p>
              <p className="text-foreground font-bold text-xl">
                €{parseInt(formData.annualIncome).toLocaleString()}
              </p>
            </div>

            <div className="bg-destructive/10 rounded-lg p-6 text-center border border-destructive/20">
              <CircleAlert className="w-8 h-8 text-destructive mx-auto mb-3" />
              <p className="text-muted-foreground mb-1">{t('questionnaire.estimatedTax')} ({(taxResult.taxRate * 100).toFixed(0)}%)</p>
              <p className="text-foreground font-bold text-xl">
                €{taxResult.estimatedTax.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </p>
            </div>

            <div className="bg-green-50 rounded-lg p-6 text-center border border-green-200">
              <CircleCheck className="w-8 h-8 text-green-600 mx-auto mb-3" />
              <p className="text-muted-foreground mb-1">{t('questionnaire.netIncome')}</p>
              <p className="text-foreground font-bold text-xl">
                €{taxResult.netIncome.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </p>
            </div>
          </div>

          <div className="bg-muted/30 rounded-lg p-6 mb-8 border border-border">
            <h3 className="text-foreground font-semibold mb-4 flex items-center">
              <FileText className="w-5 h-5 mr-2 text-muted-foreground" />
              {t('questionnaire.yourInformation')}
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              <div><p className="text-muted-foreground text-sm">{t('questionnaire.country')}</p><p className="font-medium">{getTranslatedValue(formData.country, 'country')}</p></div>
              <div><p className="text-muted-foreground text-sm">{t('questionnaire.incomeType')}</p><p className="font-medium">{getTranslatedValue(formData.incomeType, 'income')}</p></div>
              <div><p className="text-muted-foreground text-sm">{t('questionnaire.employmentStatus')}</p><p className="font-medium">{getTranslatedValue(formData.employmentStatus, 'employment')}</p></div>
              <div><p className="text-muted-foreground text-sm">{t('questionnaire.annualIncome')}</p><p className="font-medium">€{parseInt(formData.annualIncome).toLocaleString()}</p></div>
            </div>
          </div>

          <div className="flex space-x-3">
            <Button onClick={handleBack} variant="outline" className="flex-1">
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t('questionnaire.reviewAnswers')}
            </Button>
            <Button onClick={handleComplete} className="flex-1">
              {t('questionnaire.saveToProfile')}
              <CircleCheck className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const formData = getValues();

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Tax Calculator</h1>
          <p className="text-muted-foreground">Step {currentStep} of {totalSteps}</p>
        </div>
        <Button variant="ghost" onClick={handleSaveAndExit} className="text-muted-foreground">
          <Save className="w-4 h-4 mr-2" />
          Save & Exit
        </Button>
      </div>

      <div className="mb-8">
        <Progress value={progress} className="h-2" />
      </div>

      <Card className="p-8 bg-card border border-border shadow-sm">
        <Form {...form}>
          <form className="space-y-6">
            {currentStep === 1 && (
              <div className="space-y-6 animate-in slide-in-from-right duration-300">
                <div>
                  <h2 className="text-xl font-semibold mb-2">{t('questionnaire.step1Title')}</h2>
                  <p className="text-muted-foreground">{t('questionnaire.step1Description')}</p>
                </div>
                <FormField
                  control={form.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('questionnaire.step1Label')}</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t('questionnaire.step1Placeholder')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {countries.map((c) => (
                            <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-6 animate-in slide-in-from-right duration-300">
                <div>
                  <h2 className="text-xl font-semibold mb-2">{t('questionnaire.step2Title')}</h2>
                  <p className="text-muted-foreground">{t('questionnaire.step2Description')}</p>
                </div>
                <FormField
                  control={form.control}
                  name="incomeType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('questionnaire.step2Label')}</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t('questionnaire.step2Placeholder')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {incomeTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-2">
                  <FormLabel>Upload Income Proof (PDF)</FormLabel>
                  <div className="border-2 border-dashed border-input rounded-lg p-6 flex flex-col items-center justify-center text-center hover:bg-accent/50 transition-colors">
                    <Upload className="w-8 h-8 text-muted-foreground mb-3" />
                    <p className="text-sm text-muted-foreground mb-2">Drag & drop or click to upload</p>
                    <p className="text-xs text-muted-foreground mb-4">PDF up to 10MB</p>
                    {uploadedFile ? (
                      <div className="flex items-center space-x-2 bg-accent px-3 py-1 rounded-full">
                        <span className="text-sm font-medium">{uploadedFile.name}</span>
                        <Button size="icon" variant="ghost" className="h-4 w-4" onClick={() => setUploadedFile(null)}>
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ) : (
                      <Input
                        id="file-upload"
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        onChange={handleFileChange}
                      />
                    )}
                    {!uploadedFile && (
                      <Button type="button" variant="secondary" onClick={() => document.getElementById('file-upload')?.click()}>
                        Choose File
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-6 animate-in slide-in-from-right duration-300">
                <div>
                  <h2 className="text-xl font-semibold mb-2">{t('questionnaire.step3Title')}</h2>
                  <p className="text-muted-foreground">{t('questionnaire.step3Description')}</p>
                </div>
                <FormField
                  control={form.control}
                  name="employmentStatus"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('questionnaire.step3Label')}</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t('questionnaire.step3Placeholder')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {employmentStatuses.map((s) => (
                            <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {currentStep === 4 && (
              <div className="space-y-6 animate-in slide-in-from-right duration-300">
                <div>
                  <h2 className="text-xl font-semibold mb-2">{t('questionnaire.step4Title')}</h2>
                  <p className="text-muted-foreground">{t('questionnaire.step4Description')}</p>
                </div>
                <FormField
                  control={form.control}
                  name="annualIncome"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('questionnaire.step4Label')}</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="e.g. 50000" {...field} />
                      </FormControl>
                      <FormDescription>{t('questionnaire.step4Help')}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {/* Step 5: Review */}
            {currentStep === 5 && (
              <div className="space-y-6 animate-in slide-in-from-right duration-300">
                <div>
                  <h2 className="text-xl font-semibold mb-2">{t('questionnaire.reviewTitle') || 'Review Your Answers'}</h2>
                  <p className="text-muted-foreground">{t('questionnaire.reviewDescription') || 'Please review your information before submitting.'}</p>
                </div>

                <div className="bg-muted/30 rounded-lg p-6 border border-border space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">{t('questionnaire.country')}</p>
                      <p className="font-medium">{getTranslatedValue(formData.country, 'country')}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">{t('questionnaire.incomeType')}</p>
                      <p className="font-medium">{getTranslatedValue(formData.incomeType, 'income')}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">{t('questionnaire.employmentStatus')}</p>
                      <p className="font-medium">{getTranslatedValue(formData.employmentStatus, 'employment')}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">{t('questionnaire.annualIncome')}</p>
                      <p className="font-medium">€{parseInt(formData.annualIncome || "0").toLocaleString()}</p>
                    </div>
                    {uploadedFile && (
                      <div className="col-span-2">
                        <p className="text-sm text-muted-foreground">Attached Document</p>
                        <div className="flex items-center space-x-2 mt-1">
                          <FileText className="w-4 h-4 text-blue-500" />
                          <span className="text-sm font-medium">{uploadedFile.name}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2 bg-yellow-50 text-yellow-800 p-4 rounded-md text-sm border border-yellow-200">
                  <CircleAlert className="w-5 h-5 flex-shrink-0" />
                  <p>By proceeding, you confirm that the information provided is accurate.</p>
                </div>
              </div>
            )}

            <div className="flex space-x-3 mt-8 pt-8 border-t border-border">
              <Button type="button" variant="outline" onClick={handleBack} disabled={currentStep === 1} className="flex-1">
                <ArrowLeft className="w-4 h-4 mr-2" />
                {t('questionnaire.back')}
              </Button>
              <Button type="button" onClick={handleNext} className="flex-1">
                {currentStep === totalSteps ? t('questionnaire.calculate') : t('questionnaire.next')}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </form>
        </Form>
      </Card>
    </div>
  );
}
