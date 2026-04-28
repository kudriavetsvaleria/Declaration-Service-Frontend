import { CircleHelp } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { useLanguage } from '../i18n/LanguageContext';

const ACCENT_COLORS = ['#3b82f6', '#6366f1', '#8b5cf6', '#3b82f6', '#6366f1', '#8b5cf6'];

export function FAQPage() {
  const { t } = useLanguage();

  const categories = [
    { title: t('faq.c1'), start: 1, end: 5 },
    { title: t('faq.c2'), start: 6, end: 10 },
    { title: t('faq.c3'), start: 11, end: 15 },
    { title: t('faq.c4'), start: 16, end: 20 },
    { title: t('faq.c5'), start: 21, end: 25 },
    { title: t('faq.c6'), start: 26, end: 30 },
  ];

  return (
    <div className="dark" style={{ background: '#06101f', minHeight: '100vh' }}>

      {/* Hero */}
      <section style={{ position: 'relative', overflow: 'hidden', padding: '80px 0 56px' }}>
        <div className="ds-hero-glow ds-hero-glow--1" />
        <div className="ds-hero-glow ds-hero-glow--2" />
        <div className="ds-container" style={{ position: 'relative', zIndex: 2, textAlign: 'center' }}>
          <div style={{
            width: 64, height: 64,
            background: 'rgba(59,130,246,0.15)',
            border: '1px solid rgba(59,130,246,0.25)',
            borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 24px',
          }}>
            <CircleHelp style={{ width: 28, height: 28, color: '#60a5fa' }} />
          </div>
          <p className="ds-label" style={{ marginBottom: 14 }}>ДОВІДКА</p>
          <h1 style={{
            fontFamily: "'Inter', sans-serif",
            fontWeight: 800,
            fontSize: 'clamp(32px, 4vw, 52px)',
            lineHeight: 1.08,
            letterSpacing: '-0.03em',
            color: '#f1f5f9',
            margin: '0 0 20px',
          }}>
            {t('faq.title')}
          </h1>
          <p style={{
            fontSize: 17, color: 'rgba(241,245,249,0.50)',
            maxWidth: 600, margin: '0 auto', lineHeight: 1.7,
          }}>
            {t('faq.description')}
          </p>
        </div>
      </section>

      {/* Categories */}
      <div className="ds-container" style={{ paddingBottom: 80 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {categories.map((category, categoryIndex) => {
            const categoryFaqs = Array.from({ length: category.end - category.start + 1 }, (_, idx) => {
              const number = category.start + idx;
              return { number, question: t(`faq.q${number}`), answer: t(`faq.a${number}`) };
            });
            const accent = ACCENT_COLORS[categoryIndex % ACCENT_COLORS.length];

            return (
              <div
                key={category.title}
                style={{
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 20,
                  padding: '28px 32px',
                  backdropFilter: 'blur(8px)',
                  transition: 'border-color 0.22s',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                  <div style={{ width: 3, height: 22, background: accent, borderRadius: 2, flexShrink: 0 }} />
                  <h2 style={{ color: '#f1f5f9', fontSize: 16, fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
                    {category.title}
                  </h2>
                </div>

                <Accordion type="single" collapsible className="w-full">
                  {categoryFaqs.map((faq) => (
                    <AccordionItem
                      key={faq.number}
                      value={`cat-${categoryIndex}-item-${faq.number}`}
                      style={{ borderColor: 'rgba(255,255,255,0.07)' }}
                    >
                      <AccordionTrigger
                        className="text-left hover:no-underline py-4"
                        style={{ color: 'rgba(241,245,249,0.85)', fontSize: 15, fontWeight: 600 }}
                      >
                        {faq.question}
                      </AccordionTrigger>
                      <AccordionContent
                        style={{ color: 'rgba(148,163,184,0.80)', fontSize: 14.5, lineHeight: 1.7, paddingBottom: 16 }}
                      >
                        {faq.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            );
          })}
        </div>

        {/* Bottom CTA */}
        <div style={{
          marginTop: 48,
          background: 'rgba(37,99,235,0.08)',
          border: '1px solid rgba(37,99,235,0.20)',
          borderRadius: 20,
          padding: '40px 32px',
          textAlign: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{
            position: 'absolute', inset: 0,
            background: 'radial-gradient(ellipse 70% 80% at 50% 100%, rgba(37,99,235,0.18) 0%, transparent 65%)',
            pointerEvents: 'none',
          }} />
          <h3 style={{ color: '#f1f5f9', fontSize: 20, fontWeight: 800, marginBottom: 10, letterSpacing: '-0.02em', position: 'relative' }}>
            {t('faq.stillHaveQuestions')}
          </h3>
          <p style={{ color: 'rgba(241,245,249,0.45)', margin: 0, position: 'relative', fontSize: 15, lineHeight: 1.7 }}>
            {t('faq.visitSupport')}
          </p>
        </div>
      </div>

    </div>
  );
}
