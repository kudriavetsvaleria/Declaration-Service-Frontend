import { Menu, X, House, User, FileText, CircleHelp, MessageCircle, Languages, FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { NavLink, Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';

export function Navigation() {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const { language, setLanguage, t } = useLanguage();
    const { isAuthenticated, isAdmin, user, logout } = useAuth();

    const navItems = [
        { id: 'home',             label: t('nav.home'),      icon: House,       path: '/' },
        { id: 'profile',          label: t('nav.profile'),   icon: User,        path: '/profile' },
        { id: 'admin-validation', label: 'Тестування',       icon: FlaskConical,path: '/admin/validation' },
        { id: 'questionnaire',    label: t('nav.calculate'), icon: FileText,    path: '/calculate' },
        { id: 'faq',              label: t('nav.faq'),       icon: CircleHelp,  path: '/faq' },
        { id: 'support',          label: t('nav.support'),   icon: MessageCircle, path: '/support' },
    ] as const;

    return (
        <nav style={{
            background: 'rgba(6,16,31,0.88)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            borderBottom: '1px solid rgba(255,255,255,0.07)',
            position: 'sticky',
            top: 0,
            zIndex: 50,
        }}>
            <div style={{ maxWidth: 1440, margin: '0 auto', padding: '0 24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 64 }}>

                    {/* Logo */}
                    <Link
                        to="/"
                        style={{
                            display: 'flex', alignItems: 'center', gap: 10,
                            textDecoration: 'none', flexShrink: 0,
                        }}
                    >
                        <div style={{
                            width: 32, height: 32, borderRadius: 8,
                            background: 'rgba(37,99,235,0.18)',
                            border: '1px solid rgba(37,99,235,0.30)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0,
                        }}>
                            <FileText size={15} color="#60a5fa" />
                        </div>
                        <span style={{
                            fontWeight: 800, fontSize: 16, color: '#f1f5f9',
                            letterSpacing: '-0.025em', lineHeight: 1,
                            whiteSpace: 'nowrap',
                        }}>
                            {t('nav.appName')}
                        </span>
                    </Link>

                    {/* Desktop nav links */}
                    <div className="hidden lg:flex" style={{ alignItems: 'center', gap: 2 }}>
                        {navItems
                            .filter((item) => {
                                if (item.path === '/profile') return isAuthenticated;
                                if (item.path === '/admin/validation') return isAuthenticated && isAdmin;
                                return true;
                            })
                            .map((item) => (
                                <NavLink
                                    key={item.id}
                                    to={item.path}
                                    end={item.path === '/'}
                                    onClick={() => setMobileMenuOpen(false)}
                                    style={({ isActive }) => ({
                                        padding: '7px 14px',
                                        borderRadius: 10,
                                        fontSize: 14,
                                        fontWeight: 600,
                                        textDecoration: 'none',
                                        whiteSpace: 'nowrap',
                                        transition: 'all 0.18s',
                                        background: isActive ? 'rgba(37,99,235,0.15)' : 'transparent',
                                        color: isActive ? '#93c5fd' : 'rgba(148,163,184,0.75)',
                                        border: isActive ? '1px solid rgba(37,99,235,0.22)' : '1px solid transparent',
                                    })}
                                    onMouseEnter={e => {
                                        const el = e.currentTarget;
                                        if (!el.getAttribute('aria-current')) {
                                            el.style.color = '#e2e8f0';
                                            el.style.background = 'rgba(255,255,255,0.05)';
                                        }
                                    }}
                                    onMouseLeave={e => {
                                        const el = e.currentTarget;
                                        if (!el.getAttribute('aria-current')) {
                                            el.style.color = 'rgba(148,163,184,0.75)';
                                            el.style.background = 'transparent';
                                        }
                                    }}
                                >
                                    {item.label}
                                </NavLink>
                            ))}
                    </div>

                    {/* Desktop right: auth + language */}
                    <div className="hidden lg:flex" style={{ alignItems: 'center', gap: 8 }}>
                        {isAuthenticated ? (
                            <>
                                <span style={{ fontSize: 13, color: 'rgba(148,163,184,0.55)', whiteSpace: 'nowrap' }}>
                                    {user?.firstName} {user?.lastName}
                                </span>
                                <button
                                    onClick={logout}
                                    className="ds-btn-ghost"
                                    style={{ padding: '8px 18px', fontSize: 13, borderRadius: 10 }}
                                >
                                    Вийти
                                </button>
                            </>
                        ) : (
                            <>
                                <Link to="/login" className="ds-btn-ghost" style={{ padding: '8px 18px', fontSize: 13, borderRadius: 10, textDecoration: 'none' }}>
                                    {t('nav.login') || 'Вхід'}
                                </Link>
                                <Link to="/register" className="ds-btn-primary" style={{ padding: '8px 18px', fontSize: 13, borderRadius: 10, textDecoration: 'none' }}>
                                    {t('nav.register') || 'Реєстрація'}
                                </Link>
                            </>
                        )}

                        {/* Language switcher */}
                        <div style={{ display: 'flex', gap: 2, marginLeft: 4 }}>
                            {(['uk', 'en'] as const).map((lang) => (
                                <button
                                    key={lang}
                                    onClick={() => setLanguage(lang)}
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: 8,
                                        fontSize: 12,
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        transition: 'all 0.18s',
                                        background: language === lang ? 'rgba(37,99,235,0.15)' : 'transparent',
                                        border: language === lang ? '1px solid rgba(37,99,235,0.25)' : '1px solid transparent',
                                        color: language === lang ? '#93c5fd' : 'rgba(148,163,184,0.55)',
                                    }}
                                >
                                    {lang.toUpperCase()}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Mobile menu toggle */}
                    <button
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        aria-label="Toggle menu"
                        className="lg:hidden"
                        style={{
                            padding: 8, borderRadius: 8,
                            background: 'rgba(255,255,255,0.05)',
                            border: '1px solid rgba(255,255,255,0.08)',
                            color: 'rgba(148,163,184,0.70)',
                            cursor: 'pointer',
                        }}
                    >
                        {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                    </button>
                </div>

                {/* Mobile menu dropdown */}
                {mobileMenuOpen && (
                    <div style={{
                        borderTop: '1px solid rgba(255,255,255,0.06)',
                        paddingBottom: 16,
                        background: 'rgba(6,16,31,0.98)',
                    }}>
                        {navItems
                            .filter((item) => {
                                if (item.path === '/profile') return isAuthenticated;
                                if (item.path === '/admin/validation') return isAuthenticated && isAdmin;
                                return true;
                            })
                            .map((item) => {
                                const Icon = item.icon;
                                return (
                                    <NavLink
                                        key={item.id}
                                        to={item.path}
                                        end={item.path === '/'}
                                        onClick={() => setMobileMenuOpen(false)}
                                        style={({ isActive }) => ({
                                            display: 'flex', alignItems: 'center', gap: 12,
                                            padding: '12px 20px',
                                            textDecoration: 'none',
                                            fontSize: 14, fontWeight: 600,
                                            color: isActive ? '#93c5fd' : 'rgba(148,163,184,0.75)',
                                            background: isActive ? 'rgba(37,99,235,0.10)' : 'transparent',
                                            borderLeft: isActive ? '2px solid #2563eb' : '2px solid transparent',
                                        })}
                                    >
                                        <Icon size={17} />
                                        {item.label}
                                    </NavLink>
                                );
                            })}

                        {/* Mobile auth */}
                        <div style={{ padding: '12px 20px 4px', borderTop: '1px solid rgba(255,255,255,0.06)', marginTop: 8, display: 'flex', gap: 8 }}>
                            {isAuthenticated ? (
                                <button
                                    onClick={() => { logout(); setMobileMenuOpen(false); }}
                                    className="ds-btn-ghost"
                                    style={{ flex: 1, padding: '10px 16px', fontSize: 13, borderRadius: 10, justifyContent: 'center' }}
                                >
                                    Вийти
                                </button>
                            ) : (
                                <>
                                    <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="ds-btn-ghost"
                                        style={{ flex: 1, padding: '10px 16px', fontSize: 13, borderRadius: 10, textDecoration: 'none', justifyContent: 'center', display: 'inline-flex', alignItems: 'center' }}>
                                        {t('nav.login') || 'Вхід'}
                                    </Link>
                                    <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="ds-btn-primary"
                                        style={{ flex: 1, padding: '10px 16px', fontSize: 13, borderRadius: 10, textDecoration: 'none', justifyContent: 'center', display: 'inline-flex', alignItems: 'center' }}>
                                        {t('nav.register') || 'Реєстрація'}
                                    </Link>
                                </>
                            )}
                        </div>

                        {/* Mobile language switcher */}
                        <div style={{ padding: '8px 20px', display: 'flex', gap: 6 }}>
                            <Languages size={14} color="rgba(148,163,184,0.40)" style={{ alignSelf: 'center', flexShrink: 0 }} />
                            {(['uk', 'en'] as const).map((lang) => (
                                <button
                                    key={lang}
                                    onClick={() => { setLanguage(lang); setMobileMenuOpen(false); }}
                                    style={{
                                        padding: '6px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                                        background: language === lang ? 'rgba(37,99,235,0.15)' : 'rgba(255,255,255,0.04)',
                                        border: language === lang ? '1px solid rgba(37,99,235,0.25)' : '1px solid rgba(255,255,255,0.08)',
                                        color: language === lang ? '#93c5fd' : 'rgba(148,163,184,0.55)',
                                        transition: 'all 0.18s',
                                    }}
                                >
                                    {lang.toUpperCase()}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </nav>
    );
}
