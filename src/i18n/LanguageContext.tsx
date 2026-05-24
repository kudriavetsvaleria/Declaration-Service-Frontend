import { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { Language, getTranslation } from './translations';
import { setCurrentLanguage } from './currentLanguage';
import { useAuth } from '@/contexts/AuthContext';
import { getLanguage, setLanguage as setLanguageApi } from '@/api/language';

type LanguageContextType = {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: (key: string, params?: Record<string, string>) => string;
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const { isAuthenticated } = useAuth();
    const [language, setLanguageState] = useState<Language>(() => {
        const saved = localStorage.getItem('language');
        if (saved && ['en', 'uk'].includes(saved)) {
            return saved as Language;
        }
        return 'uk';
    });

    // Sync language from API on login
    useEffect(() => {
        if (!isAuthenticated) return;
        getLanguage().then(code => {
            if (code && ['en', 'uk'].includes(code) && code !== language) {
                setLanguageState(code as Language);
            }
        });
    }, [isAuthenticated]);

    useEffect(() => {
        localStorage.setItem('language', language);
        setCurrentLanguage(language);
        if (isAuthenticated) {
            setLanguageApi(language).catch(() => {});
        }
    }, [language, isAuthenticated]);

    const setLanguage = useCallback((lang: Language) => {
        setLanguageState(lang);
    }, []);

    // Stable `t` reference — only changes when `language` actually changes.
    // Without useCallback, `t` is a new function on every render, which causes
    // any useEffect with `t` in deps to re-fire unnecessarily (including autosave).
    const t = useCallback((key: string, params?: Record<string, string>) => {
        return getTranslation(language, key, params);
    }, [language]);

    // Stable context value — only changes when language or helpers change.
    const contextValue = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);

    return (
        <LanguageContext.Provider value={contextValue}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}
