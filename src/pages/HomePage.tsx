import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext';

// ── Comet signal animated with rAF (avoids SMIL reliability issues in React) ──
const SignalComet: React.FC<{
  color: string; fromAngle: number; toAngle: number; delta: number; sigKey: number;
}> = ({ color, fromAngle, toAngle, delta, sigKey }) => {
  const dotRef  = useRef<SVGCircleElement>(null);
  const tailRef = useRef<SVGLineElement>(null);
  const haloRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const DUR = 620;
    const start = performance.now();
    let raf: number;

    const tick = (now: number) => {
      const t    = Math.min((now - start) / DUR, 1);
      // ease-in-out quad
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

      // Position on the circle (disc-space: cx=200, cy=200, r=160)
      const angle = (fromAngle + delta * ease) * (Math.PI / 180);
      const cx = 200 + 160 * Math.cos(angle);
      const cy = 200 + 160 * Math.sin(angle);

      // Tangent in the direction of motion
      const dir = delta >= 0 ? 1 : -1;
      const tx  = -Math.sin(angle) * dir;
      const ty  =  Math.cos(angle) * dir;

      // Opacity envelope: fade in first 8%, hold, fade out last 15%
      const opacity = t < 0.08 ? t / 0.08
                    : t > 0.85 ? (1 - t) / 0.15
                    : 1;

      if (dotRef.current) {
        dotRef.current.setAttribute('cx', String(cx));
        dotRef.current.setAttribute('cy', String(cy));
        dotRef.current.setAttribute('opacity', String(opacity));
      }
      if (tailRef.current) {
        const len = 26 * Math.min(t / 0.1, 1); // tail grows in at start
        tailRef.current.setAttribute('x1', String(cx - tx * len));
        tailRef.current.setAttribute('y1', String(cy - ty * len));
        tailRef.current.setAttribute('x2', String(cx - tx * 2));
        tailRef.current.setAttribute('y2', String(cy - ty * 2));
        tailRef.current.setAttribute('opacity', String(opacity * 0.78));
      }
      if (haloRef.current) {
        haloRef.current.setAttribute('cx', String(cx));
        haloRef.current.setAttribute('cy', String(cy));
        haloRef.current.setAttribute('opacity', String(opacity * 0.24));
      }

      if (t < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sigKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <g>
      <circle ref={haloRef} r="10"  fill={color} filter="url(#sig-glow)" opacity="0" />
      <line   ref={tailRef} stroke={color} strokeWidth="2.8" strokeLinecap="round"
              opacity="0" x1="200" y1="200" x2="200" y2="200" />
      <circle ref={dotRef}  r="4.2" fill={color} filter="url(#sig-glow)" opacity="0" />
    </g>
  );
};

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

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

const HERO_CARDS = [
  { flag: '🇵🇱', country: 'Poland',   tax: 'PIT',  currency: 'PLN', eurRate: 0.232,
    refund: 4820,  income: 62400,  withheld: 11232, due: 6412  },
  { flag: '🇩🇪', country: 'Germany',  tax: 'ESt',  currency: 'EUR', eurRate: 1,
    refund: 1740,  income: 48000,  withheld: 13200, due: 11460 },
  { flag: '🇫🇷', country: 'France',   tax: 'IR',   currency: 'EUR', eurRate: 1,
    refund: 850,   income: 43000,  withheld: 9460,  due: 8610  },
  { flag: '🇪🇸', country: 'Spain',    tax: 'IRPF', currency: 'EUR', eurRate: 1,
    refund: 540,   income: 36000,  withheld: 7560,  due: 7020  },
  { flag: '🇧🇬', country: 'Bulgaria', tax: 'DDFL', currency: 'BGN', eurRate: 0.511,
    refund: 220,   income: 22000,  withheld: 2420,  due: 2200  },
  { flag: '🇺🇦', country: 'Ukraine',  tax: 'ПДФО', currency: 'UAH', eurRate: 0.022,
    refund: 5040,  income: 280000, withheld: 55440, due: 50400 },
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

  // Signal: dashed arc travels in disc-space from old node to new node (rotates with disc → lands exactly on target)
  const [signal, setSignal] = useState<{ color: string; fromAngle: number; toAngle: number; delta: number; key: number } | null>(null);
  // Glow: newly-selected node pulses its country colour for ~1 s
  const [glowCode, setGlowCode] = useState<string | null>(null);
  // Pending: code being navigated TO — used to animate spoke fade-in/out
  const [pendingCode, setPendingCode] = useState<string | null>(null);

  const selected = COUNTRIES.find(c => c.code === selectedCode)!;

  const [cardIdx,     setCardIdx]     = useState(0);
  const [cardVisible, setCardVisible] = useState(true);

  useEffect(() => {
    const id = setInterval(() => {
      setCardVisible(false);
      setTimeout(() => {
        setCardIdx(i => (i + 1) % HERO_CARDS.length);
        setCardVisible(true);
      }, 320);
    }, 3800);
    return () => clearInterval(id);
  }, []);

  const card = HERO_CARDS[cardIdx];

  const handleSelect = (code: string) => {
    if (code === selectedCode || animating) return;
    const oldIdx = COUNTRIES.findIndex(c => c.code === selectedCode);
    const newIdx = COUNTRIES.findIndex(c => c.code === code);
    let delta = (newIdx - oldIdx) * 60;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    setRotation(r => r - delta);
    setAnimating(true);
    setGlowCode(code);
    setPendingCode(code);
    setSignal({
      color: COUNTRIES[newIdx].color,
      fromAngle: -90 + oldIdx * 60,   // disc-angle of currently-selected node
      toAngle:   -90 + newIdx * 60,   // disc-angle of destination node
      delta,
      key: Date.now(),
    });
    setTimeout(() => {
      setSelectedCode(code);
      setAnimating(false);
      setSignal(null);
      setPendingCode(null);
    }, 680);
    setTimeout(() => setGlowCode(null), 2200);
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

          {/* Right — calculation card (auto-cycles through all countries) */}
          <div className="ds-hero-right">
            <div className="ds-calc-card" style={{ opacity: cardVisible ? 1 : 0, transition: 'opacity 0.32s ease' }}>
              <div className="ds-calc-card-top">
                <div className="ds-calc-flag">{card.flag}</div>
                <div>
                  <div className="ds-calc-country">{card.country} · {card.tax} · 2024</div>
                  <div className="ds-calc-status">
                    <span className="ds-status-dot" />
                    Calculation complete
                  </div>
                </div>
              </div>

              <div className="ds-calc-result">
                <div className="ds-calc-result-label">Estimated refund</div>
                <div className="ds-calc-result-amount">
                  <span className="ds-amount-num">{fmt(card.refund)}</span>
                  <span className="ds-amount-cur">{card.currency}</span>
                </div>
                <div className="ds-calc-result-sub">
                  ≈ €{fmt(Math.round(card.refund * card.eurRate))} at current rate
                </div>
              </div>

              <div className="ds-calc-rows">
                <div className="ds-calc-row">
                  <span>Annual income</span>
                  <span>{fmt(card.income)} {card.currency}</span>
                </div>
                <div className="ds-calc-row">
                  <span>Tax withheld</span>
                  <span>{fmt(card.withheld)} {card.currency}</span>
                </div>
                <div className="ds-calc-row ds-calc-row--highlight">
                  <span>Tax due</span>
                  <span>{fmt(card.due)} {card.currency}</span>
                </div>
              </div>

              {/* Country indicator dots */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 20 }}>
                {HERO_CARDS.map((_, i) => (
                  <button key={i} onClick={() => { setCardVisible(false); setTimeout(() => { setCardIdx(i); setCardVisible(true); }, 320); }}
                    style={{ width: i === cardIdx ? 20 : 7, height: 7, borderRadius: 4, border: 'none', cursor: 'pointer',
                      background: i === cardIdx ? '#3b82f6' : 'rgba(255,255,255,0.18)',
                      padding: 0, transition: 'all 0.3s ease' }} />
                ))}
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
                  <defs>
                    <filter id="sig-glow" x="-150%" y="-150%" width="400%" height="400%">
                      <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur"/>
                      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                    </filter>
                  </defs>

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
                    // During animation: incoming spoke lights up, outgoing fades down
                    const spokeOpacity = pendingCode
                      ? (c.code === pendingCode ? 0.60 : c.code === selectedCode ? 0.09 : 0.09)
                      : (c.code === selectedCode ? 0.60 : 0.09);
                    const spokeWidth = pendingCode
                      ? (c.code === pendingCode ? 1.2 : c.code === selectedCode ? 0.6 : 0.6)
                      : (c.code === selectedCode ? 1.2 : 0.6);
                    return (
                      <line key={c.code}
                        x1={200 + 52  * Math.cos(a)} y1={200 + 52  * Math.sin(a)}
                        x2={200 + 160 * Math.cos(a)} y2={200 + 160 * Math.sin(a)}
                        stroke="#ffffff"
                        style={{
                          strokeOpacity: spokeOpacity,
                          strokeWidth:   spokeWidth,
                          transition: 'stroke-opacity 0.65s cubic-bezier(0.4,0,0.2,1), stroke-width 0.65s cubic-bezier(0.4,0,0.2,1)',
                        }}
                      />
                    );
                  })}

                  {/* Dots on outer ring */}
                  {COUNTRIES.map((c, i) => {
                    const a = (-90 + i * 60) * (Math.PI / 180);
                    const lit = pendingCode
                      ? c.code === pendingCode
                      : c.code === selectedCode;
                    return (
                      <circle key={c.code + '-ring'}
                        cx={200 + 160 * Math.cos(a)} cy={200 + 160 * Math.sin(a)}
                        r={lit ? 4 : 2.2}
                        fill="#ffffff"
                        style={{
                          fillOpacity: lit ? 1 : 0.30,
                          transition: 'fill-opacity 0.65s cubic-bezier(0.4,0,0.2,1)',
                        }}
                      />
                    );
                  })}

                  {/* Dots on mid ring */}
                  {COUNTRIES.map((c, i) => {
                    const a = (-90 + i * 60) * (Math.PI / 180);
                    const lit = pendingCode ? c.code === pendingCode : c.code === selectedCode;
                    return (
                      <circle key={c.code + '-mid'}
                        cx={200 + 108 * Math.cos(a)} cy={200 + 108 * Math.sin(a)}
                        r={lit ? 1.8 : 1.2}
                        fill="#ffffff"
                        style={{
                          fillOpacity: lit ? 0.55 : 0.15,
                          transition: 'fill-opacity 0.65s cubic-bezier(0.4,0,0.2,1)',
                        }}
                      />
                    );
                  })}

                  {/* Signal comet — rAF-animated, disc-space coords → lands exactly on target */}
                  {signal && (
                    <SignalComet
                      key={signal.key}
                      color={signal.color}
                      fromAngle={signal.fromAngle}
                      toAngle={signal.toAngle}
                      delta={signal.delta}
                      sigKey={signal.key}
                    />
                  )}

                </svg>

                {/* Node buttons */}
                {COUNTRIES.map((c, i) => {
                  const [lp, tp] = NODE_POS[i];
                  const isActive = c.code === selectedCode;
                  return (
                    <button
                      key={c.code}
                      className={`ds-orbit-node ${isActive ? 'ds-orbit-node--active' : ''} ${c.code === glowCode ? 'ds-orbit-node--glow' : ''}`}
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

          {/* heading */}
          <div style={{ textAlign: 'center', marginBottom: 80 }}>
            <p className="ds-label" style={{ color: 'rgba(96,165,250,0.55)', marginBottom: 14, letterSpacing: '0.14em' }}>ЯК ЦЕ ПРАЦЮЄ</p>
            <h2 style={{ fontFamily: "'Inter',sans-serif", fontWeight: 900, fontSize: 'clamp(28px,3.2vw,46px)', color: '#f1f5f9', letterSpacing: '-0.03em', lineHeight: 1.1, margin: 0 }}>
              Від нуля до результату&nbsp;
              <span style={{ background: 'linear-gradient(90deg,#3b82f6,#818cf8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>за 10 хвилин</span>
            </h2>
          </div>

          {/* step cards */}
          <div className="ds-steps-grid">

            {/* ── CARD 1 ── */}
            <div className="ds-step-card ds-step-card--blue">
              <div className="ds-step-card-art">
                <div className="ds-step-art-ring ds-step-art-ring--1" />
                <div className="ds-step-art-ring ds-step-art-ring--2" />
                <div className="ds-step-art-icon">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="2" y1="12" x2="22" y2="12"/>
                    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                  </svg>
                </div>
                <span className="ds-step-art-num">01</span>
              </div>
              <div className="ds-step-card-body">
                <h3 className="ds-step-card-title">Оберіть країну та рік</h3>
                <p className="ds-step-card-desc">Вкажіть, де ви проживали у звітному році. Сервіс підтримує 6 країн з актуальними ставками.</p>
                <ul className="ds-step-tags">
                  <li>🇵🇱 Польща</li>
                  <li>🇧🇬 Болгарія</li>
                  <li>🇩🇪 Німеччина</li>
                  <li>🇪🇸 Іспанія</li>
                  <li>🇫🇷 Франція</li>
                  <li>🇺🇦 Україна</li>
                </ul>
                <div className="ds-step-card-footer">
                  <span className="ds-step-pill ds-step-pill--blue">Резидент / нерезидент</span>
                  <span className="ds-step-pill ds-step-pill--blue">Вибір року</span>
                </div>
              </div>
            </div>

            {/* ── connector ── */}
            <div className="ds-steps-connector">
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                <circle cx="20" cy="20" r="19" stroke="rgba(99,102,241,0.2)" strokeWidth="1"/>
                <path d="M13 20 H27 M22 14 L28 20 L22 26" stroke="rgba(99,102,241,0.7)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>

            {/* ── CARD 2 ── */}
            <div className="ds-step-card ds-step-card--indigo">
              <div className="ds-step-card-art">
                <div className="ds-step-art-ring ds-step-art-ring--1" />
                <div className="ds-step-art-ring ds-step-art-ring--2" />
                <div className="ds-step-art-icon">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                    <line x1="8" y1="13" x2="16" y2="13"/>
                    <line x1="8" y1="17" x2="13" y2="17"/>
                  </svg>
                </div>
                <span className="ds-step-art-num">02</span>
              </div>
              <div className="ds-step-card-body">
                <h3 className="ds-step-card-title">Введіть доходи та витрати</h3>
                <p className="ds-step-card-desc">Покрокові запитання відображають лише ті поля, що стосуються саме вашої ситуації.</p>
                <ul className="ds-step-card-list">
                  <li>Зарплата, підприємництво, оренда</li>
                  <li>Соціальні внески та пільги</li>
                  <li>Угоди про уникнення подвійного оподаткування</li>
                </ul>
                <div className="ds-step-card-footer">
                  <span className="ds-step-pill ds-step-pill--indigo">Автозаповнення</span>
                  <span className="ds-step-pill ds-step-pill--indigo">Підказки</span>
                </div>
              </div>
            </div>

            {/* ── connector ── */}
            <div className="ds-steps-connector">
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                <circle cx="20" cy="20" r="19" stroke="rgba(52,211,153,0.2)" strokeWidth="1"/>
                <path d="M13 20 H27 M22 14 L28 20 L22 26" stroke="rgba(52,211,153,0.7)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>

            {/* ── CARD 3 ── */}
            <div className="ds-step-card ds-step-card--green">
              <div className="ds-step-card-art">
                <div className="ds-step-art-ring ds-step-art-ring--1" />
                <div className="ds-step-art-ring ds-step-art-ring--2" />
                <div className="ds-step-art-icon">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                    <polyline points="22 4 12 14.01 9 11.01"/>
                  </svg>
                </div>
                <span className="ds-step-art-num">03</span>
              </div>
              <div className="ds-step-card-body">
                <h3 className="ds-step-card-title">Отримайте точний результат</h3>
                <p className="ds-step-card-desc">Сервіс автоматично розрахує суму та покаже покроковий план подання декларації.</p>
                <div className="ds-step-result-preview">
                  <div className="ds-step-result-row">
                    <span>Сума до повернення</span>
                    <span className="ds-step-result-value">€ 1 240</span>
                  </div>
                  <div className="ds-step-result-row ds-step-result-row--sub">
                    <span>Офіційні форми та портали</span>
                    <span>→</span>
                  </div>
                </div>
                <div className="ds-step-card-footer">
                  <span className="ds-step-pill ds-step-pill--green">PDF-звіт</span>
                  <span className="ds-step-pill ds-step-pill--green">Покрокова інструкція</span>
                </div>
              </div>
            </div>

          </div>{/* /ds-steps-grid */}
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
