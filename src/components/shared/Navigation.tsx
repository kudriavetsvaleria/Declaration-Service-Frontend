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
        <nav className="bg-white shadow-sm sticky top-0 z-50">
            <div className="max-w-6xl mx-auto px-4">
                <div className="flex justify-between items-center h-16">
                    {/* Logo */}
                    <Link
                        to="/"
                        className="flex items-center space-x-2 hover:opacity-80 transition-opacity"
                    >
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                            <FileText className="w-6 h-6 text-white" />
                        </div>
                        <span className="font-semibold text-gray-900">{t('nav.appName')}</span>
                    </Link>

                    {/* Desktop Navigation */}
                    <div className="hidden md:flex items-center space-x-1">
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
                                        "px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors font-medium",
                                        isActive
                                            ? 'bg-accent text-primary'
                                            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                                    )}
                                >
                                    <Icon className="w-4 h-4" />
                                    <span>{item.label}</span>
                                </NavLink>
                            );
                        })}

                        <div className="ml-2 flex items-center gap-2">
                            {isAuthenticated ? (
                                <>
                                    <span className="text-sm text-muted-foreground hidden lg:inline">
                                        {user?.firstName} {user?.lastName}
                                    </span>
                                    <Button variant="outline" size="sm" onClick={logout}>
                                        Вийти
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <Button asChild variant="ghost" size="sm">
                                        <Link to="/login">Вхід</Link>
                                    </Button>
                                    <Button asChild size="sm">
                                        <Link to="/register">Реєстрація</Link>
                                    </Button>
                                </>
                            )}
                        </div>

                        {/* Language Switcher */}
                        <div className="ml-2">
                            <Select value={language} onValueChange={(val: any) => setLanguage(val)}>
                                <SelectTrigger className="w-[80px] h-9">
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
                        className="md:hidden p-2 rounded-lg hover:bg-gray-100"
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        aria-label="Toggle menu"
                    >
                        {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                    </button>
                </div>

                {/* Mobile Navigation */}
                {mobileMenuOpen && (
                    <div className="md:hidden py-4 border-t border-gray-100">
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
