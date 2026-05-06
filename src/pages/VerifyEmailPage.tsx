import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { verifyEmailByToken } from '@/api/auth';
import { ApiException } from '@/api/http';
import { useLanguage } from '@/i18n/LanguageContext';

type Status = 'loading' | 'success' | 'error';

export function VerifyEmailPage() {
    const { token } = useParams<{ token: string }>();
    const { t } = useLanguage();
    const [status, setStatus] = useState<Status>('loading');
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (!token) {
            setStatus('error');
            setMessage(t('auth.verifyInvalidToken') || 'Токен відсутній або недійсний.');
            return;
        }

        verifyEmailByToken(token)
            .then(() => {
                setStatus('success');
                setMessage(t('auth.verifySuccessMessage') || 'Вашу електронну пошту успішно підтверджено!');
            })
            .catch((err) => {
                setStatus('error');
                if (err instanceof ApiException) {
                    setMessage(err.message || (t('auth.verifyExpiredToken') || 'Недійсний або прострочений токен підтвердження.'));
                } else {
                    setMessage(t('auth.verifyGeneralError') || 'Сталася помилка. Спробуйте ще раз.');
                }
            });
    }, [token, t]);

    return (
        <div style={{
            minHeight: '100vh', background: '#06101f',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '24px 16px',
        }}>
            {/* Ambient glows */}
            <div style={{ position: 'fixed', top: '-20%', left: '-10%', width: 500, height: 500, borderRadius: '50%',
                background: 'radial-gradient(circle,rgba(37,99,235,.13) 0%,transparent 70%)', pointerEvents: 'none' }} />
            <div style={{ position: 'fixed', bottom: '-20%', right: '-10%', width: 500, height: 500, borderRadius: '50%',
                background: 'radial-gradient(circle,rgba(16,185,129,.08) 0%,transparent 70%)', pointerEvents: 'none' }} />

            <div style={{
                width: '100%', maxWidth: 420,
                background: 'rgba(255,255,255,0.032)',
                border: '1px solid rgba(255,255,255,0.09)',
                borderRadius: 20, padding: '48px 36px',
                backdropFilter: 'blur(24px)',
                boxShadow: '0 24px 64px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,0.06)',
                textAlign: 'center',
            }}>
                {status === 'loading' && (
                    <>
                        <div style={{
                            width: 56, height: 56, borderRadius: '50%',
                            background: 'rgba(37,99,235,0.15)',
                            border: '1px solid rgba(37,99,235,0.25)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            margin: '0 auto 24px',
                        }}>
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="2.5" strokeLinecap="round"
                                style={{ animation: 'spin .8s linear infinite' }}>
                                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                            </svg>
                        </div>
                        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#f1f5f9', margin: '0 0 12px', letterSpacing: '-0.02em' }}>
                            {t('auth.verifyLoading') || 'Перевірка токена…'}
                        </h1>
                        <p style={{ fontSize: 14, color: 'rgba(148,163,184,.6)', margin: 0, lineHeight: 1.6 }}>
                            {t('auth.verifyWait') || 'Будь ласка, зачекайте.'}
                        </p>
                    </>
                )}

                {status === 'success' && (
                    <>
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
                            {t('auth.verifySuccess') || 'Email підтверджено!'}
                        </h1>
                        <p style={{ fontSize: 14, color: 'rgba(148,163,184,.7)', margin: '0 0 28px', lineHeight: 1.6 }}>
                            {message}
                        </p>
                        <Link to="/login" style={{
                            display: 'inline-block',
                            padding: '11px 28px',
                            background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)',
                            borderRadius: 10, color: '#fff', textDecoration: 'none',
                            fontSize: 14, fontWeight: 700,
                            boxShadow: '0 4px 18px rgba(59,130,246,.32)',
                        }}>
                            {t('auth.signInAccount') || 'Увійти в акаунт'}
                        </Link>
                    </>
                )}

                {status === 'error' && (
                    <>
                        <div style={{
                            width: 56, height: 56, borderRadius: '50%',
                            background: 'rgba(239,68,68,0.12)',
                            border: '1px solid rgba(239,68,68,0.22)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            margin: '0 auto 24px',
                        }}>
                            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        </div>
                        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#f1f5f9', margin: '0 0 12px', letterSpacing: '-0.02em' }}>
                            {t('auth.verifyError') || 'Помилка підтвердження'}
                        </h1>
                        <p style={{ fontSize: 14, color: 'rgba(148,163,184,.7)', margin: '0 0 28px', lineHeight: 1.6 }}>
                            {message}
                        </p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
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
                            <p style={{ fontSize: 12, color: 'rgba(148,163,184,.45)', margin: 0 }}>
                                {t('auth.verifyLoginHint') || 'Увійдіть у акаунт, щоб надіслати новий лист верифікації.'}
                            </p>
                        </div>
                    </>
                )}

                <style>{`
                    @keyframes spin { to { transform: rotate(360deg); } }
                `}</style>
            </div>
        </div>
    );
}
