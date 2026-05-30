import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../hooks/useTheme';
import '../ds-home.css';

// ── Comet signal animated with rAF (avoids SMIL reliability issues in React) ──
const SignalComet: React.FC<{
  color: string; fromAngle: number; toAngle: number; delta: number; sigKey: number;
}> = ({ color, fromAngle, toAngle, delta, sigKey }) => {
  const dotRef  = useRef<SVGCircleElement>(null);
  const tailRef = useRef<SVGPathElement>(null);
  const haloRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const DUR = 720;
    const R = 160, CX = 200, CY = 200;
    const MAX_TAIL_DEG = 16;
    const start = performance.now();
    let raf: number;

    const tick = (now: number) => {
      const t    = Math.min((now - start) / DUR, 1);
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

      const curDeg = fromAngle + delta * ease;
      const curRad = curDeg * (Math.PI / 180);
      const cx = CX + R * Math.cos(curRad);
      const cy = CY + R * Math.sin(curRad);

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
        // Tail grows in first 18% and shrinks in last 18% - follows the arc exactly
        const tailFactor = Math.min(t / 0.18, 1) * Math.min((1 - t) / 0.18, 1);
        const tailDeg = MAX_TAIL_DEG * tailFactor;

        if (tailDeg < 0.3) {
          tailRef.current.setAttribute('opacity', '0');
        } else {
          const sign = delta >= 0 ? 1 : -1;
          // Clamp tail start to fromAngle so it never extends beyond the source node
          const rawTailDeg = curDeg - sign * tailDeg;
          const tailStartDeg = delta >= 0
            ? Math.max(rawTailDeg, fromAngle)
            : Math.min(rawTailDeg, fromAngle);
          const tailStartRad = tailStartDeg * (Math.PI / 180);
          const tx = CX + R * Math.cos(tailStartRad);
          const ty = CY + R * Math.sin(tailStartRad);
          const sweepFlag = delta >= 0 ? 1 : 0;
          const d = `M ${tx.toFixed(2)} ${ty.toFixed(2)} A ${R} ${R} 0 0 ${sweepFlag} ${cx.toFixed(2)} ${cy.toFixed(2)}`;
          tailRef.current.setAttribute('d', d);
          tailRef.current.setAttribute('opacity', String(opacity * 0.75));
        }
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
      <path   ref={tailRef} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round"
              opacity="0" d="M 200 200" />
      <circle ref={dotRef}  r="4.2" fill={color} filter="url(#sig-glow)" opacity="0" />
    </g>
  );
};

// Static data (colors/codes only) - names/descs/facts resolved via t() inside the component
const COUNTRIES_STATIC = [
  { code: 'PL', flag: '🇵🇱', tax: 'PIT',  rate: '12% / 32%', color: '#f87171', rgb: '248,113,113' },
  { code: 'BG', flag: '🇧🇬', tax: 'DDFL', rate: 'Flat 10%',  color: '#4ade80', rgb: '74,222,128'  },
  { code: 'DE', flag: '🇩🇪', tax: 'ESt',  rate: '0 – 45%',   color: '#fbbf24', rgb: '251,191,36'  },
  { code: 'ES', flag: '🇪🇸', tax: 'IRPF', rate: '19 – 47%',  color: '#fb923c', rgb: '251,146,60'  },
  { code: 'FR', flag: '🇫🇷', tax: 'IR',   rate: '0 – 45%',   color: '#60a5fa', rgb: '96,165,250'  },
  { code: 'UA', flag: '🇺🇦', tax: 'ПДФО', rate: 'Flat 18%',  color: '#38bdf8', rgb: '56,189,248'  },
];

const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n);

const HERO_CARDS = [
  { flag: '🇵🇱', country: 'Польща',   tax: 'PIT',  currency: 'PLN', eurRate: 0.232,
    refund: 4820,  income: 62400,  withheld: 11232, due: 6412  },
  { flag: '🇩🇪', country: 'Німеччина',  tax: 'ESt',  currency: 'EUR', eurRate: 1,
    refund: 1740,  income: 48000,  withheld: 13200, due: 11460 },
  { flag: '🇫🇷', country: 'Франція',   tax: 'IR',   currency: 'EUR', eurRate: 1,
    refund: 850,   income: 43000,  withheld: 9460,  due: 8610  },
  { flag: '🇪🇸', country: 'Іспанія',    tax: 'IRPF', currency: 'EUR', eurRate: 1,
    refund: 540,   income: 36000,  withheld: 7560,  due: 7020  },
  { flag: '🇧🇬', country: 'Болгарія', tax: 'DDFL', currency: 'BGN', eurRate: 0.511,
    refund: 220,   income: 22000,  withheld: 2420,  due: 2200  },
  { flag: '🇺🇦', country: 'Україна',  tax: 'ПДФО', currency: 'UAH', eurRate: 0.022,
    refund: 5040,  income: 280000, withheld: 55440, due: 50400 },
];

// Node positions - derived from SVG: center=(200,200) radius=160, viewBox=400x400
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
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const onStart = () => navigate('/calculate');

  // Translated country data - computed inside component so t() is available
  const COUNTRIES = React.useMemo(() => COUNTRIES_STATIC.map(c => ({
    ...c,
    name:  t(`countryNames.${c.code}`) || c.code,
    desc:  t(`home.country${c.code}_desc`) || '',
    facts: [
      t(`home.country${c.code}_fact1`) || '',
      t(`home.country${c.code}_fact2`) || '',
      t(`home.country${c.code}_fact3`) || '',
    ],
  })), [t]);

  const HERO_CARDS = React.useMemo(() => [
    { flag: '🇵🇱', country: t('countryNames.PL') || 'Poland',   tax: 'PIT',  currency: 'PLN', eurRate: 0.232,
      refund: 4820,  income: 62400,  withheld: 11232, due: 6412  },
    { flag: '🇩🇪', country: t('countryNames.DE') || 'Germany',  tax: 'ESt',  currency: 'EUR', eurRate: 1,
      refund: 1740,  income: 48000,  withheld: 13200, due: 11460 },
    { flag: '🇫🇷', country: t('countryNames.FR') || 'France',   tax: 'IR',   currency: 'EUR', eurRate: 1,
      refund: 850,   income: 43000,  withheld: 9460,  due: 8610  },
    { flag: '🇪🇸', country: t('countryNames.ES') || 'Spain',    tax: 'IRPF', currency: 'EUR', eurRate: 1,
      refund: 540,   income: 36000,  withheld: 7560,  due: 7020  },
    { flag: '🇧🇬', country: t('countryNames.BG') || 'Bulgaria', tax: 'DDFL', currency: 'BGN', eurRate: 0.511,
      refund: 220,   income: 22000,  withheld: 2420,  due: 2200  },
    { flag: '🇺🇦', country: t('countryNames.UA') || 'Ukraine',  tax: 'ПДФО', currency: 'UAH', eurRate: 0.022,
      refund: 5040,  income: 280000, withheld: 55440, due: 50400 },
  ], [t]);

  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = useCallback(() => window.scrollTo({ top: 0, behavior: 'smooth' }), []);

  const [selectedCode, setSelectedCode] = useState('PL');
  const [animating, setAnimating] = useState(false);
  const [rotation, setRotation] = useState(0);
  const selectedCodeRef = React.useRef('PL');
  selectedCodeRef.current = selectedCode;

  // Signal: dashed arc travels in disc-space from old node to new node (rotates with disc → lands exactly on target)
  const [signal, setSignal] = useState<{ color: string; fromAngle: number; toAngle: number; delta: number; key: number } | null>(null);
  // Glow: newly-selected node pulses its country colour for ~1 s
  const [glowCode, setGlowCode] = useState<string | null>(null);
  // Pending: code being navigated TO - used to animate spoke fade-in/out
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
              <button className="ds-btn-primary" onClick={() => navigate('/register')}>
                {t('auth.registerTitle') || 'Створити акаунт'} ➤
              </button>
              <button className="ds-btn-ghost" onClick={() => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' })}>
                {t('home.howItWorks')}
              </button>
            </div>
          </div>

          {/* Right - calculation card (auto-cycles through all countries) */}
          <div className="ds-hero-right">
            <div className="ds-calc-card" style={{ opacity: cardVisible ? 1 : 0, transition: 'opacity 0.32s ease' }}>
              <div className="ds-calc-card-top">
                <div className="ds-calc-flag">{card.flag}</div>
                <div>
                  <div className="ds-calc-country">{card.country} · {card.tax} · 2024</div>
                  <div className="ds-calc-status">
                    <span className="ds-status-dot" />
                    {t('home.calcDone')}
                  </div>
                </div>
              </div>

              <div className="ds-calc-result">
                <div className="ds-calc-result-label">{t('home.estRefund')}</div>
                <div className="ds-calc-result-amount">
                  <span className="ds-amount-num">{fmt(card.refund)}</span>
                  <span className="ds-amount-cur">{card.currency}</span>
                </div>
                <div className="ds-calc-result-sub">
                  ≈ €{fmt(Math.round(card.refund * card.eurRate))} {t('home.atRateSuffix')}
                </div>
              </div>

              <div className="ds-calc-rows">
                <div className="ds-calc-row">
                  <span>{t('home.annualIncome')}</span>
                  <span>{fmt(card.income)} {card.currency}</span>
                </div>
                <div className="ds-calc-row">
                  <span>{t('home.taxWithheld')}</span>
                  <span>{fmt(card.withheld)} {card.currency}</span>
                </div>
                <div className="ds-calc-row ds-calc-row--highlight">
                  <span>{t('home.taxDue')}</span>
                  <span>{fmt(card.due)} {card.currency}</span>
                </div>
              </div>

              <div className="ds-calc-trust">{t('home.calcDisclaimer')}</div>

              {/* Country indicator dots */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 20 }}>
                {HERO_CARDS.map((_, i) => (
                  <button key={i} onClick={() => { setCardVisible(false); setTimeout(() => { setCardIdx(i); setCardVisible(true); }, 320); }}
                    style={{ width: i === cardIdx ? 20 : 7, height: 7, borderRadius: 4, border: 'none', cursor: 'pointer',
                      background: i === cardIdx ? '#3b82f6' : (isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.15)'),
                      padding: 0, transition: 'all 0.3s ease' }} />
                ))}
              </div>

              <button className="ds-calc-cta" onClick={onStart}>
                {t('home.startCalcBtn')}
              </button>
            </div>

          </div>
        </div>
      </section>

      {/* ══ HOW IT WORKS ══ */}
      <section className="ds-how" id="how" style={{ padding: '80px 0', scrollMarginTop: '145px' }}>

        {/* heading - inside container */}
        <div className="ds-container">
          <div style={{ textAlign: 'center', marginBottom: 64 }}>
            <h2 style={{ fontFamily: "'Inter',sans-serif", fontWeight: 900, fontSize: 'clamp(28px,3.5vw,56px)', color: isDark ? '#f1f5f9' : 'var(--foreground)', letterSpacing: '-0.03em', lineHeight: 1.1, margin: 0 }}>
              {t('home.howTitle')}&nbsp;
              <span style={{ background: 'linear-gradient(90deg,#3b82f6,#818cf8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                {t('home.howTitleAccent')}
              </span>
            </h2>
          </div>
        </div>

        {/* steps grid */}
        <div style={{ padding: '0 clamp(16px, 4vw, 64px)' }}>
          <div className="ds-steps-grid-inner" style={{ background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)' }}>

            {/* ── step 1 ── */}
            <div style={{ background: isDark ? '#070e1d' : 'var(--card)', padding: 'clamp(52px,5vw,80px) clamp(36px,4vw,72px)', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <span style={{ position: 'absolute', top: -14, right: 16, fontSize: 'clamp(90px,9vw,130px)', fontWeight: 900, color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)', lineHeight: 1, userSelect: 'none', pointerEvents: 'none' }}>01</span>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24, color: '#3b82f6', flexShrink: 0 }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="2" y1="12" x2="22" y2="12"/>
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                </svg>
              </div>
              <h3 style={{ fontSize: 'clamp(16px,1.6vw,24px)', fontWeight: 700, color: isDark ? '#f1f5f9' : 'var(--foreground)', margin: '0 0 12px', letterSpacing: '-0.015em' }}>{t('home.howStep1Title')}</h3>
              <p style={{ fontSize: 'clamp(13px,1.15vw,17px)', color: isDark ? 'rgba(148,163,184,0.7)' : 'rgba(100,116,139,0.8)', margin: 0, lineHeight: 1.7, maxWidth: 300 }}>{t('home.howStep1Desc')}</p>
            </div>

            {/* ── step 2 ── */}
            <div style={{ background: isDark ? '#070e1d' : 'var(--card)', padding: 'clamp(52px,5vw,80px) clamp(36px,4vw,72px)', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <span style={{ position: 'absolute', top: -14, right: 16, fontSize: 'clamp(90px,9vw,130px)', fontWeight: 900, color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)', lineHeight: 1, userSelect: 'none', pointerEvents: 'none' }}>02</span>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24, color: '#818cf8', flexShrink: 0 }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="8" y1="13" x2="16" y2="13"/>
                  <line x1="8" y1="17" x2="13" y2="17"/>
                </svg>
              </div>
              <h3 style={{ fontSize: 'clamp(16px,1.6vw,24px)', fontWeight: 700, color: isDark ? '#f1f5f9' : 'var(--foreground)', margin: '0 0 12px', letterSpacing: '-0.015em' }}>{t('home.howStep2Title')}</h3>
              <p style={{ fontSize: 'clamp(13px,1.15vw,17px)', color: isDark ? 'rgba(148,163,184,0.7)' : 'rgba(100,116,139,0.8)', margin: 0, lineHeight: 1.7, maxWidth: 300 }}>{t('home.howStep2Desc')}</p>
            </div>

            {/* ── step 3 ── */}
            <div style={{ background: isDark ? '#070e1d' : 'var(--card)', padding: 'clamp(52px,5vw,80px) clamp(36px,4vw,72px)', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <span style={{ position: 'absolute', top: -14, right: 16, fontSize: 'clamp(90px,9vw,130px)', fontWeight: 900, color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)', lineHeight: 1, userSelect: 'none', pointerEvents: 'none' }}>03</span>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24, color: '#34d399', flexShrink: 0 }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                  <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
              </div>
              <h3 style={{ fontSize: 'clamp(16px,1.6vw,24px)', fontWeight: 700, color: isDark ? '#f1f5f9' : 'var(--foreground)', margin: '0 0 12px', letterSpacing: '-0.015em' }}>{t('home.howStep3Title')}</h3>
              <p style={{ fontSize: 'clamp(13px,1.15vw,17px)', color: isDark ? 'rgba(148,163,184,0.7)' : 'rgba(100,116,139,0.8)', margin: 0, lineHeight: 1.7, maxWidth: 300 }}>{t('home.howStep3Desc')}</p>
            </div>

          </div>
        </div>
      </section>

      {/* ══ COUNTRIES ══ */}
      <section className="ds-countries">
        <div className="ds-container">
          {/* Orbit layout */}
          <div className="ds-orbit-layout">

            {/* Left: static outer wrapper - holds dimensions, never rotates */}
            <div className="ds-orbit-disc" style={{ position: 'relative', width: '570px', height: '570px', flexShrink: 0 }}>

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
                  <circle cx="200" cy="200" r="176" stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.18)"} strokeWidth="0.6"/>
                  {/* Main outer ring */}
                  <circle cx="200" cy="200" r="160" stroke={isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.45)"} strokeWidth="1"/>
                  {/* Mid ring - subtle depth */}
                  <circle cx="200" cy="200" r="108" stroke={isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.20)"} strokeWidth="0.6" strokeDasharray="4 8"/>

                  {/* Major tick marks at node positions */}
                  {COUNTRIES.map((_, i) => {
                    const a = (-90 + i * 60) * (Math.PI / 180);
                    return (
                      <line key={'tick-major-' + i}
                        x1={200 + 153 * Math.cos(a)} y1={200 + 153 * Math.sin(a)}
                        x2={200 + 168 * Math.cos(a)} y2={200 + 168 * Math.sin(a)}
                        stroke={isDark ? "rgba(255,255,255,0.38)" : "rgba(0,0,0,0.55)"} strokeWidth="1.2"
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
                        stroke={isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.32)"} strokeWidth="0.8"
                      />
                    );
                  })}

                  {/* Radial spokes - from hub edge (r=52) to outer ring */}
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
                        stroke={isDark ? "#ffffff" : "#000000"}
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
                        fill={isDark ? "#ffffff" : "#000000"}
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
                        fill={isDark ? "#ffffff" : "#000000"}
                        style={{
                          fillOpacity: lit ? 0.55 : 0.15,
                          transition: 'fill-opacity 0.65s cubic-bezier(0.4,0,0.2,1)',
                        }}
                      />
                    );
                  })}

                  {/* Signal comet - rAF-animated, disc-space coords → lands exactly on target */}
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

              {/* Static center hub - lives OUTSIDE the rotating div, never moves */}
              <div style={{
                position: 'absolute', top: '50%', left: '50%',
                transform: 'translate(-50%, -50%)',
                zIndex: 3, pointerEvents: 'none',
              }}>
                {/* viewBox has 3px padding on each side so stroke (r=52.4) is never clipped */}
                <svg width="152" height="152" viewBox="145 145 110 110" fill="none">
                  <circle cx="200" cy="200" r="52" fill={isDark ? "rgba(6,14,28,0.98)" : "rgba(240,248,255,0.98)"} stroke={isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.15)"} strokeWidth="0.8"/>
                  <text x="200" y="196" textAnchor="middle" fill={isDark ? "rgba(241,245,249,0.28)" : "rgba(30,41,59,0.35)"} fontSize="5.5" fontWeight="700" letterSpacing="3">DECLARATION</text>
                  <text x="200" y="209" textAnchor="middle" fill={isDark ? "rgba(241,245,249,0.80)" : "rgba(30,41,59,0.85)"} fontSize="9.5" fontWeight="800" letterSpacing="2">SERVICE</text>
                </svg>
              </div>

            </div>

            {/* Info panel */}
            <div
              className={`ds-orbit-panel ${animating ? 'ds-orbit-panel--out' : 'ds-orbit-panel--in'}`}
              style={{ '--dcolor': selected.color, '--drgb': selected.rgb } as React.CSSProperties}
            >
              {/* Header - centered, no flag */}
              <div className="ds-opanel-head">
                <h3 className="ds-opanel-name">{selected.name}</h3>
                <span className="ds-opanel-tag-line">{selected.code} · {t('home.available')}</span>
              </div>

              {/* Description */}
              <p className="ds-opanel-desc">{selected.desc}</p>

              {/* Stats */}
              <div className="ds-opanel-stats">
                <div className="ds-opanel-stat ds-opanel-stat--accent">
                  <span className="ds-opanel-stat-label">{t('home.declarationType')}</span>
                  <span className="ds-opanel-stat-value">{selected.tax}</span>
                </div>
                <div className="ds-opanel-stat">
                  <span className="ds-opanel-stat-label">{t('home.taxRate')}</span>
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
                  {t('home.startCalc')}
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

      {/* ══ FEATURES STRIP ══ */}
      <section style={{ borderTop: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : '#e2e8f0'}`, borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : '#e2e8f0'}`, background: isDark ? 'rgba(255,255,255,0.018)' : '#f8fafc', padding: '88px 0' }}>
        <style>{`
          @keyframes ds-pulse-blue   { 0%,100%{ box-shadow:0 0 0 0 rgba(59,130,246,0.35) }  60%{ box-shadow:0 0 0 14px rgba(59,130,246,0) } }
          @keyframes ds-pulse-indigo { 0%,100%{ box-shadow:0 0 0 0 rgba(129,140,248,0.35) } 60%{ box-shadow:0 0 0 14px rgba(129,140,248,0) } }
          @keyframes ds-pulse-violet { 0%,100%{ box-shadow:0 0 0 0 rgba(167,139,250,0.35) } 60%{ box-shadow:0 0 0 14px rgba(167,139,250,0) } }
          @keyframes ds-clock-hand   { from{ transform:rotate(0deg) } to{ transform:rotate(360deg) } }
          @keyframes ds-bob          { 0%,100%{ transform:translateY(0) } 50%{ transform:translateY(-5px) } }
          @keyframes ds-check-draw   { 0%{ stroke-dashoffset:30 } 100%{ stroke-dashoffset:0 } }
        `}</style>
        <div className="ds-container">
          <div style={{ textAlign: 'center', marginBottom: 64 }}>
            <h2 style={{ fontFamily: "'Inter',sans-serif", fontWeight: 900, fontSize: 'clamp(28px,3.5vw,56px)', color: isDark ? '#f1f5f9' : 'var(--foreground)', letterSpacing: '-0.03em', lineHeight: 1.1, margin: 0 }}>
              {t('home.featSectionTitle')}&nbsp;
              <span style={{ background: 'linear-gradient(90deg,#3b82f6,#818cf8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                {t('home.featSectionTitleAccent')}
              </span>
            </h2>
          </div>
          <div className="ds-features-row">

            {/* ── item 1: Privacy ── */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '0 40px', borderRight: `1px solid ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)'}` }}>
              <div style={{ width: 54, height: 54, borderRadius: '50%', background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6', marginBottom: 20, animation: 'ds-pulse-blue 2.8s ease-in-out infinite' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'ds-bob 3.5s ease-in-out infinite' }}>
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                </svg>
              </div>
              <div style={{ fontSize: 'clamp(38px, 3.2vw, 52px)', fontWeight: 900, color: isDark ? '#f1f5f9' : 'var(--foreground)', letterSpacing: '-0.04em', lineHeight: 1, marginBottom: 8 }}>100%</div>
              <div style={{ fontSize: 'clamp(15px, 1.15vw, 18px)', fontWeight: 600, color: isDark ? '#e2e8f0' : 'var(--foreground)', marginBottom: 6 }}>{t('home.feat1Title')}</div>
              <div style={{ fontSize: 'clamp(13px, 1vw, 15px)', color: isDark ? 'rgba(148,163,184,0.55)' : 'rgba(100,116,139,0.7)', lineHeight: 1.6, maxWidth: 240 }}>{t('home.feat1li2')}</div>
            </div>

            {/* ── item 2: Speed ── */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '0 40px', borderRight: `1px solid ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)'}` }}>
              <div style={{ width: 54, height: 54, borderRadius: '50%', background: 'rgba(129,140,248,0.1)', border: '1px solid rgba(129,140,248,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#818cf8', marginBottom: 20, animation: 'ds-pulse-indigo 2.8s ease-in-out infinite 0.9s' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14" style={{ transformOrigin: '12px 12px', animation: 'ds-clock-hand 4s linear infinite' }}/>
                </svg>
              </div>
              <div style={{ fontSize: 'clamp(38px, 3.2vw, 52px)', fontWeight: 900, color: isDark ? '#f1f5f9' : 'var(--foreground)', letterSpacing: '-0.04em', lineHeight: 1, marginBottom: 8 }}>≈ 10</div>
              <div style={{ fontSize: 'clamp(15px, 1.15vw, 18px)', fontWeight: 600, color: isDark ? '#e2e8f0' : 'var(--foreground)', marginBottom: 6 }}>{t('home.feat2Title')}</div>
              <div style={{ fontSize: 'clamp(13px, 1vw, 15px)', color: isDark ? 'rgba(148,163,184,0.55)' : 'rgba(100,116,139,0.7)', lineHeight: 1.6, maxWidth: 240 }}>{t('home.feat2li1')}</div>
            </div>

            {/* ── item 3: Coverage ── */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '0 40px' }}>
              <div style={{ width: 54, height: 54, borderRadius: '50%', background: 'rgba(167,139,250,0.1)', border: '1px solid rgba(167,139,250,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#a78bfa', marginBottom: 20, animation: 'ds-pulse-violet 2.8s ease-in-out infinite 1.8s' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <polyline points="9 15 11 17 15 13" strokeDasharray="30" strokeDashoffset="0" style={{ animation: 'ds-check-draw 1.2s ease-out infinite 2s' }}/>
                </svg>
              </div>
              <div style={{ fontSize: 'clamp(38px, 3.2vw, 52px)', fontWeight: 900, color: isDark ? '#f1f5f9' : 'var(--foreground)', letterSpacing: '-0.04em', lineHeight: 1, marginBottom: 8 }}>6</div>
              <div style={{ fontSize: 'clamp(15px, 1.15vw, 18px)', fontWeight: 600, color: isDark ? '#e2e8f0' : 'var(--foreground)', marginBottom: 6 }}>{t('home.feat3Title')}</div>
              <div style={{ fontSize: 'clamp(13px, 1vw, 15px)', color: isDark ? 'rgba(148,163,184,0.55)' : 'rgba(100,116,139,0.7)', lineHeight: 1.6, maxWidth: 240 }}>{t('home.feat3li3')}</div>
            </div>

          </div>
        </div>
      </section>

      {/* ══ SCROLL TO TOP ══ */}
      <button
        onClick={scrollToTop}
        aria-label="Прокрутити вгору"
        style={{
          position: 'fixed',
          bottom: 32,
          right: 32,
          zIndex: 9999,
          width: 48,
          height: 48,
          borderRadius: '50%',
          border: 'none',
          cursor: 'pointer',
          background: 'linear-gradient(135deg,#3b82f6,#6366f1)',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 4px 20px rgba(59,130,246,0.45)',
          opacity: showScrollTop ? 1 : 0,
          pointerEvents: showScrollTop ? 'auto' : 'none',
          transform: showScrollTop ? 'translateY(0)' : 'translateY(12px)',
          transition: 'opacity 0.3s ease, transform 0.3s ease',
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="18 15 12 9 6 15"/>
        </svg>
      </button>

    </div>
  );
}
