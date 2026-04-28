import { useEffect, useMemo, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { User, FileText, Settings, LogOut, RefreshCw } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { createDeclaration, listDeclarations, type DeclarationDto } from "@/api/declarations";
import { useToastContext } from "@/components/ToastProvider";
import { getCountryTaxSystem } from "@/lib/tax/core/country-registry";
import { getValidationCase } from "@/lib/tax/test-registry";

function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("uk-UA", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}

const TABS = [
  { id: 'data',         icon: User,     label: 'Профіль' },
  { id: 'declarations', icon: FileText, label: 'Декларації' },
  { id: 'settings',     icon: Settings, label: 'Налаштування' },
] as const;

type TabId = typeof TABS[number]['id'];

const GLASS_CARD: React.CSSProperties = {
  background: 'rgba(255,255,255,0.035)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 20,
  backdropFilter: 'blur(8px)',
};

const DATA_FIELD: React.CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.06)',
  borderRadius: 12,
  padding: '14px 16px',
};

export function ProfilePage() {
  const [activeTab, setActiveTab] = useState<TabId>("data");
  const [declarations, setDeclarations] = useState<DeclarationDto[]>([]);
  const [loadingDeclarations, setLoadingDeclarations] = useState(false);
  const [openedCaseId, setOpenedCaseId] = useState<string | null>(null);
  const { language, setLanguage } = useLanguage();
  const { user, isAdmin, logout } = useAuth();
  const { showError, showSuccess } = useToastContext();

  const hasSeededCases = useMemo(
    () => declarations.some((d) => !!getValidationCase(d.countryCode, d.taxYear)),
    [declarations]
  );

  async function loadDeclarations() {
    setLoadingDeclarations(true);
    try {
      const items = await listDeclarations();
      setDeclarations(items);
    } catch (error) {
      showError(error instanceof Error ? error.message : "Не вдалося завантажити декларації");
    } finally {
      setLoadingDeclarations(false);
    }
  }

  async function onCreateDeclaration() {
    try {
      const created = await createDeclaration({ taxYear: new Date().getFullYear(), countryCode: "PL" });
      setDeclarations((prev) => [created, ...prev]);
      showSuccess("Нову декларацію створено");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Не вдалося створити декларацію");
    }
  }

  useEffect(() => { loadDeclarations(); }, []);

  return (
    <div className="dark" style={{ background: '#06101f', minHeight: '100vh' }}>

      {/* Hero */}
      <section style={{ position: 'relative', overflow: 'hidden', padding: '64px 0 48px' }}>
        <div className="ds-hero-glow ds-hero-glow--1" />
        <div className="ds-hero-glow ds-hero-glow--2" />
        <div className="ds-container" style={{ position: 'relative', zIndex: 2 }}>
          <p className="ds-label" style={{ textAlign: 'left', marginBottom: 10 }}>КАБІНЕТ</p>
          <h1 style={{
            fontFamily: "'Inter', sans-serif", fontWeight: 800,
            fontSize: 'clamp(28px, 3.5vw, 44px)', lineHeight: 1.1,
            letterSpacing: '-0.03em', color: '#f1f5f9', margin: '0 0 10px',
          }}>
            Особистий кабінет
          </h1>
          <p style={{ color: 'rgba(241,245,249,0.45)', fontSize: 16, margin: 0 }}>
            Ваш профіль, історія декларацій та налаштування.
          </p>
        </div>
      </section>

      {/* Layout */}
      <div className="ds-container" style={{ paddingBottom: 80 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 20, alignItems: 'start' }}>

          {/* Sidebar */}
          <div style={{ ...GLASS_CARD, padding: '16px 12px', position: 'sticky', top: 88 }}>
            {TABS.map(({ id, icon: Icon, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                    padding: '11px 14px', borderRadius: 12, border: 'none', cursor: 'pointer',
                    marginBottom: 4,
                    background: active ? 'rgba(37,99,235,0.20)' : 'transparent',
                    color: active ? '#93c5fd' : 'rgba(241,245,249,0.55)',
                    fontSize: 14, fontWeight: active ? 700 : 500,
                    transition: 'all 0.18s',
                  }}
                  onMouseEnter={e => { if (!active) (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.06)'; }}
                  onMouseLeave={e => { if (!active) (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
                >
                  <Icon style={{ width: 16, height: 16, flexShrink: 0 }} />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Content */}
          <div>

            {/* Profile Data Tab */}
            {activeTab === "data" && (
              <div style={{ ...GLASS_CARD, padding: '28px 32px' }}>
                <h2 style={{ color: '#f1f5f9', fontSize: 18, fontWeight: 800, margin: '0 0 24px', letterSpacing: '-0.02em' }}>
                  Дані користувача
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  {[
                    { label: "Ім'я",    value: user?.firstName },
                    { label: 'Прізвище', value: user?.lastName },
                    { label: 'Email',   value: user?.email },
                    { label: 'Роль',    value: user?.role },
                  ].map(({ label, value }) => (
                    <div key={label} style={DATA_FIELD}>
                      <p style={{ color: 'rgba(148,163,184,0.60)', fontSize: 12, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', margin: '0 0 6px' }}>
                        {label}
                      </p>
                      <p style={{ color: '#f1f5f9', fontSize: 15, fontWeight: 600, margin: 0 }}>
                        {value || '—'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Declarations Tab */}
            {activeTab === "declarations" && (
              <div style={{ ...GLASS_CARD, padding: '28px 32px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
                  <h2 style={{ color: '#f1f5f9', fontSize: 18, fontWeight: 800, margin: 0, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FileText style={{ width: 18, height: 18, color: '#60a5fa' }} />
                    Історія декларацій
                  </h2>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={loadDeclarations}
                      disabled={loadingDeclarations}
                      className="ds-btn-ghost"
                      style={{ padding: '9px 16px', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, borderRadius: 10 }}
                    >
                      <RefreshCw style={{ width: 14, height: 14 }} />
                      Оновити
                    </button>
                    <button
                      onClick={onCreateDeclaration}
                      className="ds-btn-primary"
                      style={{ padding: '9px 16px', fontSize: 13, borderRadius: 10 }}
                    >
                      + Нова декларація
                    </button>
                  </div>
                </div>

                {loadingDeclarations ? (
                  <p style={{ color: 'rgba(148,163,184,0.55)', fontSize: 14 }}>Завантаження...</p>
                ) : declarations.length === 0 ? (
                  <div style={{
                    textAlign: 'center', padding: '40px 0',
                    color: 'rgba(148,163,184,0.45)', fontSize: 14,
                  }}>
                    <FileText style={{ width: 40, height: 40, margin: '0 auto 12px', opacity: 0.3 }} />
                    <p style={{ margin: 0 }}>Ще немає декларацій.</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {declarations.map((decl) => {
                      const testCase = getValidationCase(decl.countryCode, decl.taxYear);
                      const canCompare = isAdmin && !!testCase;
                      const systemResult = testCase ? getCountryTaxSystem(testCase.countryCode).calculateTax(testCase.profile) : null;
                      const systemTax = systemResult ? systemResult.estimatedTaxBGN : 0;
                      const manualTax = testCase?.manual.estimatedTax || 0;
                      const diff = systemTax - manualTax;
                      const isOpened = openedCaseId === decl.id;

                      return (
                        <div
                          key={decl.id}
                          style={{
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid rgba(255,255,255,0.07)',
                            borderRadius: 14,
                            padding: '16px 18px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                            <h3 style={{ color: '#f1f5f9', fontSize: 14, fontWeight: 700, margin: 0 }}>
                              Декларація {decl.taxYear} ({decl.countryCode})
                            </h3>
                            <span style={{
                              padding: '3px 10px', borderRadius: 100, fontSize: 11, fontWeight: 700,
                              background: decl.status === 'Submitted' ? 'rgba(74,222,128,0.12)' : 'rgba(251,191,36,0.12)',
                              color: decl.status === 'Submitted' ? '#4ade80' : '#fbbf24',
                              border: `1px solid ${decl.status === 'Submitted' ? 'rgba(74,222,128,0.25)' : 'rgba(251,191,36,0.25)'}`,
                            }}>
                              {decl.status}
                            </span>
                          </div>

                          {testCase && (
                            <p style={{ color: 'rgba(148,163,184,0.60)', fontSize: 12.5, margin: '6px 0 0' }}>{testCase.title}</p>
                          )}
                          <p style={{ color: 'rgba(148,163,184,0.40)', fontSize: 11.5, margin: '4px 0 0' }}>
                            Створено: {new Date(decl.createdAtUtc).toLocaleString()}
                          </p>

                          {canCompare && (
                            <div style={{ marginTop: 10 }}>
                              <button
                                onClick={() => setOpenedCaseId((prev) => (prev === decl.id ? null : decl.id))}
                                className="ds-btn-ghost"
                                style={{ padding: '7px 14px', fontSize: 12, borderRadius: 8 }}
                              >
                                {isOpened ? 'Сховати порівняння' : 'Порівняти ручний і системний розрахунок'}
                              </button>
                            </div>
                          )}

                          {canCompare && isOpened && testCase && (
                            <div style={{
                              marginTop: 14, padding: '16px',
                              background: 'rgba(37,99,235,0.07)',
                              border: '1px solid rgba(37,99,235,0.18)',
                              borderRadius: 12,
                            }}>
                              <h4 style={{ color: '#f1f5f9', fontSize: 13, fontWeight: 700, margin: '0 0 12px' }}>{testCase.shortDescription}</h4>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 10 }}>
                                {[
                                  { label: 'Ручний (еталон)', value: formatMoney(manualTax, testCase.manual.currency) },
                                  { label: 'Розрахунок сайту', value: formatMoney(systemTax, testCase.manual.currency) },
                                  { label: 'Різниця', value: formatMoney(diff, testCase.manual.currency), color: Math.abs(diff) <= testCase.manual.tolerance ? '#4ade80' : '#f87171' },
                                ].map(({ label, value, color }) => (
                                  <div key={label} style={{ ...DATA_FIELD, padding: '10px 12px' }}>
                                    <p style={{ color: 'rgba(148,163,184,0.55)', fontSize: 11, margin: '0 0 4px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</p>
                                    <p style={{ color: color || '#f1f5f9', fontSize: 14, fontWeight: 700, margin: 0 }}>{value}</p>
                                  </div>
                                ))}
                              </div>

                              <div style={{ ...DATA_FIELD, padding: '12px 14px', marginBottom: 8 }}>
                                <p style={{ color: 'rgba(148,163,184,0.55)', fontSize: 11, fontWeight: 700, margin: '0 0 6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Пояснення</p>
                                <p style={{ color: 'rgba(148,163,184,0.70)', fontSize: 13, margin: 0, lineHeight: 1.6 }}>{testCase.manual.notes}</p>
                              </div>

                              {systemResult && (
                                <div style={{ ...DATA_FIELD, padding: '12px 14px', marginBottom: 8 }}>
                                  <p style={{ color: 'rgba(148,163,184,0.55)', fontSize: 11, fontWeight: 700, margin: '0 0 6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Calculation confidence</p>
                                  <p style={{
                                    fontSize: 14, fontWeight: 700, margin: '0 0 6px',
                                    color: systemResult.calculationConfidence.level === 'HIGH' ? '#4ade80'
                                         : systemResult.calculationConfidence.level === 'MEDIUM' ? '#fbbf24' : '#f87171',
                                  }}>
                                    {systemResult.calculationConfidence.level}
                                  </p>
                                  <ul style={{ margin: 0, paddingLeft: 16, color: 'rgba(148,163,184,0.60)', fontSize: 12.5, lineHeight: 1.7 }}>
                                    {systemResult.calculationConfidence.reasons.map((reason) => (
                                      <li key={reason}>{reason}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              <div style={{ ...DATA_FIELD, padding: '12px 14px' }}>
                                <p style={{ color: 'rgba(148,163,184,0.55)', fontSize: 11, fontWeight: 700, margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Офіційні джерела</p>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                  {testCase.manual.references.map((ref) => (
                                    <a
                                      key={ref.url}
                                      href={ref.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      style={{ color: '#60a5fa', fontSize: 13, textDecoration: 'underline', textDecorationColor: 'rgba(96,165,250,0.35)' }}
                                    >
                                      {ref.label}
                                    </a>
                                  ))}
                                </div>
                              </div>

                              <p style={{ color: 'rgba(148,163,184,0.35)', fontSize: 11.5, margin: '10px 0 0', lineHeight: 1.6 }}>
                                Вхідні дані кейсу зафіксовані в тестовому профілі і автоматично подаються в той самий калькулятор, що й у wizard.
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {isAdmin && hasSeededCases && (
                  <div style={{
                    marginTop: 16, padding: '12px 16px',
                    background: 'rgba(37,99,235,0.07)',
                    border: '1px solid rgba(37,99,235,0.18)',
                    borderRadius: 12, fontSize: 13,
                    color: 'rgba(148,163,184,0.70)',
                  }}>
                    В акаунті доступні 10 підготовлених кейсів для тестування польської логіки.
                  </div>
                )}
              </div>
            )}

            {/* Settings Tab */}
            {activeTab === "settings" && (
              <div style={{ ...GLASS_CARD, padding: '28px 32px' }}>
                <h2 style={{ color: '#f1f5f9', fontSize: 18, fontWeight: 800, margin: '0 0 28px', letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Settings style={{ width: 18, height: 18, color: '#818cf8' }} />
                  Налаштування
                </h2>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                  <div>
                    <p style={{ color: 'rgba(148,163,184,0.70)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 10px' }}>
                      Мова інтерфейсу
                    </p>
                    <div style={{ maxWidth: 220 }}>
                      <Select value={language} onValueChange={(val: any) => setLanguage(val)}>
                        <SelectTrigger style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)', color: '#f1f5f9', borderRadius: 10 }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="uk">Українська</SelectItem>
                          <SelectItem value="en">English</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div style={{ paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                    <button
                      onClick={logout}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        padding: '10px 20px', borderRadius: 10, border: '1px solid rgba(239,68,68,0.30)',
                        background: 'rgba(239,68,68,0.07)', color: '#f87171',
                        fontSize: 14, fontWeight: 600, cursor: 'pointer', transition: 'all 0.18s',
                      }}
                      onMouseEnter={e => {
                        (e.currentTarget as HTMLButtonElement).style.background = 'rgba(239,68,68,0.15)';
                        (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(239,68,68,0.50)';
                      }}
                      onMouseLeave={e => {
                        (e.currentTarget as HTMLButtonElement).style.background = 'rgba(239,68,68,0.07)';
                        (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(239,68,68,0.30)';
                      }}
                    >
                      <LogOut style={{ width: 15, height: 15 }} />
                      Вийти з акаунта
                    </button>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>

    </div>
  );
}
