import { Menu, X, House, User, FileText, CircleHelp, MessageCircle, Languages, FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/hooks/useTheme';
import { ThemeToggle } from '../ThemeToggle';

export function Navigation() {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const { language, setLanguage, t } = useLanguage();
    const { isAuthenticated, isAdmin, user, logout } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const navBg = isDark
        ? 'rgba(6,16,31,0.88)'
        : 'rgba(255,255,255,0.90)';
    const navBorder = isDark
        ? 'rgba(255,255,255,0.07)'
        : 'rgba(0,0,0,0.08)';
    const linkColor = isDark ? 'rgba(148,163,184,0.75)' : '#64748b';
    const linkHoverBg = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
    const linkHoverColor = isDark ? '#e2e8f0' : '#0f172a';
    const activeBg = isDark ? 'rgba(37,99,235,0.15)' : 'rgba(0,86,179,0.10)';
    const activeColor = isDark ? '#93c5fd' : '#0056b3';
    const activeBorder = isDark ? 'rgba(37,99,235,0.22)' : 'rgba(0,86,179,0.20)';
    const logoTextColor = isDark ? '#f1f5f9' : '#0f172a';
    const userNameColor = isDark ? 'rgba(148,163,184,0.55)' : '#64748b';
    const mobileDropBg = isDark ? 'rgba(6,16,31,0.98)' : 'rgba(255,255,255,0.98)';
    const mobileBtnBg = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
    const mobileBtnBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    const mobileBtnColor = isDark ? 'rgba(148,163,184,0.70)' : '#64748b';

    const navItems = [
        { id: 'home',             label: t('nav.home'),      icon: House,         path: '/' },
        { id: 'profile',          label: t('nav.profile'),   icon: User,          path: '/profile' },
        { id: 'questionnaire',    label: t('nav.calculate'), icon: FileText,      path: '/calculate' },
        { id: 'faq',              label: t('nav.faq'),       icon: CircleHelp,    path: '/faq' },
        { id: 'support',          label: t('nav.support'),   icon: MessageCircle, path: '/support' },
        { id: 'admin-validation', label: t('nav.testing'),   icon: FlaskConical,  path: '/admin/validation' },
    ] as const;

    return (
        <nav style={{
            background: navBg,
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            borderBottom: `1px solid ${navBorder}`,
            position: 'sticky',
            top: 0,
            zIndex: 50,
            transition: 'background 0.25s, border-color 0.25s',
        }}>
            <div style={{ maxWidth: 1440, margin: '0 auto', padding: '0 32px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 72 }}>

                    {/* Logo */}
                    <Link
                        to="/"
                        style={{
                            display: 'flex', alignItems: 'center', gap: 12,
                            textDecoration: 'none', flexShrink: 0,
                        }}
                    >
                        <div style={{
                            width: 38, height: 38, borderRadius: 10,
                            background: isDark ? 'rgba(37,99,235,0.18)' : 'rgba(0,86,179,0.10)',
                            border: isDark ? '1px solid rgba(37,99,235,0.30)' : '1px solid rgba(0,86,179,0.20)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0,
                        }}>
                            <FileText size={18} color={isDark ? '#60a5fa' : '#0056b3'} />
                        </div>
                        <span style={{
                            fontWeight: 800, fontSize: 18, color: logoTextColor,
                            letterSpacing: '-0.025em', lineHeight: 1,
                            whiteSpace: 'nowrap',
                            transition: 'color 0.25s',
                        }}>
                            {t('nav.appName')}
                        </span>
                    </Link>

                    {/* Desktop nav links */}
                    <div className="hidden lg:flex" style={{ alignItems: 'center', gap: 4 }}>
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
                                        padding: '9px 18px',
                                        borderRadius: 11,
                                        fontSize: 15,
                                        fontWeight: 600,
                                        textDecoration: 'none',
                                        whiteSpace: 'nowrap',
                                        transition: 'all 0.18s',
                                        background: isActive ? activeBg : 'transparent',
                                        color: isActive ? activeColor : linkColor,
                                        border: isActive ? `1px solid ${activeBorder}` : '1px solid transparent',
                                    })}
                                    onMouseEnter={e => {
                                        const el = e.currentTarget;
                                        if (!el.getAttribute('aria-current')) {
                                            el.style.color = linkHoverColor;
                                            el.style.background = linkHoverBg;
                                        }
                                    }}
                                    onMouseLeave={e => {
                                        const el = e.currentTarget;
                                        if (!el.getAttribute('aria-current')) {
                                            el.style.color = linkColor;
                                            el.style.background = 'transparent';
                                        }
                                    }}
                                >
                                    {item.label}
                                </NavLink>
                            ))}
                    </div>

                    {/* Desktop right: auth + language + theme */}
                    <div className="hidden lg:flex" style={{ alignItems: 'center', gap: 10 }}>
                        {isAuthenticated ? (
                            <span style={{ fontSize: 15, color: userNameColor, whiteSpace: 'nowrap', transition: 'color 0.25s' }}>
                                {user?.firstName} {user?.lastName}
                            </span>
                        ) : (
                            <>
                                <Link to="/login" className="ds-btn-ghost" style={{ padding: '9px 20px', fontSize: 15, borderRadius: 11, textDecoration: 'none' }}>
                                    {t('nav.login') || 'Вхід'}
                                </Link>
                                <Link to="/register" className="ds-btn-primary" style={{ padding: '9px 20px', fontSize: 15, borderRadius: 11, textDecoration: 'none' }}>
                                    {t('nav.register') || 'Реєстрація'}
                                </Link>
                            </>
                        )}

                        {/* Language switcher */}
                        <div style={{ display: 'flex', gap: 3, marginLeft: 4 }}>
                            {(['uk', 'en'] as const).map((lang) => (
                                <button
                                    key={lang}
                                    onClick={() => setLanguage(lang)}
                                    aria-label={lang === 'uk' ? 'Українська мова' : 'English language'}
                                    aria-pressed={language === lang}
                                    style={{
                                        padding: '7px 13px',
                                        borderRadius: 9,
                                        fontSize: 13,
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        transition: 'all 0.18s',
                                        background: language === lang ? activeBg : 'transparent',
                                        border: language === lang ? `1px solid ${activeBorder}` : '1px solid transparent',
                                        color: language === lang ? activeColor : linkColor,
                                    }}
                                >
                                    {lang.toUpperCase()}
                                </button>
                            ))}
                        </div>

                        {/* Theme toggle */}
                        <ThemeToggle size="sm" />
                    </div>

                    {/* Mobile menu toggle */}
                    <button
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        aria-label="Toggle menu"
                        className="lg:hidden"
                        style={{
                            padding: 8, borderRadius: 8,
                            background: mobileBtnBg,
                            border: `1px solid ${mobileBtnBorder}`,
                            color: mobileBtnColor,
                            cursor: 'pointer',
                            transition: 'background 0.2s, color 0.2s',
                        }}
                    >
                        {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                    </button>
                </div>

                {/* Mobile menu dropdown */}
                {mobileMenuOpen && (
                    <div style={{
                        borderTop: `1px solid ${navBorder}`,
                        paddingBottom: 16,
                        background: mobileDropBg,
                        transition: 'background 0.25s',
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
                                            color: isActive ? activeColor : linkColor,
                                            background: isActive ? activeBg : 'transparent',
                                            borderLeft: isActive ? `2px solid ${activeColor}` : '2px solid transparent',
                                        })}
                                    >
                                        <Icon size={17} />
                                        {item.label}
                                    </NavLink>
                                );
                            })}

                        {/* Mobile auth */}
                        <div style={{ padding: '12px 20px 4px', borderTop: `1px solid ${navBorder}`, marginTop: 8, display: 'flex', gap: 8 }}>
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

                        {/* Mobile language + theme */}
                        <div style={{ padding: '8px 20px', display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Languages size={14} color={linkColor} style={{ flexShrink: 0 }} />
                            {(['uk', 'en'] as const).map((lang) => (
                                <button
                                    key={lang}
                                    onClick={() => { setLanguage(lang); setMobileMenuOpen(false); }}
                                    style={{
                                        padding: '6px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                                        background: language === lang ? activeBg : mobileBtnBg,
                                        border: language === lang ? `1px solid ${activeBorder}` : `1px solid ${mobileBtnBorder}`,
                                        color: language === lang ? activeColor : linkColor,
                                        transition: 'all 0.18s',
                                    }}
                                >
                                    {lang.toUpperCase()}
                                </button>
                            ))}
                            <div style={{ marginLeft: 'auto' }}>
                                <ThemeToggle size="sm" />
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </nav>
    );
}
