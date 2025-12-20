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
    <div className="max-w-6xl mx-auto px-4 py-12">
      {/* Hero Section */}
      <div className="text-center mb-16">
        <h1 className="text-foreground text-4xl md:text-5xl font-bold mb-6 tracking-tight">
          {t('home.heroTitle')}
        </h1>
        <p className="text-muted-foreground text-lg md:text-xl max-w-2xl mx-auto mb-8">
          {t('home.heroDescription')}
        </p>
        <Button
          onClick={onStartCalculation}
          className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 py-6 text-lg rounded-lg shadow-lg transition-all hover:translate-y-[-2px]"
        >
          {t('home.startButton')}
          <ArrowRight className="ml-2 w-5 h-5" />
        </Button>
      </div>

      {/* How It Works Section */}
      <div className="mb-16">
        <h2 className="text-center text-foreground text-3xl font-semibold mb-12">
          {t('home.howItWorks')}
        </h2>
        <div className="grid md:grid-cols-3 gap-8">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <Card key={index} className="p-8 text-center hover:shadow-lg transition-shadow bg-card border border-border">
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
      <div className="bg-card rounded-xl p-8 md:p-12 shadow-sm border border-border">
        <h2 className="text-center text-foreground text-3xl font-semibold mb-12">
          {t('home.whyUse')}
        </h2>
        <div className="grid md:grid-cols-2 gap-x-12 gap-y-6 max-w-4xl mx-auto">
          {benefits.map((benefit, index) => (
            <div key={index} className="flex items-start space-x-3">
              <CircleCheck className="w-6 h-6 text-primary flex-shrink-0 mt-0.5" />
              <span className="text-card-foreground text-lg">{benefit}</span>
            </div>
          ))}
        </div>
      </div>

      {/* CTA Section */}
      <div className="text-center mt-16 bg-accent/50 rounded-xl p-12 border border-border">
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
