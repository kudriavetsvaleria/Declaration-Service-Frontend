import { Menu, X, House, User, FileText, CircleHelp, MessageCircle, Languages, FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { Button } from '@/components/ui/button';
import { NavLink, Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';

export function Navigation() {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const { language, setLanguage, t } = useLanguage();
    const { isAuthenticated, isAdmin, user, logout } = useAuth();

    const navItems = [
        { id: 'home', label: t('nav.home'), icon: House, path: '/' },
        { id: 'profile', label: t('nav.profile'), icon: User, path: '/profile' },
        { id: 'admin-validation', label: 'Тестування', icon: FlaskConical, path: '/admin/validation' },
        { id: 'questionnaire', label: t('nav.calculate'), icon: FileText, path: '/calculate' },
        { id: 'faq', label: t('nav.faq'), icon: CircleHelp, path: '/faq' },
        { id: 'support', label: t('nav.support'), icon: MessageCircle, path: '/support' },
    ] as const;

    return (
        <nav className="bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90 shadow-sm border-b border-gray-100 sticky top-0 z-50">
            <div className="max-w-[1440px] mx-auto px-4 lg:px-6">
                <div className="flex justify-between items-center h-[72px]">
                    {/* Logo */}
                    <Link
                        to="/"
                        className="flex items-center space-x-3 hover:opacity-80 transition-opacity whitespace-nowrap"
                    >
                        <div className="w-11 h-11 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-sm">
                            <FileText className="w-6 h-6 text-white" />
                        </div>
                        <span className="font-semibold text-[19px] text-gray-900 leading-none">{t('nav.appName')}</span>
                    </Link>

                    {/* Desktop Navigation */}
                    <div className="hidden lg:flex items-center space-x-1">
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
                                    onClick={() => setMobileMenuOpen(false)}
                                    className={({ isActive }) => cn(
                                        "px-3.5 xl:px-4 py-2.5 rounded-xl transition-colors font-medium text-[15px] xl:text-base whitespace-nowrap",
                                        isActive
                                            ? 'bg-accent text-primary'
                                            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                                    )}
                                >
                                    <span className="whitespace-nowrap">{item.label}</span>
                                </NavLink>
                            ))}

                        <div className="ml-2 flex items-center gap-2">
                            {isAuthenticated ? (
                                <>
                                    <span className="text-sm text-muted-foreground hidden 2xl:inline whitespace-nowrap">
                                        {user?.firstName} {user?.lastName}
                                    </span>
                                    <Button variant="outline" size="sm" className="h-10 px-4" onClick={logout}>
                                        Вийти
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <Button asChild variant="ghost" size="sm" className="h-10 px-4">
                                        <Link to="/login">Вхід</Link>
                                    </Button>
                                    <Button asChild size="sm" className="h-10 px-4">
                                        <Link to="/register">Реєстрація</Link>
                                    </Button>
                                </>
                            )}
                        </div>

                        {/* Language Switcher */}
                        <div className="ml-2">
                            <Select value={language} onValueChange={(val: any) => setLanguage(val)}>
                                <SelectTrigger className="w-[84px] h-10">
                                    <SelectValue placeholder="Lang" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="uk">UA</SelectItem>
                                    <SelectItem value="en">EN</SelectItem>
                                    <SelectItem value="de">DE</SelectItem>
                                    <SelectItem value="nl">NL</SelectItem>
                                    <SelectItem value="pl">PL</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Mobile Menu Button */}
                    <button
                        className="lg:hidden p-2 rounded-lg hover:bg-gray-100"
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        aria-label="Toggle menu"
                    >
                        {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                    </button>
                </div>

                {/* Mobile Navigation */}
                {mobileMenuOpen && (
                    <div className="lg:hidden py-4 border-t border-gray-100">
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
                                    onClick={() => setMobileMenuOpen(false)}
                                    className={({ isActive }) => cn(
                                        "w-full px-4 py-3 flex items-center space-x-3 transition-colors font-medium",
                                        isActive
                                            ? 'bg-accent text-primary'
                                            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                                    )}
                                >
                                    <Icon className="w-5 h-5" />
                                    <span>{item.label}</span>
                                </NavLink>
                            );
                        })}

                        {/* Mobile Language Switcher */}
                        <div className="px-4 py-3 border-t border-gray-100 mt-2">
                            <p className="text-sm text-muted-foreground mb-2 flex items-center">
                                <Languages className="w-4 h-4 mr-2" />
                                Мова
                            </p>
                            <div className="grid grid-cols-5 gap-2">
                                {['uk', 'en', 'de', 'nl', 'pl'].map((lang) => (
                                    <Button
                                        key={lang}
                                        variant={language === lang ? "default" : "outline"}
                                        size="sm"
                                        onClick={() => {
                                            setLanguage(lang as any);
                                            setMobileMenuOpen(false);
                                        }}
                                        className="w-full text-xs"
                                    >
                                        {lang.toUpperCase()}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        <div className="px-4 py-3 border-t border-gray-100 mt-2">
                            {isAuthenticated ? (
                                <Button
                                    variant="outline"
                                    className="w-full"
                                    onClick={() => {
                                        logout();
                                        setMobileMenuOpen(false);
                                    }}
                                >
                                    Вийти
                                </Button>
                            ) : (
                                <div className="grid grid-cols-2 gap-2">
                                    <Button asChild variant="outline" onClick={() => setMobileMenuOpen(false)}>
                                        <Link to="/login">Вхід</Link>
                                    </Button>
                                    <Button asChild onClick={() => setMobileMenuOpen(false)}>
                                        <Link to="/register">Реєстрація</Link>
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </nav >
    );
}
