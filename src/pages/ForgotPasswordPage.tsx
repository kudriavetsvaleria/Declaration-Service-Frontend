import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '@/api/auth';
import { useLanguage } from '@/i18n/LanguageContext';

function validateEmail(v: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [touched, setTouched] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [sent, setSent] = useState(false);
    const [serverError, setServerError] = useState('');
    const { t } = useLanguage();

    const emailErr = touched && !validateEmail(email) ? (t('auth.emailRequired') || 'Введіть коректний email') : '';

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        setTouched(true);
        if (!validateEmail(email)) return;
        setSubmitting(true);
        setServerError('');
        try {
            await forgotPassword(email.trim());
            setSent(true);
        } catch {
            setServerError('Не вдалося надіслати лист. Спробуйте пізніше.');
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
                {!sent ? (
                    <>
                        <div style={{ marginBottom: 32 }}>
                            <h1 style={{ fontSize: 26, fontWeight: 800, color: '#f1f5f9', margin: 0, letterSpacing: '-0.025em' }}>
                                {t('auth.forgotTitle') || 'Відновлення паролю'}
                            </h1>
                            <p style={{ fontSize: 14, color: 'rgba(148,163,184,.6)', margin: '8px 0 0', lineHeight: 1.5 }}>
                                {t('auth.forgotDescription') || 'Вкажіть email вашого акаунту, і ми надішлемо інструкції.'}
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
                            <div>
                                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'rgba(148,163,184,.8)', marginBottom: 7 }}>
                                    Email
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <span style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'rgba(100,116,139,.6)', pointerEvents: 'none' }}>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
                                        </svg>
                                    </span>
                                    <input
                                        className="dsa-inp"
                                        style={{
                                            width: '100%', boxSizing: 'border-box',
                                            background: 'rgba(255,255,255,0.05)',
                                            border: `1px solid ${emailErr ? 'rgba(239,68,68,0.55)' : 'rgba(255,255,255,0.10)'}`,
                                            borderRadius: 10, color: '#f1f5f9', fontSize: 14, outline: 'none',
                                            padding: '9px 14px 9px 42px',
                                            transition: 'border-color .2s, box-shadow .2s',
                                        }}
                                        type="email"
                                        value={email}
                                        placeholder="your@email.com"
                                        onChange={e => setEmail(e.target.value)}
                                        onBlur={() => setTouched(true)}
                                        autoComplete="email"
                                    />
                                </div>
                                {emailErr && <div style={{ fontSize: 12, color: '#f87171', marginTop: 5 }}>⚠ {emailErr}</div>}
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
                                {submitting ? (t('auth.sending') || 'Надсилаємо…') : (t('auth.sendLink') || 'Надіслати інструкції')}
                            </button>
                        </form>

                        <div style={{ marginTop: 24, textAlign: 'center' }}>
                            <Link to="/login" style={{ fontSize: 13, color: '#60a5fa', textDecoration: 'none', fontWeight: 600 }}>
                                ← {t('auth.backToLogin') || 'Повернутися до входу'}
                            </Link>
                        </div>
                    </>
                ) : (
                    <div style={{ textAlign: 'center' }}>
                        <div style={{
                            width: 56, height: 56, borderRadius: '50%',
                            background: 'rgba(16,185,129,0.15)',
                            border: '1px solid rgba(16,185,129,0.25)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            margin: '0 auto 24px',
                        }}>
                            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
                            </svg>
                        </div>
                        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#f1f5f9', margin: '0 0 12px', letterSpacing: '-0.02em' }}>
                            {t('auth.resetSent') || 'Лист надіслано!'}
                        </h1>
                        <p style={{ fontSize: 14, color: 'rgba(148,163,184,.7)', margin: '0 0 28px', lineHeight: 1.6 }}>
                            {t('auth.resetSentBefore') || 'Якщо акаунт із адресою'}{' '}
                            <strong style={{ color: '#93c5fd' }}>{email}</strong>{' '}
                            {t('auth.resetSentAfter') || 'існує, ми надіслали інструкції з відновлення паролю. Перевірте папку «Спам», якщо лист не з\'явився.'}
                        </p>
                        <Link to="/login" style={{
                            display: 'inline-block',
                            padding: '11px 28px',
                            background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)',
                            borderRadius: 10, color: '#fff', textDecoration: 'none',
                            fontSize: 14, fontWeight: 700,
                            boxShadow: '0 4px 18px rgba(59,130,246,.32)',
                        }}>
                            {t('auth.backToLogin') || 'На сторінку входу'}
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
}
