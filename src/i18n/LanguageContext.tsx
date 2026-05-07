import { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { Language, getTranslation } from './translations';
import { setCurrentLanguage } from './currentLanguage';

type LanguageContextType = {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: (key: string, params?: Record<string, string>) => string;
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState<Language>(() => {
        // Get language from localStorage or default to Ukrainian
        const saved = localStorage.getItem('language');
        if (saved && ['en', 'uk'].includes(saved)) {
            return saved as Language;
        }
        return 'uk';
    });

    useEffect(() => {
        // Save language preference to localStorage and sync singleton for tax engines
        localStorage.setItem('language', language);
        setCurrentLanguage(language);
    }, [language]);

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
