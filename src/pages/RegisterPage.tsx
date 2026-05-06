import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useGoogleLogin } from '@react-oauth/google';
import { useLanguage } from '@/i18n/LanguageContext';

/* ── icons ── */
const EyeOpen = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
  </svg>
);
const EyeClosed = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
    <line x1="1" y1="1" x2="23" y2="23"/>
  </svg>
);
const Check = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);
const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
);

function pwStrength(pw: string) {
  const checks = [
    { label: 'Мінімум 8 символів',  ok: pw.length >= 8 },
    { label: 'Велика літера (A–Z)',   ok: /[A-Z]/.test(pw) },
    { label: 'Цифра (0–9)',          ok: /[0-9]/.test(pw) },
    { label: 'Спецсимвол (!@#$…)',   ok: /[^A-Za-z0-9]/.test(pw) },
  ];
  const score  = checks.filter(c => c.ok).length;
  const labels = ['', 'Слабкий', 'Задовільний', 'Добрий', 'Надійний'];
  const colors = ['', '#ef4444', '#f97316', '#eab308', '#22c55e'];
  return { score, label: labels[score] || '', color: colors[score] || '#ef4444', checks };
}

const lbl: React.CSSProperties = {
  display: 'block', fontSize: 13, fontWeight: 600,
  color: 'rgba(148,163,184,.8)', marginBottom: 7,
};
function inp(err: boolean): React.CSSProperties {
  return {
    width: '100%', boxSizing: 'border-box',
    background: 'rgba(255,255,255,0.05)',
    border: `1px solid ${err ? 'rgba(239,68,68,.55)' : 'rgba(255,255,255,.10)'}`,
    borderRadius: 10, color: '#f1f5f9', fontSize: 14, outline: 'none',
    padding: '9px 14px 9px 42px',
    transition: 'border-color .2s, box-shadow .2s',
  };
}
const icoWrap: React.CSSProperties = {
  position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)',
  color: 'rgba(100,116,139,.6)', pointerEvents: 'none',
};
const eyeBtn: React.CSSProperties = {
  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
  background: 'none', border: 'none', cursor: 'pointer',
  color: 'rgba(100,116,139,.65)', display: 'flex', padding: 2,
};
const errTxt: React.CSSProperties = { fontSize: 12, color: '#f87171', marginTop: 5 };

function IcoAt() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/>
    </svg>
  );
}
function IcoLock() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    </svg>
  );
}

export function RegisterPage() {
  const { register, googleLogin, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [username,        setUsername]        = useState('');
  const [password,        setPassword]        = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw,          setShowPw]          = useState(false);
  const [showCpw,         setShowCpw]         = useState(false);
  const [submitting,      setSubmitting]      = useState(false);
  const [googleLoading,   setGoogleLoading]   = useState(false);
  const [serverError,     setServerError]     = useState('');
  const [googleHover,     setGoogleHover]     = useState(false);

  const [touched, setTouched] = useState({
    username: false, password: false, confirmPassword: false,
  });
  const touch = (f: keyof typeof touched) => setTouched(t => ({ ...t, [f]: true }));

  const str = pwStrength(password);
  const usernameValid = /^[a-zA-Z0-9_]{3,30}$/.test(username);
  const errs = {
    username:        touched.username        && !usernameValid              ? 'Від 3 до 30 символів: латиниця, цифри, _' : '',
    password:        touched.password        && str.score < 2              ? 'Пароль занадто слабкий' : '',
    confirmPassword: touched.confirmPassword && confirmPassword !== password ? 'Паролі не співпадають' : '',
  };

  useEffect(() => {
    if (!loading && isAuthenticated) navigate('/profile');
  }, [loading, isAuthenticated, navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched({ username: true, password: true, confirmPassword: true });
    if (!usernameValid || str.score < 2 || confirmPassword !== password) return;
    setSubmitting(true);
    setServerError('');
    try {
      await register({ username: username.trim(), password });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Не вдалося створити акаунт.');
    } finally {
      setSubmitting(false);
    }
  }

  const startGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setGoogleLoading(true);
      setServerError('');
      try {
        await googleLogin(tokenResponse.access_token);
      } catch (err) {
        setServerError(err instanceof Error ? err.message : 'Помилка Google авторизації');
      } finally {
        setGoogleLoading(false);
      }
    },
    onError: () => {
      setServerError('Google авторизацію скасовано');
      setGoogleLoading(false);
    },
  });

  return (
    <div style={{
      minHeight: '100vh', background: '#06101f',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '32px 16px',
    }}>
      <style>{`
        .dsa-inp:focus { border-color:rgba(59,130,246,.65)!important; box-shadow:0 0 0 3px rgba(59,130,246,.13); }
        .dsa-inp::placeholder { color:rgba(100,116,139,.45); }
        @keyframes ds-spin { to { transform:rotate(360deg); } }
        .dsa-btn:hover:not(:disabled) { filter:brightness(1.12); box-shadow:0 6px 22px rgba(59,130,246,.45)!important; }
      `}</style>

      <div style={{ position: 'fixed', top: '-20%', left: '-10%', width: 500, height: 500, borderRadius: '50%',
        background: 'radial-gradient(circle,rgba(37,99,235,.13) 0%,transparent 70%)', pointerEvents: 'none' }}/>
      <div style={{ position: 'fixed', bottom: '-20%', right: '-10%', width: 500, height: 500, borderRadius: '50%',
        background: 'radial-gradient(circle,rgba(16,185,129,.07) 0%,transparent 70%)', pointerEvents: 'none' }}/>

      <div style={{
        width: '100%', maxWidth: 480,
        background: 'rgba(255,255,255,0.032)',
        border: '1px solid rgba(255,255,255,0.09)',
        borderRadius: 20, padding: '40px 36px',
        backdropFilter: 'blur(24px)',
        boxShadow: '0 24px 64px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,0.06)',
      }}>

        <div style={{ marginBottom: 28, textAlign: 'center' }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: '#f1f5f9', margin: 0, letterSpacing: '-0.025em' }}>
            {t('auth.registerTitle') || 'Реєстрація'}
          </h1>
        </div>

        {serverError && (
          <div style={{
            background: 'rgba(239,68,68,.10)', border: '1px solid rgba(239,68,68,.25)',
            borderRadius: 10, padding: '11px 14px', marginBottom: 20,
            fontSize: 13, color: '#fca5a5', display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            {serverError}
          </div>
        )}

        <form onSubmit={onSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Username */}
          <div>
            <label style={lbl}>{t('auth.usernameLabel') || 'Нікнейм'}</label>
            <div style={{ position: 'relative' }}>
              <span style={icoWrap}><IcoAt /></span>
              <input className="dsa-inp" style={inp(!!errs.username)}
                value={username} placeholder="ivan_koval"
                onChange={e => setUsername(e.target.value)} onBlur={() => touch('username')}
                autoComplete="username" maxLength={30}
              />
            </div>
            {errs.username
              ? <div style={errTxt}>⚠ {errs.username}</div>
              : <div style={{ fontSize: 11, color: 'rgba(148,163,184,.35)', marginTop: 4 }}>Латиниця, цифри, _ · від 3 до 30 символів</div>
            }
          </div>

          {/* Password */}
          <div>
            <label style={lbl}>{t('auth.passwordLabel') || 'Пароль'}</label>
            <div style={{ position: 'relative' }}>
              <span style={icoWrap}><IcoLock /></span>
              <input className="dsa-inp" style={{ ...inp(!!errs.password), paddingRight: 42 }}
                type={showPw ? 'text' : 'password'}
                value={password} placeholder="••••••••"
                onChange={e => setPassword(e.target.value)} onBlur={() => touch('password')}
                autoComplete="new-password"
              />
              <button type="button" style={eyeBtn} tabIndex={-1} onClick={() => setShowPw(p => !p)}>
                {showPw ? <EyeClosed /> : <EyeOpen />}
              </button>
            </div>
            {password.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <div style={{ display: 'flex', gap: 4, marginBottom: 5 }}>
                  {[1,2,3,4].map(i => (
                    <div key={i} style={{
                      flex: 1, height: 3, borderRadius: 2,
                      background: i <= str.score ? str.color : 'rgba(255,255,255,0.08)',
                      transition: 'background .25s',
                    }}/>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 11, color: 'rgba(100,116,139,.65)' }}>Надійність пароля</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: str.color }}>{str.label}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px' }}>
                  {str.checks.map(c => (
                    <span key={c.label} style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4,
                      color: c.ok ? '#4ade80' : 'rgba(100,116,139,.55)' }}>
                      {c.ok ? <Check /> : <span style={{ opacity: .35 }}>○</span>}
                      {c.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {errs.password && <div style={errTxt}>⚠ {errs.password}</div>}
          </div>

          {/* Confirm password */}
          <div>
            <label style={lbl}>{t('auth.confirmPassword') || 'Підтвердження пароля'}</label>
            <div style={{ position: 'relative' }}>
              <span style={icoWrap}><IcoLock /></span>
              <input className="dsa-inp" style={{ ...inp(!!errs.confirmPassword), paddingRight: 42 }}
                type={showCpw ? 'text' : 'password'}
                value={confirmPassword} placeholder="••••••••"
                onChange={e => setConfirmPassword(e.target.value)} onBlur={() => touch('confirmPassword')}
                autoComplete="new-password"
              />
              <button type="button" style={eyeBtn} tabIndex={-1} onClick={() => setShowCpw(p => !p)}>
                {showCpw ? <EyeClosed /> : <EyeOpen />}
              </button>
            </div>
            {errs.confirmPassword
              ? <div style={errTxt}>⚠ {errs.confirmPassword}</div>
              : confirmPassword.length > 0 && (
                  <div style={{ fontSize: 12, color: '#4ade80', marginTop: 5, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Check /> Паролі співпадають
                  </div>
                )
            }
          </div>

          {/* Submit */}
          <button type="submit" className="dsa-btn" disabled={submitting} style={{
            width: '100%', padding: '13px 0', marginTop: 4,
            background: submitting ? 'rgba(37,99,235,.5)' : 'linear-gradient(135deg,#1d4ed8,#3b82f6)',
            border: 'none', borderRadius: 11, cursor: submitting ? 'not-allowed' : 'pointer',
            color: '#fff', fontSize: 15, fontWeight: 700,
            boxShadow: '0 4px 18px rgba(59,130,246,.32)',
            transition: 'filter .2s, box-shadow .2s',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          }}>
            {submitting && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                style={{ animation: 'ds-spin .8s linear infinite' }}>
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
              </svg>
            )}
            {submitting ? (t('auth.registering') || 'Створюємо акаунт…') : (t('auth.registerButton') || 'Зареєструватися')}
          </button>
        </form>

        {/* Divider */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0' }}>
          <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.07)' }}/>
          <span style={{ fontSize: 12, color: 'rgba(148,163,184,.35)', whiteSpace: 'nowrap' }}>{t('auth.orDivider') || 'або'}</span>
          <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.07)' }}/>
        </div>

        {/* Google button */}
        <button
          type="button"
          onClick={() => { setGoogleLoading(true); startGoogleLogin(); }}
          disabled={googleLoading}
          onMouseEnter={() => setGoogleHover(true)}
          onMouseLeave={() => setGoogleHover(false)}
          style={{
            width: '100%', padding: '12px 0',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            background: googleHover && !googleLoading ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 11, cursor: googleLoading ? 'not-allowed' : 'pointer',
            color: '#e2e8f0', fontSize: 14, fontWeight: 600,
            transition: 'background .18s, border-color .18s, box-shadow .18s',
            boxShadow: googleHover && !googleLoading ? '0 4px 16px rgba(0,0,0,.3)' : 'none',
            opacity: googleLoading ? 0.7 : 1,
          }}
        >
          {googleLoading ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
              style={{ animation: 'ds-spin .8s linear infinite' }}>
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
            </svg>
          ) : (
            <GoogleIcon />
          )}
          {googleLoading ? (t('auth.googleConnecting') || 'Підключення…') : (t('auth.googleRegister') || 'Зареєструватися через Google')}
        </button>

        <div style={{ marginTop: 22, textAlign: 'center' }}>
          <span style={{ fontSize: 13, color: 'rgba(100,116,139,.65)' }}>
            {t('auth.haveAccount') || 'Вже маєте акаунт?'}{' '}
            <Link to="/login" style={{ color: '#60a5fa', textDecoration: 'none', fontWeight: 600 }}>
              {t('auth.signIn') || 'Увійти'}
            </Link>
          </span>
        </div>
      </div>
    </div>
  );
}
