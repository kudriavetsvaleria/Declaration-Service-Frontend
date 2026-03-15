import { ArrowRight, CircleCheck, FileText, Calculator, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useLanguage } from '../i18n/LanguageContext';

import { useNavigate } from 'react-router-dom';

export function HomePage() {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const onStartCalculation = () => navigate('/calculate');


  const steps = [
    {
      icon: FileText,
      title: t('home.step1Title'),
      description: t('home.step1Description'),
    },
    {
      icon: Calculator,
      title: t('home.step2Title'),
      description: t('home.step2Description'),
    },
    {
      icon: TrendingUp,
      title: t('home.step3Title'),
      description: t('home.step3Description'),
    },
  ];

  const benefits = [
    t('home.benefit1'),
    t('home.benefit2'),
    t('home.benefit3'),
    t('home.benefit4'),
    t('home.benefit5'),
    t('home.benefit6'),
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-8 lg:py-10">
      {/* Hero Section */}
      <div className="text-center mb-12 lg:mb-14 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/80 via-white to-indigo-50/70 p-8 md:p-10 lg:p-14 shadow-sm">
        <div className="inline-flex items-center rounded-full border border-blue-200 bg-white/80 px-3 py-1 text-sm font-medium text-blue-700 mb-5">
          EuroTax Helper
        </div>
        <h1 className="text-foreground text-4xl md:text-5xl lg:text-6xl font-bold mb-6 tracking-tight">
          {t('home.heroTitle')}
        </h1>
        <p className="text-muted-foreground text-lg md:text-xl max-w-3xl mx-auto mb-8">
          {t('home.heroDescription')}
        </p>
        <Button
          onClick={onStartCalculation}
          className="bg-primary hover:bg-primary/90 text-primary-foreground px-9 py-6 text-lg rounded-xl shadow-lg transition-all hover:translate-y-[-2px]"
        >
          {t('home.startButton')}
          <ArrowRight className="ml-2 w-5 h-5" />
        </Button>
      </div>

      {/* How It Works Section */}
      <div className="mb-14">
        <h2 className="text-center text-foreground text-3xl font-semibold mb-10">
          {t('home.howItWorks')}
        </h2>
        <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <Card key={index} className="p-7 lg:p-8 text-center hover:shadow-lg transition-all hover:-translate-y-1 bg-card border border-border min-h-[330px] flex flex-col justify-center">
                <div className="w-16 h-16 bg-accent rounded-full flex items-center justify-center mx-auto mb-6">
                  <Icon className="w-8 h-8 text-primary" />
                </div>
                <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center mx-auto mb-4 font-bold">
                  {index + 1}
                </div>
                <h3 className="text-card-foreground text-xl font-semibold mb-3">{step.title}</h3>
                <p className="text-muted-foreground leading-relaxed">
                  {step.description}
                </p>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Benefits Section */}
      <div className="bg-card rounded-2xl p-8 md:p-10 lg:p-12 shadow-sm border border-border">
        <h2 className="text-center text-foreground text-3xl font-semibold mb-12">
          {t('home.whyUse')}
        </h2>
        <div className="grid md:grid-cols-2 gap-x-12 gap-y-6 max-w-5xl mx-auto">
          {benefits.map((benefit, index) => (
            <div key={index} className="flex items-start space-x-3">
              <CircleCheck className="w-6 h-6 text-primary flex-shrink-0 mt-0.5" />
              <span className="text-card-foreground text-lg">{benefit}</span>
            </div>
          ))}
        </div>
      </div>

      {/* CTA Section */}
      <div className="text-center mt-14 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-10 lg:p-12 border border-blue-100">
        <h2 className="text-foreground text-3xl font-bold mb-4">
          {t('home.ctaTitle')}
        </h2>
        <p className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto">
          {t('home.ctaDescription')}
        </p>
        <Button
          onClick={onStartCalculation}
          size="lg"
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-lg px-8 py-6 shadow-md"
        >
          {t('home.ctaButton')}
          <ArrowRight className="ml-2 w-5 h-5" />
        </Button>
      </div>
    </div>
  );
}
