import { useLanguage } from '../../i18n/LanguageContext';

export function Footer() {
    const { t } = useLanguage();

    return (
        <footer style={{
            background: '#06101f',
            borderTop: '1px solid rgba(255,255,255,0.06)',
        }}>
            <div style={{
                maxWidth: 1200,
                margin: '0 auto',
                padding: '20px 24px',
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                flexWrap: 'wrap',
            }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'rgba(241,245,249,0.55)', letterSpacing: '-0.01em' }}>
                    {t('nav.appName')}
                </span>
                <span style={{ fontSize: 12, color: 'rgba(148,163,184,0.35)' }}>
                    {t('footer.copyright')}
                </span>
            </div>
        </footer>
    );
}
