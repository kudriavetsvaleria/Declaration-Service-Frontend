import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext';

const COUNTRIES = [
  {
    code: 'PL', flag: '🇵🇱', name: 'Польща', tax: 'PIT', rate: '12% / 32%',
    color: '#f87171', rgb: '248,113,113',
    desc: 'Прогресивне оподаткування з можливістю спільної декларації з подружжям та широкими вирахуваннями.',
    facts: ['Вирахування на дітей до 1112 PLN/рік', 'Повернення через 45 днів після подачі', 'Подача онлайн через e-PIT до 30 квітня'],
  },
  {
    code: 'BG', flag: '🇧🇬', name: 'Болгарія', tax: 'DDFL', rate: 'Flat 10%',
    color: '#4ade80', rgb: '74,222,128',
    desc: 'Найнижча фіксована ставка в ЄС. Проста система без прогресивних шкал.',
    facts: ['Єдина ставка 10% на всі доходи', 'Перехід на EUR у 2026 році', 'Подача до 30 квітня'],
  },
  {
    code: 'DE', flag: '🇩🇪', name: 'Німеччина', tax: 'ESt', rate: '0 – 45%',
    color: '#fbbf24', rgb: '251,191,36',
    desc: 'Розгалужена система 6 податкових класів з урахуванням сімейного стану та кількості дітей.',
    facts: ['6 класів Steuerklasse', 'Солідарний збір 5.5% для вищих доходів', 'Подача до 31 липня'],
  },
  {
    code: 'ES', flag: '🇪🇸', name: 'Іспанія', tax: 'IRPF', rate: '19 – 47%',
    color: '#fb923c', rgb: '251,146,60',
    desc: 'Прогресивна шкала з регіональними відмінностями та широкими вирахуваннями для сімей.',
    facts: ['Ставки залежать від автономної громади', 'Режим Бекхема для нових резидентів', 'Подача квітень–червень'],
  },
  {
    code: 'FR', flag: '🇫🇷', name: 'Франція', tax: 'IR', rate: '0 – 45%',
    color: '#60a5fa', rgb: '96,165,250',
    desc: 'Сімейне оподаткування з quotient familial, що знижує ставку залежно від кількості членів сімʼї.',
    facts: ['Quotient familial для сімей з дітьми', '5 прогресивних ставок від 0% до 45%', 'Подача онлайн травень–червень'],
  },
  {
    code: 'UA', flag: '🇺🇦', name: 'Україна', tax: 'ПДФО', rate: 'Flat 18%',
    color: '#38bdf8', rgb: '56,189,248',
    desc: 'Фіксована ставка 18% + військовий збір 1.5%. Декларація обовʼязкова при доходах за кордоном.',
    facts: ['Додатково військовий збір 1.5%', 'Обовʼязково при закордонних доходах', 'Подача до 1 травня'],
  },
];

// Node positions — derived from SVG: center=(200,200) radius=160, viewBox=400x400
// angle = -90 + i*60 deg → pos% = coord/400*100
const NODE_POS = [
  [50,    10],   // PL  angle=-90°  x=200  y=40
  [84.5,  30],   // BG  angle=-30°  x=338  y=120
  [84.5,  70],   // DE  angle= 30°  x=338  y=280
  [50,    90],   // ES  angle= 90°  x=200  y=360
  [15.5,  70],   // FR  angle=150°  x=62   y=280
  [15.5,  30],   // UA  angle=210°  x=62   y=120
];

export function HomePage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const onStart = () => navigate('/calculate');
  const [selectedCode, setSelectedCode] = useState('PL');
  const [animating, setAnimating] = useState(false);
  const [rotation, setRotation] = useState(0);
  const selectedCodeRef = React.useRef('PL');
  selectedCodeRef.current = selectedCode;

  // Signal: comet travels along outer ring arc from current top node to clicked node
  const [signal, setSignal] = useState<{ color: string; delta: number; key: number } | null>(null);

  const selected = COUNTRIES.find(c => c.code === selectedCode)!;

  const handleSelect = (code: string) => {
    if (code === selectedCode) return;
    const oldIdx = COUNTRIES.findIndex(c => c.code === selectedCode);
    const newIdx = COUNTRIES.findIndex(c => c.code === code);
    let delta = (newIdx - oldIdx) * 60;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    setRotation(r => r - delta);
    setAnimating(true);
    setSignal({ color: COUNTRIES[newIdx].color, delta, key: Date.now() });
    setTimeout(() => {
      setSelectedCode(code);
      setAnimating(false);
      setSignal(null);
    }, 680);
  };

  // no auto-rotation

  return (
    <div className="ds-home">

      {/* ══ HERO ══ */}
      <section className="ds-hero">
        <div className="ds-hero-glow ds-hero-glow--1" />
        <div className="ds-hero-glow ds-hero-glow--2" />

        <div className="ds-hero-inner">
          {/* Left */}
          <div className="ds-hero-left">
            <h1 className="ds-hero-h1">
              {t('home.heroTitle').split(' ').slice(0, 3).join(' ')}<br />
              <span className="ds-hero-accent">{t('home.heroTitle').split(' ').slice(3).join(' ')}</span>
            </h1>

            <p className="ds-hero-sub">{t('home.heroDescription')}</p>

            <div className="ds-hero-ctas">
              <button className="ds-btn-primary" onClick={onStart}>
                {t('home.startButton')}
              </button>
              <button className="ds-btn-ghost" onClick={() => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' })}>
                {t('home.howItWorks')}
              </button>
            </div>
          </div>

          {/* Right — calculation card */}
          <div className="ds-hero-right">
            <div className="ds-calc-card">
              <div className="ds-calc-card-top">
                <div className="ds-calc-flag">🇵🇱</div>
                <div>
                  <div className="ds-calc-country">Poland · PIT · 2024</div>
                  <div className="ds-calc-status">
                    <span className="ds-status-dot" />
                    Calculation complete
                  </div>
                </div>
              </div>

              <div className="ds-calc-result">
                <div className="ds-calc-result-label">Estimated refund</div>
                <div className="ds-calc-result-amount">
                  <span className="ds-amount-num">4 820</span>
                  <span className="ds-amount-cur">PLN</span>
                </div>
                <div className="ds-calc-result-sub">≈ €1 120 at current rate</div>
              </div>

              <div className="ds-calc-rows">
                <div className="ds-calc-row">
                  <span>Annual income</span>
                  <span>62 400 PLN</span>
                </div>
                <div className="ds-calc-row">
                  <span>Tax withheld</span>
                  <span>11 232 PLN</span>
                </div>
                <div className="ds-calc-row ds-calc-row--highlight">
                  <span>Tax due</span>
                  <span>6 412 PLN</span>
                </div>
              </div>

              <button className="ds-calc-cta" onClick={onStart}>
                Start your calculation →
              </button>
            </div>

          </div>
        </div>
      </section>

      {/* ══ FEATURES ══ */}
      <section className="ds-features">
        <div className="ds-container">
          <div className="ds-feat ds-feat--blue">
            <div className="ds-feat-icon-wrap ds-feat-icon-wrap--blue">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
            </div>
            <span className="ds-feat-stat ds-feat-stat--blue">100% локально</span>
            <h3 className="ds-feat-title">{t('home.feat1Title')}</h3>
            <p className="ds-feat-desc">Усі розрахунки відбуваються прямо у вашому браузері — жодних серверів.</p>
            <ul className="ds-feat-list">
              <li>Без реєстрації та акаунту</li>
              <li>Дані не залишають пристрій</li>
              <li>Відкритий алгоритм розрахунку</li>
            </ul>
          </div>

          <div className="ds-feat ds-feat--indigo">
            <div className="ds-feat-icon-wrap ds-feat-icon-wrap--indigo">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
              </svg>
            </div>
            <span className="ds-feat-stat ds-feat-stat--indigo">≈ 10 хвилин</span>
            <h3 className="ds-feat-title">{t('home.feat2Title')}</h3>
            <p className="ds-feat-desc">Покроковий майстер з чіткими запитаннями — від старту до результату.</p>
            <ul className="ds-feat-list">
              <li>Підтримка всіх типів доходів</li>
              <li>Автоматичний підбір вирахувань</li>
              <li>Пояснення кожної суми простою мовою</li>
            </ul>
          </div>

          <div className="ds-feat ds-feat--violet">
            <div className="ds-feat-icon-wrap ds-feat-icon-wrap--violet">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <polyline points="9 15 11 17 15 13"/>
              </svg>
            </div>
            <span className="ds-feat-stat ds-feat-stat--violet">6 країн · 2024</span>
            <h3 className="ds-feat-title">{t('home.feat3Title')}</h3>
            <p className="ds-feat-desc">Ставки, пільги та правила оновлюються щороку для кожної країни.</p>
            <ul className="ds-feat-list">
              <li>Доходи в EUR, PLN, UAH та інших валютах</li>
              <li>Угоди про уникнення подвійного оподаткування</li>
              <li>Щорічне оновлення законодавства</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ══ COUNTRIES ══ */}
      <section className="ds-countries">
        <div className="ds-container">
          {/* Orbit layout */}
          <div className="ds-orbit-layout">

            {/* Left: static outer wrapper — holds dimensions, never rotates */}
            <div style={{ position: 'relative', width: '570px', height: '570px', flexShrink: 0 }}>

              {/* Rotating disc */}
              <div className="ds-orbit-wrap" style={{ transform: `rotate(${rotation}deg)`, position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                <svg className="ds-orbit-svg" viewBox="0 0 400 400" fill="none">

                  {/* Outer decorative ring */}
                  <circle cx="200" cy="200" r="176" stroke="rgba(255,255,255,0.05)" strokeWidth="0.6"/>
                  {/* Main outer ring */}
                  <circle cx="200" cy="200" r="160" stroke="rgba(255,255,255,0.18)" strokeWidth="1"/>
                  {/* Mid ring — subtle depth */}
                  <circle cx="200" cy="200" r="108" stroke="rgba(255,255,255,0.07)" strokeWidth="0.6" strokeDasharray="4 8"/>

                  {/* Major tick marks at node positions */}
                  {COUNTRIES.map((_, i) => {
                    const a = (-90 + i * 60) * (Math.PI / 180);
                    return (
                      <line key={'tick-major-' + i}
                        x1={200 + 153 * Math.cos(a)} y1={200 + 153 * Math.sin(a)}
                        x2={200 + 168 * Math.cos(a)} y2={200 + 168 * Math.sin(a)}
                        stroke="rgba(255,255,255,0.38)" strokeWidth="1.2"
                      />
                    );
                  })}
                  {/* Minor tick marks between nodes */}
                  {COUNTRIES.map((_, i) => {
                    const a = (-90 + i * 60 + 30) * (Math.PI / 180);
                    return (
                      <line key={'tick-minor-' + i}
                        x1={200 + 157 * Math.cos(a)} y1={200 + 157 * Math.sin(a)}
                        x2={200 + 164 * Math.cos(a)} y2={200 + 164 * Math.sin(a)}
                        stroke="rgba(255,255,255,0.18)" strokeWidth="0.8"
                      />
                    );
                  })}

                  {/* Radial spokes — from hub edge (r=52) to outer ring */}
                  {COUNTRIES.map((c, i) => {
                    const a = (-90 + i * 60) * (Math.PI / 180);
                    const isActive = c.code === selectedCode;
                    return (
                      <line key={c.code}
                        x1={200 + 52 * Math.cos(a)} y1={200 + 52 * Math.sin(a)}
                        x2={200 + 160 * Math.cos(a)} y2={200 + 160 * Math.sin(a)}
                        stroke={isActive ? 'rgba(255,255,255,0.60)' : 'rgba(255,255,255,0.09)'}
                        strokeWidth={isActive ? 1.2 : 0.6}
                      />
                    );
                  })}

                  {/* Dots on outer ring */}
                  {COUNTRIES.map((c, i) => {
                    const a = (-90 + i * 60) * (Math.PI / 180);
                    const isActive = c.code === selectedCode;
                    return (
                      <circle key={c.code + '-ring'}
                        cx={200 + 160 * Math.cos(a)} cy={200 + 160 * Math.sin(a)}
                        r={isActive ? 4 : 2.2}
                        fill={isActive ? '#ffffff' : 'rgba(255,255,255,0.30)'}
                      />
                    );
                  })}

                  {/* Dots on mid ring */}
                  {COUNTRIES.map((c, i) => {
                    const a = (-90 + i * 60) * (Math.PI / 180);
                    const isActive = c.code === selectedCode;
                    return (
                      <circle key={c.code + '-mid'}
                        cx={200 + 108 * Math.cos(a)} cy={200 + 108 * Math.sin(a)}
                        r={isActive ? 1.8 : 1.2}
                        fill={isActive ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.15)'}
                      />
                    );
                  })}

                </svg>

                {/* Node buttons */}
                {COUNTRIES.map((c, i) => {
                  const [lp, tp] = NODE_POS[i];
                  const isActive = c.code === selectedCode;
                  return (
                    <button
                      key={c.code}
                      className={`ds-orbit-node ${isActive ? 'ds-orbit-node--active' : ''}`}
                      style={{
                        left: `${lp}%`, top: `${tp}%`,
                        '--ncolor': c.color,
                        '--nrgb': c.rgb,
                      } as React.CSSProperties}
                      onClick={() => handleSelect(c.code)}
                      aria-label={c.name}
                    >
                      <span className="ds-orbit-node-code" style={{ transform: `rotate(${-rotation}deg)`, display: 'block', transition: 'transform 0.65s cubic-bezier(0.4,0,0.2,1)' }}>{c.code}</span>
                    </button>
                  );
                })}
              </div>

              {/* Signal arc overlay — static, not rotating */}
              {signal && (() => {
                const R = 228; // 160 * (570/400)
                const cx = 285, cy = 285;
                const fromRad = -Math.PI / 2;
                const toRad = (-90 + signal.delta) * Math.PI / 180;
                const x1 = cx + R * Math.cos(fromRad);
                const y1 = cy + R * Math.sin(fromRad);
                const x2 = cx + R * Math.cos(toRad);
                const y2 = cy + R * Math.sin(toRad);
                const largeArc = Math.abs(signal.delta) >= 180 ? 1 : 0;
                const sweep = signal.delta > 0 ? 1 : 0;
                const arcPath = `M ${x1},${y1} A ${R},${R},0,${largeArc},${sweep},${x2},${y2}`;
                return (
                  <svg key={signal.key}
                       style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 4 }}
                       viewBox="0 0 570 570" fill="none">
                    <defs>
                      <filter id="comet-glow" x="-200%" y="-200%" width="500%" height="500%">
                        <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur"/>
                        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                      </filter>
                    </defs>
                    <g filter="url(#comet-glow)">
                      {/* Outer soft glow orb — slightly behind */}
                      <circle r="7" fill={signal.color}>
                        <animateMotion dur="0.55s" rotate="auto" path={arcPath} begin="0.03s"/>
                        <animate attributeName="opacity" values="0;0.28;0.18;0" keyTimes="0;0.08;0.8;1" dur="0.55s" begin="0.03s"/>
                      </circle>
                      {/* Tail streak */}
                      <line x1="-22" y1="0" x2="-2" y2="0"
                            stroke={signal.color} strokeWidth="2.5" strokeLinecap="round">
                        <animateMotion dur="0.55s" rotate="auto" path={arcPath}/>
                        <animate attributeName="opacity" values="0;0.75;0.5;0" keyTimes="0;0.08;0.8;1" dur="0.55s"/>
                      </line>
                      {/* Main comet head */}
                      <circle r="4" fill={signal.color}>
                        <animateMotion dur="0.55s" rotate="auto" path={arcPath}/>
                        <animate attributeName="opacity" values="0;1;0.85;0" keyTimes="0;0.08;0.8;1" dur="0.55s"/>
                      </circle>
                    </g>
                  </svg>
                );
              })()}

              {/* Static center hub — lives OUTSIDE the rotating div, never moves */}
              <div style={{
                position: 'absolute', top: '50%', left: '50%',
                transform: 'translate(-50%, -50%)',
                zIndex: 3, pointerEvents: 'none',
              }}>
                {/* viewBox has 3px padding on each side so stroke (r=52.4) is never clipped */}
                <svg width="152" height="152" viewBox="145 145 110 110" fill="none">
                  <circle cx="200" cy="200" r="52" fill="rgba(6,14,28,0.98)" stroke="rgba(255,255,255,0.18)" strokeWidth="0.8"/>
                  <text x="200" y="196" textAnchor="middle" fill="rgba(241,245,249,0.28)" fontSize="5.5" fontWeight="700" letterSpacing="3">DECLARATION</text>
                  <text x="200" y="209" textAnchor="middle" fill="rgba(241,245,249,0.80)" fontSize="9.5" fontWeight="800" letterSpacing="2">SERVICE</text>
                </svg>
              </div>

            </div>

            {/* Info panel */}
            <div
              className={`ds-orbit-panel ${animating ? 'ds-orbit-panel--out' : 'ds-orbit-panel--in'}`}
              style={{ '--dcolor': selected.color, '--drgb': selected.rgb } as React.CSSProperties}
            >
              {/* Header — centered, no flag */}
              <div className="ds-opanel-head">
                <h3 className="ds-opanel-name">{selected.name}</h3>
                <span className="ds-opanel-tag-line">{selected.code} · Доступно</span>
              </div>

              {/* Description */}
              <p className="ds-opanel-desc">{selected.desc}</p>

              {/* Stats */}
              <div className="ds-opanel-stats">
                <div className="ds-opanel-stat ds-opanel-stat--accent">
                  <span className="ds-opanel-stat-label">Тип декларації</span>
                  <span className="ds-opanel-stat-value">{selected.tax}</span>
                </div>
                <div className="ds-opanel-stat">
                  <span className="ds-opanel-stat-label">Ставка податку</span>
                  <span className="ds-opanel-stat-value">{selected.rate}</span>
                </div>
              </div>

              {/* Facts */}
              <ul className="ds-opanel-facts">
                {selected.facts.map(f => <li key={f}>{f}</li>)}
              </ul>

              {/* CTA + dots stacked */}
              <div className="ds-opanel-bottom">
                <button className="ds-opanel-cta" onClick={onStart}>
                  Розпочати розрахунок ➤
                </button>
                <div className="ds-orbit-dots">
                  {COUNTRIES.map(c => (
                    <button
                      key={c.code}
                      className={`ds-orbit-dot-btn ${c.code === selectedCode ? 'ds-orbit-dot-btn--active' : ''}`}
                      style={{ '--dc': c.color } as React.CSSProperties}
                      onClick={() => handleSelect(c.code)}
                      aria-label={c.name}
                    />
                  ))}
                </div>
              </div>
            </div>

          </div>{/* /ds-orbit-layout */}
        </div>{/* /ds-container */}
      </section>

      {/* ══ HOW IT WORKS ══ */}
      <section className="ds-how" id="how">
        <div className="ds-container">
          <p className="ds-label">{t('home.stepsLabel')}</p>
          <h2 className="ds-section-title">{t('home.stepsTitle')}</h2>
          <div className="ds-steps">
            {[
              { n: '01', time: '~2 min', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>, title: t('home.step1Title'), desc: t('home.step1Description') },
              { n: '02', time: '~5 min', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>, title: t('home.step2Title'), desc: t('home.step2Description') },
              { n: '03', time: '~1 min', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>, title: t('home.step3Title'), desc: t('home.step3Description') },
            ].map(s => (
              <div key={s.n} className="ds-step">
                <div className="ds-step-header">
                  <div className="ds-step-num">{s.n}</div>
                  <span className="ds-step-time">{s.time}</span>
                </div>
                <div className="ds-step-icon-wrap">{s.icon}</div>
                <h3 className="ds-step-title">{s.title}</h3>
                <p className="ds-step-desc">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ CTA ══ */}
      <section className="ds-cta">
        <div className="ds-cta-glow" />
        <div className="ds-cta-inner">
          <h2 className="ds-cta-title">{t('home.ctaTitle')}</h2>
          <p className="ds-cta-sub">{t('home.ctaSub')}</p>
          <button className="ds-btn-primary ds-btn-lg" onClick={onStart}>
            {t('home.ctaButton')} →
          </button>
        </div>
      </section>

    </div>
  );
}
