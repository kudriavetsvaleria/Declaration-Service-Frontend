import { useState } from 'react';
import { Mail, MessageSquare, Send, Phone, Globe } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useLanguage } from '../i18n/LanguageContext';

export function SupportPage() {
  const { t } = useLanguage();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    // In a real application, this would send the form data to a backend
    setTimeout(() => {
      setFormData({ name: '', email: '', subject: '', message: '' });
      setSubmitted(false);
    }, 3000);
  };

  const resources = [
    t('support.resource1'),
    t('support.resource2'),
    t('support.resource3'),
    t('support.resource4'),
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="text-center mb-12">
        <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
          <MessageSquare className="w-8 h-8 text-blue-600" />
        </div>
        <h1 className="text-gray-900 mb-3">{t('support.title')}</h1>
        <p className="text-gray-600 max-w-2xl mx-auto">
          {t('support.description')}
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 mb-12">
        {/* Contact Form */}
        <Card className="p-8 bg-white border border-gray-100">
          <h2 className="text-gray-900 mb-6">{t('support.sendMessage')}</h2>
          
          {submitted ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <Send className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-gray-900 mb-2">{t('support.messageSent')}</h3>
              <p className="text-gray-600">
                {t('support.messageConfirmation')}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">{t('support.yourName')}</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder={t('support.enterName')}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">{t('support.emailAddress')}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder={t('support.emailPlaceholder')}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="subject">{t('support.subject')}</Label>
                <Input
                  id="subject"
                  type="text"
                  placeholder={t('support.subjectPlaceholder')}
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="message">{t('support.message')}</Label>
                <Textarea
                  id="message"
                  placeholder={t('support.messagePlaceholder')}
                  rows={5}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  required
                />
              </div>

              <Button 
                type="submit" 
                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Send className="w-4 h-4 mr-2" />
                {t('support.sendButton')}
              </Button>
            </form>
          )}
        </Card>

        {/* Contact Information */}
        <div className="space-y-6">
          <Card className="p-6 bg-white border border-gray-100">
            <h2 className="text-gray-900 mb-6">{t('support.otherWays')}</h2>
            
            <div className="space-y-4">
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Mail className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-gray-900">{t('support.email')}</p>
                  <p className="text-gray-600">support@eurotaxhelper.com</p>
                  <p className="text-gray-500 mt-1">{t('support.emailResponse')}</p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Phone className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-gray-900">{t('support.phoneSupport')}</p>
                  <p className="text-gray-600">+1 (555) 123-4567</p>
                  <p className="text-gray-500 mt-1">{t('support.phoneHours')}</p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Globe className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-gray-900">{t('support.onlineResources')}</p>
                  <p className="text-gray-600">{t('support.visitFAQ')}</p>
                  <p className="text-gray-500 mt-1">{t('support.faqDescription')}</p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-6 bg-blue-50 border border-blue-100">
            <h3 className="text-gray-900 mb-3">{t('support.importantNoticeTitle')}</h3>
            <p className="text-gray-700 mb-3">
              {t('support.importantNotice1')}
            </p>
            <p className="text-gray-700">
              {t('support.importantNotice2')}
            </p>
          </Card>

          <Card className="p-6 bg-white border border-gray-100">
            <h3 className="text-gray-900 mb-3">{t('support.usefulResources')}</h3>
            <ul className="space-y-2 text-gray-600">
              {resources.map((resource, index) => (
                <li key={index}>• {resource}</li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
