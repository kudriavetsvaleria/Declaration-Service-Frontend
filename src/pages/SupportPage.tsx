import { BookOpen, ExternalLink, Globe, FileText, ArrowRight, Building2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useLanguage } from '../i18n/LanguageContext';

export function SupportPage() {
  const { t } = useLanguage();

  const officialLinks = [
    {
      title: t('resources.link1'),
      description: 'Official EU portal for taxation and customs information.',
      icon: Globe,
      url: 'https://taxation-customs.ec.europa.eu/index_en',
      color: 'bg-blue-100 text-blue-600',
      gradient: 'from-blue-500 to-blue-600',
    },
    {
      title: t('resources.link2'),
      description: 'Consular services and tax information for citizens abroad.',
      icon: Building2,
      url: 'https://mfa.gov.ua/consul/for-citizens',
      color: 'bg-yellow-100 text-yellow-600',
      gradient: 'from-yellow-400 to-yellow-500',
    },
    {
      title: 'Polish Tax Administration',
      description: 'Official website of the Ministry of Finance in Poland.',
      icon: ExternalLink,
      url: 'https://www.gov.pl/web/finance',
      color: 'bg-red-100 text-red-600',
      gradient: 'from-red-500 to-red-600',
    },
    {
      title: 'German Federal Ministry of Finance',
      description: 'Taxation information for residents in Germany.',
      icon: ExternalLink,
      url: 'https://www.bundesfinanzministerium.de/Web/EN/Home/home.html',
      color: 'bg-gray-100 text-gray-800',
      gradient: 'from-gray-700 to-gray-800',
    },
    {
      title: 'Czech Financial Administration',
      description: 'Tax portal for the Czech Republic.',
      icon: ExternalLink,
      url: 'https://www.financnisprava.cz/en/index',
      color: 'bg-blue-100 text-blue-800',
      gradient: 'from-blue-700 to-blue-900',
    },
  ];

  const articles = [
    {
      title: t('resources.guide1'),
      description: t('resources.guide1Desc'),
      readTime: 10,
      category: 'Crypto',
      gradient: 'from-purple-500 to-indigo-600',
      url: 'https://koinly.io/blog/crypto-tax-germany/', // Example specific link, using generic one for now or specific to major EU hub
    },
    {
      title: t('resources.guide2'),
      description: t('resources.guide2Desc'),
      readTime: 8,
      category: 'Residency',
      gradient: 'from-emerald-500 to-teal-600',
      url: 'https://europa.eu/youreurope/citizens/work/taxes/income-taxes-abroad/index_en.htm',
    },
    {
      title: t('resources.guide3'),
      description: t('resources.guide3Desc'),
      readTime: 12,
      category: 'General',
      gradient: 'from-orange-400 to-pink-500',
      url: 'https://taxation-customs.ec.europa.eu/taxation-1/double-taxation_en',
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50/40">
      {/* Hero Section */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-12 sm:py-14 text-center">
          <div className="inline-flex p-3 rounded-2xl bg-blue-50 text-blue-600 mb-8 transform hover:scale-110 transition-transform duration-300">
            <BookOpen className="w-8 h-8" />
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-6 tracking-tight">
            {t('resources.title')}
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
            {t('resources.description')}
          </p>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-12 lg:py-14 space-y-14 lg:space-y-16">
        {/* Official Sources */}
        <section>
          <div className="flex items-center space-x-3 mb-10">
            <div className="h-8 w-1 bg-blue-600 rounded-full"></div>
            <h2 className="text-2xl font-bold text-gray-900">
              {t('resources.officialSources')}
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {officialLinks.map((link, index) => {
              const Icon = link.icon;
              return (
                <a
                  key={index}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block h-full"
                >
                  <Card className="h-full p-6 hover:shadow-xl transition-all duration-300 border-gray-100 hover:border-blue-100 group-hover:-translate-y-1 relative overflow-hidden rounded-2xl">
                    <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${link.gradient} opacity-5 rounded-bl-full -mr-4 -mt-4 transition-opacity group-hover:opacity-10`} />

                    <div className="flex items-start space-x-4">
                      <div className={`w-12 h-12 ${link.color} rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300 shadow-sm`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-semibold text-gray-900 mb-1 group-hover:text-blue-600 transition-colors truncate pr-4">
                          {link.title}
                        </h3>
                        <p className="text-sm text-gray-500 line-clamp-2">
                          {link.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 flex items-center text-sm font-medium text-blue-600 opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-2 group-hover:translate-y-0">
                      Visit Website <ExternalLink className="w-4 h-4 ml-1" />
                    </div>
                  </Card>
                </a>
              );
            })}
          </div>
        </section>

        {/* Articles & Guides */}
        <section>
          <div className="flex items-center space-x-3 mb-10">
            <div className="h-8 w-1 bg-purple-600 rounded-full"></div>
            <h2 className="text-2xl font-bold text-gray-900">
              {t('resources.articles')}
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {articles.map((article, index) => (
              <a
                key={index}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block h-full"
              >
                <Card className="cursor-pointer hover:shadow-2xl transition-all duration-300 border-gray-100 overflow-hidden hover:-translate-y-2 h-full flex flex-col rounded-2xl">
                  <div className={`h-48 bg-gradient-to-br ${article.gradient} relative overflow-hidden`}>
                    <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-colors duration-500" />
                    <div className="absolute top-4 left-4">
                      <span className="px-3 py-1 bg-white/90 backdrop-blur-md text-xs font-semibold text-gray-800 rounded-full shadow-sm">
                        {article.category}
                      </span>
                    </div>
                    <div className="absolute bottom-4 right-4 transform translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                      <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-lg text-gray-900">
                        <ArrowRight className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center opacity-30 group-hover:scale-110 transition-transform duration-700">
                      <FileText className="w-24 h-24 text-white" />
                    </div>
                  </div>

                  <div className="p-6 flex-1 flex flex-col">
                    <h3 className="text-xl font-bold text-gray-900 mb-3 line-clamp-2 group-hover:text-purple-700 transition-colors">
                      {article.title}
                    </h3>
                    <p className="text-gray-600 mb-6 line-clamp-3 leading-relaxed flex-1">
                      {article.description}
                    </p>

                    <div className="flex items-center justify-between pt-4 border-t border-gray-50 mt-auto">
                      <span className="flex items-center text-sm text-gray-500 font-medium">
                        <BookOpen className="w-4 h-4 mr-2 text-gray-400" />
                        {article.readTime} {t('resources.readTime')}
                      </span>
                      <span className="text-sm font-semibold text-purple-600 group-hover:text-purple-700 transition-colors">
                        {t('resources.readMore')}
                      </span>
                    </div>
                  </div>
                </Card>
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
