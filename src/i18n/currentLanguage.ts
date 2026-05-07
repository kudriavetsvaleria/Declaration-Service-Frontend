/**
 * Lightweight language singleton for use in non-React tax-engine code.
 * Updated by LanguageProvider whenever the active language changes.
 */
let _lang: string = (() => {
    try {
        const saved = localStorage.getItem('language');
        if (saved && ['en', 'uk'].includes(saved)) return saved;
    } catch {
        // SSR / no localStorage
    }
    return 'uk';
})();

export const getCurrentLanguage = (): string => _lang;
export const setCurrentLanguage = (lang: string): void => { _lang = lang; };
