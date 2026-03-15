import { CircleHelp } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Card } from '@/components/ui/card';
import { useLanguage } from '../i18n/LanguageContext';

export function FAQPage() {
  const { t } = useLanguage();

  const faqs = [
    { question: t('faq.q1'), answer: t('faq.a1') },
    { question: t('faq.q2'), answer: t('faq.a2') },
    { question: t('faq.q3'), answer: t('faq.a3') },
    { question: t('faq.q4'), answer: t('faq.a4') },
    { question: t('faq.q5'), answer: t('faq.a5') },
    { question: t('faq.q6'), answer: t('faq.a6') },
    { question: t('faq.q7'), answer: t('faq.a7') },
    { question: t('faq.q8'), answer: t('faq.a8') },
    { question: t('faq.q9'), answer: t('faq.a9') },
    { question: t('faq.q10'), answer: t('faq.a10') },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-4 lg:px-6 py-8 lg:py-10">
      <div className="text-center mb-10 lg:mb-12 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/80 via-white to-indigo-50/70 p-8 md:p-10">
        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CircleHelp className="w-8 h-8 text-blue-600" />
        </div>
        <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-3">{t('faq.title')}</h1>
        <p className="text-gray-600 text-lg max-w-3xl mx-auto">
          {t('faq.description')}
        </p>
      </div>

      <Card className="p-6 lg:p-8 bg-white border border-gray-100 shadow-sm rounded-2xl">
        <Accordion type="single" collapsible className="w-full">
          {faqs.map((faq, index) => (
            <AccordionItem key={index} value={`item-${index}`}>
              <AccordionTrigger className="text-left text-base lg:text-lg">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-gray-600 text-[15px] lg:text-base">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Card>

      <div className="mt-8 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-6 lg:p-7 text-center border border-blue-100">
        <h3 className="text-xl font-semibold text-gray-900 mb-2">{t('faq.stillHaveQuestions')}</h3>
        <p className="text-gray-600 mb-4">
          {t('faq.visitSupport')}
        </p>
      </div>
    </div>
  );
}
