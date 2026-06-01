import { useEffect, useState, useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogFooter, AlertDialogTitle, AlertDialogDescription, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { LogOut, Globe, Lock, Trash2, Check, FileText, ChevronRight, User, Settings, FolderOpen, Plus, Shield, Clock, CalendarDays, Palette, Sun, Moon, Download } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { resendVerificationEmail, changePassword } from "@/api/auth";
import { useToastContext } from "@/components/ToastProvider";
import { useNavigate } from "react-router-dom";
import { listDeclarations, deleteDeclaration } from "@/api/declarations";
import type { DeclarationDto } from "@/api/declarations";
import { deriveFacts } from "@/lib/tax/facts";
import { getCountryTaxSystem, getCountryCurrency } from "@/lib/tax/core/country-registry";
import { buildTaxReportHtml } from "@/lib/tax/exports/taxReportExport";
import { useTheme } from "@/hooks/useTheme";

const SESSION_DRAFT_KEY = 'tax_wizard_session_v4';
const DECLS_CACHE_KEY = (uid: string) => `decl_cache_v1_${uid}`;
const MAX_DRAFTS = 5;

const COUNTRY_FLAGS: Record<string, string> = {
  PL: '🇵🇱', BG: '🇧🇬', DE: '🇩🇪', ES: '🇪🇸', FR: '🇫🇷', UA: '🇺🇦', CZ: '🇨🇿',
};

// Tax filing deadlines per country (month 1-based, day)
const TAX_DEADLINES: Record<string, { month: number; day: number; label: string }> = {
  PL: { month: 4,  day: 30, label: 'Польща (PIT)' },
  BG: { month: 4,  day: 30, label: 'Болгарія (ГДД)' },
  UA: { month: 5,  day: 1,  label: 'Україна' },
  DE: { month: 7,  day: 31, label: 'Німеччина' },
  ES: { month: 6,  day: 30, label: 'Іспанія' },
  FR: { month: 5,  day: 31, label: 'Франція' },
};

function getDeadline(country: string, taxYear: number): { date: Date; label: string } | null {
  const d = TAX_DEADLINES[country];
  if (!d) return null;
  return { date: new Date(taxYear + 1, d.month - 1, d.day), label: d.label };
}

function formatDeadline(date: Date, locale = 'uk-UA'): string {
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

function deadlineStatus(date: Date): 'overdue' | 'soon' | 'ok' {
  const now = new Date();
  const diff = (date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  if (diff < 0) return 'overdue';
  if (diff <= 30) return 'soon';
  return 'ok';
}

type Tab = 'declarations' | 'profile' | 'settings';


export function ProfilePage() {
  const [tab, setTab]               = useState<Tab>('declarations');
  const [drafts, setDrafts]         = useState<DeclarationDto[]>([]);
  const [resendSent, setResendSent] = useState(false);
  const [resending, setResending]   = useState(false);
  const [oldPw, setOldPw]           = useState('');
  const [newPw, setNewPw]           = useState('');
  const [confirmPw, setConfirmPw]   = useState('');
  const [pwLoading, setPwLoading]   = useState(false);
  const [showOld, setShowOld]       = useState(false);
  const [showNew, setShowNew]       = useState(false);
  const [editFirst, setEditFirst]       = useState('');
  const [editLast, setEditLast]         = useState('');
  const [profileDirty, setProfileDirty] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [draftToDelete, setDraftToDelete] = useState<DeclarationDto | null>(null);
  const [reportUrls, setReportUrls] = useState<Record<string, string>>({});

  const { language, setLanguage, t } = useLanguage();
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';
  const locale = language === 'en' ? 'en-GB' : 'uk-UA';

  const TABS = [
    { id: 'declarations' as Tab, label: t('profile.tabDeclarations') || 'Декларації',   icon: <FolderOpen size={14} /> },
    { id: 'profile'      as Tab, label: t('profile.tabProfile')      || 'Профіль',      icon: <User size={14} /> },
    { id: 'settings'     as Tab, label: t('profile.tabSettings')     || 'Налаштування', icon: <Settings size={14} /> },
  ];
  const { user, logout, updateProfile } = useAuth();
  const { showError, showSuccess } = useToastContext();
  const navigate = useNavigate();

  // Sync profile fields from user
  useEffect(() => {
    setEditFirst(user?.firstName || '');
    setEditLast(user?.lastName   || '');
    setProfileDirty(false);
  }, [user?.firstName, user?.lastName]);

  async function reloadDrafts() {
    try {
      const items = await listDeclarations();
      let sorted = items
        .filter(d => d.status === 'Draft')
        .sort((a, b) => new Date(b.updatedAtUtc ?? b.createdAtUtc).getTime() - new Date(a.updatedAtUtc ?? a.createdAtUtc).getTime());
      // If the wizard updated the country more recently than the API response (race condition
      // between unmount-save and this fetch), prefer the wizard's cached country code.
      if (user?.id) {
        try {
          const raw = localStorage.getItem(DECLS_CACHE_KEY(user.id));
          if (raw) {
            const cached: Array<{ id: string; countryCode: string; _wizardUpdatedAt?: number }> = JSON.parse(raw);
            sorted = sorted.map(d => {
              const c = cached.find(x => x.id === d.id);
              if (c?._wizardUpdatedAt && c.countryCode !== d.countryCode) {
                const apiTime = d.updatedAtUtc ? new Date(d.updatedAtUtc).getTime() : 0;
                if (c._wizardUpdatedAt > apiTime) return { ...d, countryCode: c.countryCode };
              }
              return d;
            });
          }
        } catch {}
      }
      setDrafts(sorted);
      if (user?.id) {
        try { localStorage.setItem(DECLS_CACHE_KEY(user.id), JSON.stringify(sorted)); } catch {}
      }
    } catch { setDrafts([]); }
  }

  useEffect(() => {
    if (!user?.id) return;
    // Show cached declarations immediately while API loads
    try {
      const cached = localStorage.getItem(DECLS_CACHE_KEY(user.id));
      if (cached) setDrafts(JSON.parse(cached));
    } catch {}
    reloadDrafts();
  }, [user?.id]);

  const initials = useMemo(() => {
    if (user?.firstName && user?.lastName)
      return (user.firstName[0] + user.lastName[0]).toUpperCase();
    return (user?.username || '??').slice(0, 2).toUpperCase();
  }, [user]);

  const displayName = user?.firstName && user?.lastName
    ? `${user.firstName} ${user.lastName}`
    : `@${user?.username ?? ''}`;

  const lastLoginText = useMemo(() => {
    if (!user?.lastLoginAtUtc) return null;
    const d = new Date(user.lastLoginAtUtc);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 2)  return t('profile.loginJustNow') || 'щойно';
    if (diffMin < 60) return `${diffMin} ${t('profile.loginMinAgo') || 'хв тому'}`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24)   return `${diffH} ${t('profile.loginHourAgo') || 'год тому'}`;
    return d.toLocaleDateString(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  }, [user?.lastLoginAtUtc, t, locale]);

  function handleCancelEdit() {
    setEditFirst(user?.firstName || '');
    setEditLast(user?.lastName   || '');
    setProfileDirty(false);
    setIsEditingProfile(false);
  }

  async function saveProfile() {
    if (!profileDirty) { setIsEditingProfile(false); return; }
    setProfileSaving(true);
    try {
      await updateProfile({
        firstName: editFirst.trim(),
        lastName:  editLast.trim(),
      });
      showSuccess(t('profile.profileSaved') || 'Профіль збережено');
      setIsEditingProfile(false);
    } catch (err) {
      showError(err instanceof Error ? err.message : (t('profile.profileSaveError') || 'Не вдалося зберегти'));
    } finally { setProfileSaving(false); }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPw !== confirmPw) { showError(t('profile.passwordMismatch') || "Паролі не збігаються"); return; }
    if (newPw.length < 6)    { showError(t('profile.passwordTooShort') || "Пароль занадто короткий"); return; }
    setPwLoading(true);
    try {
      await changePassword({ oldPassword: oldPw, newPassword: newPw });
      showSuccess(t('profile.passwordChanged') || "Пароль змінено");
      setOldPw(''); setNewPw(''); setConfirmPw('');
    } catch (err) {
      showError(err instanceof Error ? err.message : (t('profile.wrongPassword') || "Невірний старий пароль"));
    } finally { setPwLoading(false); }
  }

  function handleReport(draft: DeclarationDto) {
    if (reportUrls[draft.id]) {
      window.open(reportUrls[draft.id], '_blank');
      return;
    }
    try {
      const snap = JSON.parse(draft.profileSnapshot || '{}');
      const profile = snap.profile ?? snap;
      const country = profile.residencePeriods?.[0]?.country || draft.countryCode || 'BG';
      const facts = deriveFacts(profile);
      const system = getCountryTaxSystem(country);
      const residence = system.determineResidence(profile, facts);
      const obligations = system.determineObligations(profile, facts, residence);
      const calc = system.calculateTax(profile);
      const currency = getCountryCurrency(country);
      const html = buildTaxReportHtml(profile, calc, residence, obligations, currency);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      setReportUrls(prev => ({ ...prev, [draft.id]: url }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `tax-report-${country.toLowerCase()}-${profile.taxYear}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      // silently fail — draft data incomplete
    }
  }

  function isDraftComplete(draft: DeclarationDto): boolean {
    try {
      const snap = JSON.parse(draft.profileSnapshot || '{}');
      const visited: string[] = snap.visitedSteps || [];
      return visited.includes('summary');
    } catch { return false; }
  }

  function saveSessionDraftAndStartNew() {
    sessionStorage.removeItem(SESSION_DRAFT_KEY);
    navigate('/calculate');
  }

  const mark = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    set(e.target.value); setProfileDirty(true);
  };

  const inp = (extra?: React.CSSProperties): React.CSSProperties => ({
    width: '100%', boxSizing: 'border-box',
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.09)',
    borderRadius: 10, color: 'var(--foreground)', fontSize: 14, outline: 'none',
    padding: '10px 14px', transition: 'border-color .18s',
    ...extra,
  });

  const EyeOff = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>;
  const EyeOn  = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>;

  return (
    <div style={{ background: 'var(--background)', minHeight: '100vh', transition: 'background 0.25s, color 0.25s' }}>
      <style>{`
        .pf-inp:focus { border-color: rgba(59,130,246,.6) !important; box-shadow: 0 0 0 3px rgba(59,130,246,.1); }
        .pf-inp::placeholder { color: var(--muted-foreground); opacity: 0.5; }
        .pf-tab { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border-radius: 8px; border: 1px solid transparent; cursor: pointer; font-size: 13px; font-weight: 500; transition: all .18s; background: transparent; color: var(--muted-foreground); width: 100%; }
        .pf-tab:hover { background: var(--accent); color: var(--foreground); }
        .pf-tab.active { background: var(--secondary); color: var(--foreground); font-weight: 600; border-color: var(--border); box-shadow: 0 1px 8px rgba(0,0,0,0.1); }
        .pf-card { background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 22px 26px; }
        .pf-row { display: flex; align-items: center; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid var(--border); }
        .pf-row:last-child { border-bottom: none; padding-bottom: 0; }
        .pf-row:first-child { padding-top: 0; }
        .pf-draft { transition: background .15s, border-color .15s; }
        .pf-draft:hover { background: var(--accent) !important; border-color: var(--border) !important; }
        .pf-btn-open:hover { background: var(--accent) !important; }
        .pf-btn-del:hover { background: rgba(239,68,68,.12) !important; }
        .pf-logout:hover { background: rgba(239,68,68,.1) !important; border-color: rgba(239,68,68,.3) !important; color: #f87171 !important; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .pf-layout { padding: 48px 60px 80px; display: grid; grid-template-columns: 220px 1fr; gap: 40px; align-items: start; }
        .pf-sidebar { position: sticky; top: 88px; }
        @media (max-width: 1023px) {
          .pf-layout { grid-template-columns: 1fr; padding: 28px 20px 60px; gap: 28px; }
          .pf-sidebar { position: static; top: auto; }
        }
        @media (max-width: 480px) {
          .pf-layout { padding: 16px 14px 48px; gap: 20px; }
        }
      `}</style>

      <div className="pf-layout">

        {/* ── LEFT SIDEBAR ── */}
        <div className="pf-sidebar">

          <div style={{ marginBottom: 24, paddingBottom: 20, borderBottom: '1px solid var(--border)' }}>
            <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'linear-gradient(135deg,#1d4ed8,#7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 800, color: '#fff', boxShadow: '0 0 0 2px rgba(99,102,241,0.25), 0 8px 20px rgba(29,78,216,0.3)', marginBottom: 10 }}>{initials}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--foreground)', letterSpacing: '-0.02em' }}>{displayName}</span>
              {user?.role === 'Admin' && (
                <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 100, background: 'rgba(245,158,11,.12)', border: '1px solid rgba(245,158,11,.22)', color: '#fbbf24', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <Shield style={{ width: 9, height: 9 }} />Admin
                </span>
              )}
            </div>
            <p style={{ margin: '3px 0 0', fontSize: 12, color: 'var(--muted-foreground)', wordBreak: 'break-all' }}>
              {user?.email || `@${user?.username}`}
            </p>
            {lastLoginText && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 7 }}>
                <Clock style={{ width: 11, height: 11, color: 'var(--muted-foreground)', flexShrink: 0 }} />
                <span style={{ fontSize: 11, color: 'rgba(148,163,184,.35)' }}>{t('profile.loginPrefix') || 'Вхід:'} {lastLoginText}</span>
              </div>
            )}
          </div>

          {/* Email banner compact */}
          {user && !user.emailConfirmed && user.email && (
            <div style={{ background: 'rgba(234,179,8,.07)', border: '1px solid rgba(234,179,8,.2)', borderRadius: 10, padding: '10px 14px', marginBottom: 16 }}>
              <p style={{ margin: '0 0 7px', fontSize: 12, color: '#fde68a', lineHeight: 1.4 }}>{t('profile.emailNotVerified') || '⚠ Email не підтверджено'}</p>
              {!resendSent
                ? <button onClick={() => { setResending(true); resendVerificationEmail().then(() => setResendSent(true)).catch(() => showError(t('profile.resendError') || "Помилка")).finally(() => setResending(false)); }} disabled={resending}
                    style={{ background: 'rgba(234,179,8,.15)', border: '1px solid rgba(234,179,8,.25)', borderRadius: 7, color: '#fbbf24', fontSize: 11.5, fontWeight: 600, padding: '5px 12px', cursor: 'pointer', width: '100%' }}>
                    {resending ? (t('profile.resending') || 'Надсилаємо…') : (t('profile.resend') || 'Надіслати повторно')}
                  </button>
                : <span style={{ fontSize: 11.5, color: 'rgba(253,230,138,.5)' }}>{t('profile.resent') || 'Надіслано ✓'}</span>
              }
            </div>
          )}

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 12 }}>
            {TABS.map(t => (
              <button key={t.id} className={`pf-tab${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>
                {t.icon}{t.label}
              </button>
            ))}
          </nav>

          <button onClick={logout} className="pf-logout"
            style={{ display: 'flex', alignItems: 'center', gap: 7, width: '100%', padding: '9px 14px', borderRadius: 9, border: '1px solid rgba(239,68,68,.15)', background: 'transparent', color: 'rgba(239,68,68,.55)', fontSize: 13, fontWeight: 500, cursor: 'pointer', transition: 'all .18s' }}>
            <LogOut style={{ width: 14, height: 14 }} /> {t('profile.logout') || 'Вийти'}
          </button>
        </div>

        {/* ── RIGHT CONTENT ── */}
        <div>

          {/* ══ DECLARATIONS ══ */}
          {tab === 'declarations' && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--foreground)' }}>{t('profile.savedDeclarations') || 'Збережені декларації'}</h2>
                  {user?.role !== 'Admin' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 5 }}>
                      <div style={{ display: 'flex', gap: 3 }}>
                        {Array.from({ length: MAX_DRAFTS }).map((_, i) => (
                          <div key={i} style={{ width: 18, height: 4, borderRadius: 2, background: i < drafts.length ? '#3b82f6' : 'var(--border)', transition: 'background .2s' }} />
                        ))}
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
                        {drafts.length}/{MAX_DRAFTS}
                      </span>
                    </div>
                  )}
                </div>
                <button onClick={saveSessionDraftAndStartNew}
                  disabled={drafts.length >= MAX_DRAFTS}
                  title={drafts.length >= MAX_DRAFTS ? 'Досягнуто ліміт 5 чернеток. Видаліть стару.' : undefined}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 18px', borderRadius: 9, border: 'none', background: drafts.length >= MAX_DRAFTS ? 'var(--muted)' : 'linear-gradient(135deg,#1d4ed8,#3b82f6)', color: drafts.length >= MAX_DRAFTS ? 'var(--muted-foreground)' : '#fff', fontSize: 13, fontWeight: 600, cursor: drafts.length >= MAX_DRAFTS ? 'not-allowed' : 'pointer', boxShadow: drafts.length >= MAX_DRAFTS ? 'none' : '0 4px 14px rgba(29,78,216,0.35)', transition: 'all .2s' }}>
                  <Plus style={{ width: 14, height: 14 }} /> {t('profile.newCalculation') || 'Новий розрахунок'}
                </button>
              </div>

              {drafts.length === 0 ? (
                <div className="pf-card" style={{ textAlign: 'center', padding: '60px 0' }}>
                  <div style={{ width: 52, height: 52, margin: '0 auto 16px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FileText style={{ width: 24, height: 24, color: 'var(--muted-foreground)' }} />
                  </div>
                  <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'rgba(241,245,249,.3)' }}>{t('profile.noDeclarations') || 'Декларацій ще немає'}</p>
                  <p style={{ margin: '6px 0 20px', fontSize: 13, color: 'rgba(148,163,184,.22)' }}>{t('profile.noDeclarationsHint') || 'Заповніть розрахунок - він збережеться автоматично'}</p>
                  <button onClick={saveSessionDraftAndStartNew}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 20px', borderRadius: 9, border: '1px solid rgba(59,130,246,.3)', background: 'rgba(59,130,246,.08)', color: '#93c5fd', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                    {t('profile.startCalculation') || 'Розпочати розрахунок'}
                  </button>
                </div>
              ) : (
                <div className="pf-card" style={{ padding: 0, overflow: 'hidden' }}>
                  {drafts.map((draft, i) => {
                    const country = draft.countryCode || '';
                    const taxYear = draft.taxYear;
                    const flag    = COUNTRY_FLAGS[country] ?? '📄';
                    const date    = new Date(draft.updatedAtUtc ?? draft.createdAtUtc);
                    const deadline = country && taxYear ? getDeadline(country, taxYear) : null;
                    const dlStatus = deadline ? deadlineStatus(deadline.date) : null;
                    const dlColor = dlStatus === 'overdue' ? '#f87171' : dlStatus === 'soon' ? '#fbbf24' : '#6ee7b7';
                    const dlBg    = dlStatus === 'overdue' ? 'rgba(239,68,68,.1)'   : dlStatus === 'soon' ? 'rgba(245,158,11,.1)' : 'rgba(16,185,129,.08)';
                    const dlBorder= dlStatus === 'overdue' ? 'rgba(239,68,68,.2)'   : dlStatus === 'soon' ? 'rgba(245,158,11,.2)' : 'rgba(16,185,129,.18)';
                    return (
                      <div key={draft.id} className="pf-draft"
                        style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 22px', borderBottom: i < drafts.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none', cursor: 'pointer', background: 'transparent' }}
                        onClick={() => navigate(`/calculate?draft=${draft.id}`)}>
                        <div style={{ width: 42, height: 42, borderRadius: 11, flexShrink: 0, background: country ? 'rgba(99,102,241,.15)' : 'rgba(255,255,255,0.05)', border: `1px solid ${country ? 'rgba(99,102,241,.25)' : 'rgba(255,255,255,0.08)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, color: country ? '#a5b4fc' : 'var(--muted-foreground)', letterSpacing: '0.03em' }}>
                          {country || <FileText style={{ width: 16, height: 16 }} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{draft.name || `Чернетка ${new Date(draft.createdAtUtc).toLocaleDateString()}`}</span>
                            {country && (
                              <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 100, background: 'rgba(99,102,241,.12)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,.2)', flexShrink: 0 }}>
                                {country}{taxYear ? ` · ${taxYear}` : ''}
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 5, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 12, color: 'rgba(148,163,184,.38)' }}>
                              {date.toLocaleDateString(locale, { day: 'numeric', month: 'long' })} {t('profile.atTime') || 'о'} {date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {deadline && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, padding: '2px 8px', borderRadius: 100, background: dlBg, color: dlColor, border: `1px solid ${dlBorder}`, flexShrink: 0 }}>
                                <CalendarDays style={{ width: 10, height: 10 }} />
                                {t('profile.deadlinePrefix') || 'Дедлайн:'} {formatDeadline(deadline.date, locale)}
                                {dlStatus === 'overdue' && (t('profile.deadlineOverdue') || ' · прострочено')}
                                {dlStatus === 'soon'    && (t('profile.deadlineSoon')    || ' · незабаром')}
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexShrink: 0, alignItems: 'center' }} onClick={e => e.stopPropagation()}>
                          {(() => {
                            const complete = isDraftComplete(draft);
                            const downloaded = !!reportUrls[draft.id];
                            return (
                              <button
                                onClick={() => complete && handleReport(draft)}
                                title={complete ? (downloaded ? (language === 'uk' ? 'Відкрити звіт' : 'Open report') : (language === 'uk' ? 'Завантажити звіт' : 'Download report')) : (language === 'uk' ? 'Заповніть декларацію до кінця' : 'Complete the declaration first')}
                                style={{ padding: '7px 11px', borderRadius: 8, border: `1px solid ${complete ? 'rgba(99,102,241,.3)' : 'rgba(255,255,255,0.07)'}`, background: complete ? 'rgba(99,102,241,.1)' : 'rgba(255,255,255,0.03)', color: complete ? '#a5b4fc' : 'rgba(148,163,184,.3)', cursor: complete ? 'pointer' : 'default', display: 'flex', alignItems: 'center', transition: 'all .15s' }}>
                                {downloaded
                                  ? <FileText style={{ width: 13, height: 13 }} />
                                  : <Download style={{ width: 13, height: 13 }} />}
                              </button>
                            );
                          })()}
                          <button onClick={() => navigate(`/calculate?draft=${draft.id}`)} className="pf-btn-open"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '7px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.09)', background: 'rgba(255,255,255,0.04)', color: 'var(--foreground)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', transition: 'all .15s' }}>
                            <ChevronRight style={{ width: 12, height: 12 }} /> {t('profile.openDraft') || 'Відкрити'}
                          </button>
                          <button onClick={() => { setDraftToDelete(draft); setDeleteConfirmOpen(true); }} className="pf-btn-del"
                            style={{ padding: '7px 11px', borderRadius: 8, border: '1px solid rgba(239,68,68,.2)', background: 'rgba(239,68,68,.06)', color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', transition: 'all .15s' }}>
                            <Trash2 style={{ width: 13, height: 13 }} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ══ PROFILE ══ */}
          {tab === 'profile' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--foreground)' }}>{t('profile.profileTitle') || 'Профіль'}</h2>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                {/* Account info */}
                <div className="pf-card">
                  <p style={{ margin: '0 0 14px', fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.accountSection') || 'Акаунт'}</p>
                  <div className="pf-row">
                    <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>{t('profile.usernameLabel') || 'Нікнейм'}</span>
                    <code style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)', fontFamily: 'monospace' }}>@{user?.username}</code>
                  </div>
                  <div className="pf-row">
                    <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>{t('profile.emailLabel') || 'Email'}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: user?.email ? 'var(--foreground)' : 'var(--muted-foreground)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {user?.email || (t('profile.emailNotSet') || 'Не вказано')}
                    </span>
                  </div>
                  <div className="pf-row">
                    <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>{t('profile.roleLabel') || 'Роль'}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)' }}>{user?.role === 'Admin' ? (t('profile.roleAdmin') || '⭐ Адміністратор') : (t('profile.roleUser') || '👤 Користувач')}</span>
                  </div>
                  <div className="pf-row">
                    <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>{t('profile.authMethod') || 'Авторизація'}</span>
                    {user?.hasGoogleAuth
                      ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--foreground)' }}>
                          <svg width="13" height="13" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                          Google
                        </span>
                      : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--foreground)' }}>
                          <Lock style={{ width: 12, height: 12, color: '#818cf8' }} /> {t('profile.authPassword') || 'Пароль'}
                        </span>
                    }
                  </div>
                </div>

                {/* Personal data */}
                <div className="pf-card" style={{ display: 'flex', flexDirection: 'column' }}>
                  <p style={{ margin: '0 0 14px', fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.personalData') || 'Особисті дані'}</p>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {([
                      { label: t('profile.firstNameLabel') || "Ім'я",    val: editFirst, set: setEditFirst, ph: t('profile.firstNamePh') || "Ім'я" },
                      { label: t('profile.lastNameLabel')  || 'Прізвище', val: editLast,  set: setEditLast,  ph: t('profile.lastNamePh')  || 'Прізвище' },
                    ] as const).map(({ label, val, set, ph }) => (
                      <div key={label}>
                        <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 5 }}>{label}</label>
                        {isEditingProfile ? (
                          <input
                            className="pf-inp"
                            value={val}
                            onChange={mark(set as (v: string) => void)}
                            placeholder={ph}
                            style={inp({ padding: '7px 11px', fontSize: 13 })}
                            onKeyDown={e => { if (e.key === 'Enter' && profileDirty) saveProfile(); }}
                          />
                        ) : (
                          <div style={{ padding: '7px 11px', fontSize: 13, fontWeight: 500, color: val ? 'var(--foreground)' : 'var(--muted-foreground)', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, minHeight: 36, display: 'flex', alignItems: 'center' }}>
                            {val || <span style={{ opacity: 0.35 }}>{ph}</span>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Buttons pinned to bottom */}
                  <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid var(--border)', display: 'grid', gridTemplateColumns: isEditingProfile ? '1fr 1fr' : '1fr', gap: 8 }}>
                    {!isEditingProfile ? (
                      <button
                        onClick={() => setIsEditingProfile(true)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '7px 0', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--secondary)', color: 'var(--foreground)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        {t('profile.editButton') || 'Редагувати'}
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={handleCancelEdit}
                          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '7px 0', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--secondary)', color: 'var(--muted-foreground)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                        >
                          {t('common.cancel') || 'Скасувати'}
                        </button>
                        <button
                          onClick={saveProfile}
                          disabled={profileSaving}
                          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '7px 0', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: profileSaving ? 'not-allowed' : 'pointer', opacity: profileSaving ? 0.7 : 1, boxShadow: '0 3px 10px rgba(29,78,216,0.3)' }}
                        >
                          <Check style={{ width: 12, height: 12 }} />
                          {profileSaving ? (t('profile.saving') || 'Збереження…') : (t('profile.saveChanges') || 'Зберегти')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══ SETTINGS ══ */}
          {tab === 'settings' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>

              {/* Language card */}
              <div className="pf-card">
                <p style={{ margin: '0 0 16px', fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.languageSection') || 'Мова інтерфейсу'}</p>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <Globe style={{ width: 15, height: 15, color: 'var(--muted-foreground)' }} />
                    <span style={{ fontSize: 13, color: 'var(--foreground)' }}>{t('profile.languageLabel') || 'Мова'}</span>
                  </div>
                  <div style={{ width: 160 }}>
                    <Select value={language} onValueChange={(val: any) => setLanguage(val)}>
                      <SelectTrigger style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.09)', color: 'var(--foreground)', borderRadius: 9, height: 37, fontSize: 13 }}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="uk">🇺🇦 Українська</SelectItem>
                        <SelectItem value="en">🇬🇧 English</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Theme card */}
              <div className="pf-card">
                <p style={{ margin: '0 0 16px', fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.themeSection') || 'Оформлення'}</p>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <Palette style={{ width: 15, height: 15, color: 'var(--muted-foreground)' }} />
                    <span style={{ fontSize: 13, color: 'var(--foreground)' }}>{t('profile.themeLabel') || 'Тема інтерфейсу'}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 4, background: 'var(--secondary)', borderRadius: 10, padding: 4 }}>
                    {([
                      { val: 'light' as const, icon: Sun,  label: t('profile.themeLight') || 'Світла' },
                      { val: 'dark'  as const, icon: Moon, label: t('profile.themeDark')  || 'Темна'  },
                    ] as const).map(({ val, icon: Icon, label }) => (
                      <button
                        key={val}
                        onClick={() => setTheme(val)}
                        title={label}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 6,
                          padding: '6px 12px', borderRadius: 7, fontSize: 12, fontWeight: 600,
                          cursor: 'pointer', border: 'none', transition: 'all 0.18s',
                          background: theme === val ? 'var(--primary)' : 'transparent',
                          color: theme === val ? '#fff' : 'var(--muted-foreground)',
                          boxShadow: theme === val ? '0 2px 8px rgba(0,0,0,0.15)' : 'none',
                        }}
                      >
                        <Icon size={13} strokeWidth={2.5} />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {!user?.hasGoogleAuth ? (
                <div className="pf-card">
                  <p style={{ margin: '0 0 16px', fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.passwordSection') || 'Зміна паролю'}</p>
                  <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {[
                      { label: t('profile.currentPassword') || 'Поточний пароль', val: oldPw,     set: setOldPw,     show: showOld, toggle: () => setShowOld(p => !p) },
                      { label: t('profile.newPassword')     || 'Новий пароль',    val: newPw,     set: setNewPw,     show: showNew, toggle: () => setShowNew(p => !p) },
                      { label: t('profile.confirmPasswordLabel') || 'Підтвердження', val: confirmPw, set: setConfirmPw, show: showNew, toggle: () => setShowNew(p => !p) },
                    ].map(({ label, val, set, show, toggle }, i) => (
                      <div key={i}>
                        <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 7 }}>{label}</label>
                        <div style={{ position: 'relative' }}>
                          <input className="pf-inp" type={show ? 'text' : 'password'} value={val}
                            onChange={e => set(e.target.value)} placeholder="••••••••" required style={inp({ paddingRight: 42 })} />
                          <button type="button" onClick={toggle} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(100,116,139,.5)', display: 'flex', padding: 2 }}>
                            {show ? <EyeOff /> : <EyeOn />}
                          </button>
                        </div>
                      </div>
                    ))}
                    <button type="submit" disabled={pwLoading}
                      style={{ marginTop: 4, padding: '10px 0', borderRadius: 10, border: 'none', cursor: pwLoading ? 'not-allowed' : 'pointer', background: pwLoading ? 'rgba(37,99,235,.4)' : 'linear-gradient(135deg,#1d4ed8,#3b82f6)', color: '#fff', fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: pwLoading ? 0.7 : 1 }}>
                      {pwLoading && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ animation: 'spin .8s linear infinite' }}><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>}
                      {pwLoading ? (t('profile.changingPassword') || 'Зберігаємо…') : (t('profile.changePassword') || 'Змінити пароль')}
                    </button>
                  </form>
                </div>
              ) : (
                <div className="pf-card">
                  <p style={{ margin: '0 0 16px', fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.googlePasswordSection') || 'Пароль'}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, color: 'var(--muted-foreground)' }}>
                    <Lock style={{ width: 14, height: 14 }} />
                    <span style={{ fontSize: 13 }}>{t('profile.googlePasswordHint') || 'Вхід через Google - пароль не використовується'}</span>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>{/* end right */}
      </div>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          color: 'var(--foreground)',
          maxWidth: 400,
        }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ color: 'var(--foreground)', fontSize: 16, fontWeight: 700 }}>
              {t('wizard.drafts.deleteConfirm') || 'Видалити чернетку?'}
            </AlertDialogTitle>
            <AlertDialogDescription style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>
              «{draftToDelete?.name || `Чернетка ${new Date(draftToDelete?.createdAtUtc ?? '').toLocaleDateString()}`}»
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel style={{
              background: 'var(--secondary)',
              border: '1px solid var(--border)',
              color: 'var(--foreground)',
              borderRadius: 8,
              fontSize: 13,
            }}>
              {t('common.cancel') || 'Скасувати'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!draftToDelete) return;
                deleteDeclaration(draftToDelete.id)
                  .then(() => {
                    setDrafts(prev => {
                      const next = prev.filter(d => d.id !== draftToDelete!.id);
                      if (user?.id) {
                        try { localStorage.setItem(DECLS_CACHE_KEY(user.id), JSON.stringify(next)); } catch {}
                      }
                      return next;
                    });
                    showSuccess(t('profile.deleted') || 'Видалено');
                  })
                  .catch(() => showError(t('wizard.drafts.deleteError') || 'Не вдалося видалити'))
                  .finally(() => setDraftToDelete(null));
              }}
              style={{
                background: 'rgba(239,68,68,0.15)',
                border: '1px solid rgba(239,68,68,0.35)',
                color: '#f87171',
                borderRadius: 8,
                fontSize: 13,
              }}
            >
              {t('wizard.drafts.delete') || 'Видалити'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
