import { FormEvent, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { resetPassword } from '@/api/auth';
import { ApiException } from '@/api/http';
import { useLanguage } from '@/i18n/LanguageContext';

const EyeOpen = () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
    </svg>
);
const EyeClosed = () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
);

export function ResetPasswordPage() {
    const { token } = useParams<{ token: string }>();
    const navigate = useNavigate();
    const { t } = useLanguage();

    const [password, setPassword]   = useState('');
    const [confirm, setConfirm]     = useState('');
    const [showPw, setShowPw]       = useState(false);
    const [showCf, setShowCf]       = useState(false);
    const [touched, setTouched]     = useState({ pw: false, cf: false });
    const [submitting, setSubmitting] = useState(false);
    const [serverError, setServerError] = useState('');
    const [success, setSuccess]     = useState(false);

    const pwErr = touched.pw && password.length < 6 ? (t('auth.passwordMinLength') || 'Мінімум 6 символів') : '';
    const cfErr = touched.cf && confirm !== password ? (t('auth.passwordsMismatch') || 'Паролі не збігаються') : '';

    const inp = (err: boolean): React.CSSProperties => ({
        width: '100%', boxSizing: 'border-box',
        background: 'rgba(255,255,255,0.05)',
        border: `1px solid ${err ? 'rgba(239,68,68,0.55)' : 'rgba(255,255,255,0.10)'}`,
        borderRadius: 10, color: '#f1f5f9', fontSize: 14, outline: 'none',
        padding: '9px 42px 9px 42px',
        transition: 'border-color .2s, box-shadow .2s',
    });

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        setTouched({ pw: true, cf: true });
        if (password.length < 6 || confirm !== password) return;
        if (!token) return;

        setSubmitting(true);
        setServerError('');
        try {
            await resetPassword(token, password);
            setSuccess(true);
            setTimeout(() => navigate('/login'), 3000);
        } catch (err) {
            if (err instanceof ApiException) {
                setServerError(err.message || (t('auth.verifyGeneralError') || 'Не вдалося змінити пароль.'));
            } else {
                setServerError(t('auth.verifyGeneralError') || 'Сталася помилка. Спробуйте пізніше.');
            }
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div style={{
            minHeight: '100vh', background: '#06101f',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '24px 16px',
        }}>
            <style>{`
                .dsa-inp:focus { border-color:rgba(59,130,246,.65)!important; box-shadow:0 0 0 3px rgba(59,130,246,.13); }
                .dsa-inp::placeholder { color:rgba(100,116,139,.45); }
                @keyframes ds-spin { to { transform:rotate(360deg); } }
                .dsa-btn:hover:not(:disabled) { filter:brightness(1.12); box-shadow:0 6px 22px rgba(59,130,246,.45)!important; }
            `}</style>

            {/* Ambient glows */}
            <div style={{ position: 'fixed', top: '-20%', left: '-10%', width: 500, height: 500, borderRadius: '50%',
                background: 'radial-gradient(circle,rgba(37,99,235,.13) 0%,transparent 70%)', pointerEvents: 'none' }} />
            <div style={{ position: 'fixed', bottom: '-20%', right: '-10%', width: 500, height: 500, borderRadius: '50%',
                background: 'radial-gradient(circle,rgba(16,185,129,.08) 0%,transparent 70%)', pointerEvents: 'none' }} />

            <div style={{
                width: '100%', maxWidth: 420,
                background: 'rgba(255,255,255,0.032)',
                border: '1px solid rgba(255,255,255,0.09)',
                borderRadius: 20, padding: '40px 36px',
                backdropFilter: 'blur(24px)',
                boxShadow: '0 24px 64px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,0.06)',
            }}>
                {success ? (
                    <div style={{ textAlign: 'center' }}>
                        <div style={{
                            width: 56, height: 56, borderRadius: '50%',
                            background: 'rgba(16,185,129,0.15)',
                            border: '1px solid rgba(16,185,129,0.25)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            margin: '0 auto 24px',
                        }}>
                            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        </div>
                        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#f1f5f9', margin: '0 0 12px', letterSpacing: '-0.02em' }}>
                            {t('auth.passwordChangedTitle') || 'Пароль змінено!'}
                        </h1>
                        <p style={{ fontSize: 14, color: 'rgba(148,163,184,.7)', margin: '0 0 8px', lineHeight: 1.6 }}>
                            {t('auth.passwordChangedDesc') || 'Ваш пароль успішно оновлено.'}
                        </p>
                        <p style={{ fontSize: 13, color: 'rgba(148,163,184,.45)', margin: '0 0 28px' }}>
                            {t('auth.redirecting') || 'Перенаправлення на сторінку входу…'}
                        </p>
                        <Link to="/login" style={{
                            display: 'inline-block',
                            padding: '11px 28px',
                            background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)',
                            borderRadius: 10, color: '#fff', textDecoration: 'none',
                            fontSize: 14, fontWeight: 700,
                            boxShadow: '0 4px 18px rgba(59,130,246,.32)',
                        }}>
                            {t('auth.signInNow') || 'Увійти зараз'}
                        </Link>
                    </div>
                ) : (
                    <>
                        <div style={{ marginBottom: 32 }}>
                            <h1 style={{ fontSize: 26, fontWeight: 800, color: '#f1f5f9', margin: 0, letterSpacing: '-0.025em' }}>
                                {t('auth.resetTitle') || 'Встановити новий пароль'}
                            </h1>
                            <p style={{ fontSize: 14, color: 'rgba(148,163,184,.6)', margin: '8px 0 0', lineHeight: 1.5 }}>
                                {t('auth.resetDescription') || 'Введіть новий пароль для вашого акаунту.'}
                            </p>
                        </div>

                        {serverError && (
                            <div style={{
                                background: 'rgba(239,68,68,.10)', border: '1px solid rgba(239,68,68,.25)',
                                borderRadius: 10, padding: '11px 14px', marginBottom: 20,
                                fontSize: 13, color: '#fca5a5', display: 'flex', alignItems: 'center', gap: 8,
                            }}>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg>
                                {serverError}
                            </div>
                        )}

                        <form onSubmit={onSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                            {/* Password */}
                            <div>
                                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'rgba(148,163,184,.8)', marginBottom: 7 }}>
                                    {t('auth.newPassword') || 'Новий пароль'}
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <span style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'rgba(100,116,139,.6)', pointerEvents: 'none' }}>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                        </svg>
                                    </span>
                                    <input className="dsa-inp" style={inp(!!pwErr)}
                                        type={showPw ? 'text' : 'password'}
                                        value={password} placeholder="••••••••"
                                        onChange={e => setPassword(e.target.value)}
                                        onBlur={() => setTouched(t => ({ ...t, pw: true }))}
                                        autoComplete="new-password"
                                    />
                                    <button type="button" tabIndex={-1} onClick={() => setShowPw(p => !p)}
                                        style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                                            background: 'none', border: 'none', cursor: 'pointer',
                                            color: 'rgba(100,116,139,.65)', display: 'flex', padding: 2 }}>
                                        {showPw ? <EyeClosed /> : <EyeOpen />}
                                    </button>
                                </div>
                                {pwErr && <div style={{ fontSize: 12, color: '#f87171', marginTop: 5 }}>⚠ {pwErr}</div>}
                            </div>

                            {/* Confirm */}
                            <div>
                                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'rgba(148,163,184,.8)', marginBottom: 7 }}>
                                    {t('auth.confirmPassword') || 'Підтвердіть пароль'}
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <span style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'rgba(100,116,139,.6)', pointerEvents: 'none' }}>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                        </svg>
                                    </span>
                                    <input className="dsa-inp" style={inp(!!cfErr)}
                                        type={showCf ? 'text' : 'password'}
                                        value={confirm} placeholder="••••••••"
                                        onChange={e => setConfirm(e.target.value)}
                                        onBlur={() => setTouched(t => ({ ...t, cf: true }))}
                                        autoComplete="new-password"
                                    />
                                    <button type="button" tabIndex={-1} onClick={() => setShowCf(p => !p)}
                                        style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                                            background: 'none', border: 'none', cursor: 'pointer',
                                            color: 'rgba(100,116,139,.65)', display: 'flex', padding: 2 }}>
                                        {showCf ? <EyeClosed /> : <EyeOpen />}
                                    </button>
                                </div>
                                {cfErr && <div style={{ fontSize: 12, color: '#f87171', marginTop: 5 }}>⚠ {cfErr}</div>}
                            </div>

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
                                        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                                    </svg>
                                )}
                                {submitting ? (t('auth.saving') || 'Зберігаємо…') : (t('auth.savePassword') || 'Встановити новий пароль')}
                            </button>
                        </form>

                        <div style={{ marginTop: 24, textAlign: 'center' }}>
                            <Link to="/login" style={{ fontSize: 13, color: '#60a5fa', textDecoration: 'none', fontWeight: 600 }}>
                                ← {t('auth.backToLogin') || 'Повернутися до входу'}
                            </Link>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
