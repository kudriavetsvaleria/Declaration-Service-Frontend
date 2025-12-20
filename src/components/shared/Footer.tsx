import { useLanguage } from '../../i18n/LanguageContext';

export function Footer() {
    const { t } = useLanguage();

    return (
        <footer className="bg-white border-t border-gray-200 mt-16">
            <div className="max-w-6xl mx-auto px-4 py-8 text-center text-gray-600">
                <p>{t('footer.copyright')}</p>
                <p className="mt-2">{t('footer.disclaimer')}</p>
            </div>
        </footer>
    );
}
