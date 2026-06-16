import { BookOpen, ExternalLink, Globe, FileText, ArrowRight, Landmark } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../hooks/useTheme';
import { usePageTitle } from '../hooks/usePageTitle';

const COUNTRY_COLORS: Record<string, { accent: string; glow: string }> = {
  eu:       { accent: '#818cf8', glow: 'rgba(129,140,248,0.15)' },
  bg:       { accent: '#4ade80', glow: 'rgba(74,222,128,0.15)' },
  pl:       { accent: '#f87171', glow: 'rgba(248,113,113,0.15)' },
  de:       { accent: '#fbbf24', glow: 'rgba(251,191,36,0.15)' },
  es:       { accent: '#fb923c', glow: 'rgba(251,146,60,0.15)' },
  fr:       { accent: '#60a5fa', glow: 'rgba(96,165,250,0.15)' },
  ua:       { accent: '#38bdf8', glow: 'rgba(56,189,248,0.15)' },
  euCtz:    { accent: '#a78bfa', glow: 'rgba(167,139,250,0.15)' },
  vies:     { accent: '#67e8f9', glow: 'rgba(103,232,249,0.15)' },
  cz:       { accent: '#34d399', glow: 'rgba(52,211,153,0.15)' },
  oecd:     { accent: '#c084fc', glow: 'rgba(192,132,252,0.15)' },
  it:       { accent: '#f472b6', glow: 'rgba(244,114,182,0.15)' },
};

const ARTICLE_GRADIENTS = [
  'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)',
  'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
  'linear-gradient(135deg, #ea580c 0%, #db2777 100%)',
  'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
  'linear-gradient(135deg, #65a30d 0%, #059669 100%)',
  'linear-gradient(135deg, #0369a1 0%, #4338ca 100%)',
  'linear-gradient(135deg, #b45309 0%, #92400e 100%)',
  'linear-gradient(135deg, #1d4ed8 0%, #0e7490 100%)',
];

export function SupportPage() {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  usePageTitle(t('nav.support') || 'Ресурси');

  const officialLinks = [
    { key: 'eu',    title: t('resources.linkEU'),        description: t('resources.linkEUDesc'),        icon: Globe,    url: 'https://taxation-customs.ec.europa.eu/index_en',                                  colorKey: 'eu' },
    { key: 'bg',    title: t('resources.linkBG'),        description: t('resources.linkBGDesc'),        icon: Landmark, url: 'https://portal.nra.bg/',                                                                  colorKey: 'bg' },
    { key: 'pl',    title: t('resources.linkPL'),        description: t('resources.linkPLDesc'),        icon: Landmark, url: 'https://www.podatki.gov.pl/en/',                                                  colorKey: 'pl' },
    { key: 'de',    title: t('resources.linkDE'),        description: t('resources.linkDEDesc'),        icon: Landmark, url: 'https://www.bundesfinanzministerium.de/Web/EN/Home/home.html',                   colorKey: 'de' },
    { key: 'es',    title: t('resources.linkES'),        description: t('resources.linkESDesc'),        icon: Landmark, url: 'https://sede.agenciatributaria.gob.es/',                                         colorKey: 'es' },
    { key: 'fr',    title: t('resources.linkFR'),        description: t('resources.linkFRDesc'),        icon: Landmark, url: 'https://www.impots.gouv.fr/international-en',                                    colorKey: 'fr' },
    { key: 'ua',    title: t('resources.linkUA'),        description: t('resources.linkUADesc'),        icon: Landmark, url: 'https://tax.gov.ua/',                                                             colorKey: 'ua' },
    { key: 'euCtz', title: t('resources.linkEUCitizen'), description: t('resources.linkEUCitizenDesc'), icon: Globe,    url: 'https://europa.eu/youreurope/citizens/work/taxes/income-taxes-abroad/index_en.htm', colorKey: 'euCtz' },
    { key: 'vies',  title: t('resources.linkVIES'),      description: t('resources.linkVIESDesc'),      icon: Globe,    url: 'https://ec.europa.eu/taxation_customs/vies/',                                     colorKey: 'vies' },
    { key: 'cz',    title: t('resources.linkCZ'),         description: t('resources.linkCZDesc'),         icon: Landmark, url: 'https://financnisprava.gov.cz/en/index',                                            colorKey: 'cz' },
    { key: 'oecd',  title: t('resources.linkOECD'),       description: t('resources.linkOECDDesc'),       icon: Globe,    url: 'https://www.oecd.org/tax/',                                                         colorKey: 'oecd' },
    { key: 'it',    title: t('resources.linkIT'),         description: t('resources.linkITDesc'),         icon: Landmark, url: 'https://www.agenziaentrate.gov.it/portale/web/english',                             colorKey: 'it' },
  ];

  const articles = [
    { title: t('resources.guide1'), description: t('resources.guide1Desc'), readTime: 10, category: t('resources.catCrossBorder'), gradient: ARTICLE_GRADIENTS[0], url: 'https://europa.eu/youreurope/citizens/work/taxes/income-taxes-abroad/index_en.htm' },
    { title: t('resources.guide2'), description: t('resources.guide2Desc'), readTime: 8,  category: t('resources.catTreaties'),    gradient: ARTICLE_GRADIENTS[1], url: 'https://europa.eu/youreurope/citizens/work/taxes/double-taxation/index_en.htm' },
    { title: t('resources.guide3'), description: t('resources.guide3Desc'), readTime: 12, category: t('resources.catForms'),       gradient: ARTICLE_GRADIENTS[2], url: 'https://www.podatki.gov.pl/pit/' },
    { title: t('resources.guide4'), description: t('resources.guide4Desc'), readTime: 9,  category: t('resources.catForms'),       gradient: ARTICLE_GRADIENTS[3], url: 'https://www.impots.gouv.fr/international-en' },
    { title: t('resources.guide5'), description: t('resources.guide5Desc'), readTime: 7,  category: t('resources.catFiling'),      gradient: ARTICLE_GRADIENTS[4], url: 'https://sede.agenciatributaria.gob.es/' },
    { title: t('resources.guide6'), description: t('resources.guide6Desc'), readTime: 11, category: t('resources.catFiling'),      gradient: ARTICLE_GRADIENTS[5], url: 'https://portal.nra.bg/' },
    { title: t('resources.guide7'), description: t('resources.guide7Desc'), readTime: 8,  category: t('resources.catTax'),         gradient: ARTICLE_GRADIENTS[6], url: 'https://www.elster.de/eportal/start' },
    { title: t('resources.guide8'), description: t('resources.guide8Desc'), readTime: 6,  category: t('resources.catTreaties'),    gradient: ARTICLE_GRADIENTS[7], url: 'https://tax.gov.ua/diyalnist-/mizhnarodna-diyalnist/mizhnarodne-opodatkuvannya/' },
  ];

  return (
    <div style={{ background: isDark ? '#06101f' : '#ffffff', minHeight: '100vh' }}>

      {/* Hero */}
      <section style={{ position: 'relative', overflow: 'hidden', padding: '80px 0 64px' }}>
        <div className="ds-hero-glow ds-hero-glow--1" />
        <div className="ds-hero-glow ds-hero-glow--2" />
        <div className="ds-container" style={{ position: 'relative', zIndex: 2, textAlign: 'center' }}>
          <div style={{
            width: 64, height: 64,
            background: 'rgba(99,102,241,0.15)',
            border: '1px solid rgba(99,102,241,0.25)',
            borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 24px',
          }}>
            <BookOpen style={{ width: 28, height: 28, color: '#818cf8' }} />
          </div>
          <p className="ds-label" style={{ marginBottom: 14 }}>РЕСУРСИ</p>
          <h1 style={{
            fontFamily: "'Inter', sans-serif",
            fontWeight: 800,
            fontSize: 'clamp(32px, 4vw, 52px)',
            lineHeight: 1.08,
            letterSpacing: '-0.03em',
            color: isDark ? '#f1f5f9' : '#0f172a',
            margin: '0 0 20px',
          }}>
            {t('resources.title')}
          </h1>
          <p style={{ fontSize: 17, color: isDark ? 'rgba(241,245,249,0.50)' : 'rgba(15,23,42,0.55)', maxWidth: 600, margin: '0 auto', lineHeight: 1.7 }}>
            {t('resources.description')}
          </p>
        </div>
      </section>

      <div className="ds-container" style={{ paddingBottom: 80 }}>

        {/* Official Sources */}
        <section style={{ marginBottom: 64 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 32 }}>
            <div style={{ width: 3, height: 24, background: '#3b82f6', borderRadius: 2, flexShrink: 0 }} />
            <h2 style={{ color: isDark ? '#f1f5f9' : '#0f172a', fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
              {t('resources.officialSources')}
            </h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
            {officialLinks.map((link) => {
              const Icon = link.icon;
              const colors = COUNTRY_COLORS[link.colorKey];
              return (
                <a
                  key={link.key}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: 'none', display: 'flex', height: '100%' }}
                  className="group"
                >
                  <div style={{
                    background: isDark ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.02)',
                    border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
                    borderRadius: 16,
                    padding: '20px',
                    backdropFilter: 'blur(8px)',
                    transition: 'border-color 0.22s, transform 0.22s, box-shadow 0.22s',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 14,
                    position: 'relative',
                    overflow: 'hidden',
                    flex: 1,
                  }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-3px)';
                      (e.currentTarget as HTMLDivElement).style.borderColor = colors.accent + '44';
                      (e.currentTarget as HTMLDivElement).style.boxShadow = `0 12px 32px ${colors.glow}`;
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLDivElement).style.transform = '';
                      (e.currentTarget as HTMLDivElement).style.borderColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
                      (e.currentTarget as HTMLDivElement).style.boxShadow = '';
                    }}
                  >
                    <div style={{
                      width: 44, height: 44,
                      background: colors.glow,
                      border: `1px solid ${colors.accent}33`,
                      borderRadius: 12,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                      color: colors.accent,
                    }}>
                      <Icon style={{ width: 20, height: 20 }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                        <h3 style={{
                          color: isDark ? '#f1f5f9' : '#0f172a', fontSize: 14, fontWeight: 700, margin: 0, lineHeight: 1.3,
                          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                        }}>
                          {link.title}
                        </h3>
                        <ExternalLink style={{ width: 14, height: 14, color: isDark ? 'rgba(148,163,184,0.40)' : 'rgba(15,23,42,0.30)', flexShrink: 0, marginTop: 2 }} />
                      </div>
                      <p style={{
                        color: isDark ? 'rgba(148,163,184,0.65)' : 'rgba(15,23,42,0.50)', fontSize: 13, margin: 0, lineHeight: 1.55,
                        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                      }}>
                        {link.description}
                      </p>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </section>

        {/* Articles & Guides */}
        <section>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 32 }}>
            <div style={{ width: 3, height: 24, background: '#8b5cf6', borderRadius: 2, flexShrink: 0 }} />
            <h2 style={{ color: isDark ? '#f1f5f9' : '#0f172a', fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
              {t('resources.articles')}
            </h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
            {articles.map((article, index) => (
              <a
                key={index}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: 'none', display: 'flex', height: '100%' }}
              >
                <div
                  style={{
                    background: isDark ? 'rgba(255,255,255,0.035)' : '#ffffff',
                    border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
                    borderRadius: 20,
                    overflow: 'hidden',
                    backdropFilter: 'blur(8px)',
                    transition: 'transform 0.22s, border-color 0.22s, box-shadow 0.22s',
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                  }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-4px)';
                    (e.currentTarget as HTMLDivElement).style.borderColor = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.16)';
                    (e.currentTarget as HTMLDivElement).style.boxShadow = isDark ? '0 20px 48px rgba(0,0,0,0.35)' : '0 20px 48px rgba(0,0,0,0.10)';
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLDivElement).style.transform = '';
                    (e.currentTarget as HTMLDivElement).style.borderColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
                    (e.currentTarget as HTMLDivElement).style.boxShadow = '';
                  }}
                >
                  {/* Thumbnail */}
                  <div style={{
                    height: 160,
                    background: article.gradient,
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <FileText style={{ width: 72, height: 72, color: 'rgba(255,255,255,0.20)' }} />
                    <div style={{ position: 'absolute', top: 14, left: 14 }}>
                      <span style={{
                        padding: '4px 12px',
                        background: 'rgba(0,0,0,0.35)',
                        backdropFilter: 'blur(8px)',
                        color: 'rgba(255,255,255,0.90)',
                        fontSize: 11,
                        fontWeight: 700,
                        borderRadius: 100,
                        letterSpacing: '0.04em',
                      }}>
                        {article.category}
                      </span>
                    </div>
                    <div style={{ position: 'absolute', bottom: 14, right: 14 }}>
                      <div style={{
                        width: 36, height: 36,
                        background: 'rgba(255,255,255,0.15)',
                        borderRadius: '50%',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        <ArrowRight style={{ width: 18, height: 18, color: '#fff' }} />
                      </div>
                    </div>
                  </div>

                  {/* Content */}
                  <div style={{ padding: '20px 22px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <h3 style={{
                      color: isDark ? '#f1f5f9' : '#0f172a', fontSize: 16, fontWeight: 800,
                      margin: '0 0 10px', letterSpacing: '-0.02em', lineHeight: 1.35,
                    }}>
                      {article.title}
                    </h3>
                    <p style={{ color: isDark ? 'rgba(148,163,184,0.70)' : 'rgba(15,23,42,0.50)', fontSize: 13.5, lineHeight: 1.65, margin: '0 0 auto', flex: 1 }}>
                      {article.description}
                    </p>
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      marginTop: 16, paddingTop: 14,
                      borderTop: `1px solid ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)'}`,
                    }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: isDark ? 'rgba(148,163,184,0.55)' : 'rgba(15,23,42,0.45)', fontSize: 12 }}>
                        <BookOpen style={{ width: 13, height: 13 }} />
                        {article.readTime} {t('resources.readTime')}
                      </span>
                      <span style={{ color: '#818cf8', fontSize: 12, fontWeight: 700 }}>
                        {t('resources.readMore')}
                      </span>
                    </div>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
}
