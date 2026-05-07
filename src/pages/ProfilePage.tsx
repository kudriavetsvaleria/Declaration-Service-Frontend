import { useEffect, useState, useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogFooter, AlertDialogTitle, AlertDialogDescription, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { LogOut, Globe, Lock, Trash2, Check, FileText, ChevronRight, User, Settings, FolderOpen, Plus, Shield, Clock, CalendarDays } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { resendVerificationEmail, changePassword } from "@/api/auth";
import { useToastContext } from "@/components/ToastProvider";
import { useNavigate } from "react-router-dom";
import type { TaxProfile } from "@/lib/tax/types";
import type { StepId } from "@/lib/wizard/types";

type WizardDraft = {
  id: string;
  name: string;
  profile: TaxProfile;
  currentStepId: StepId;
  visitedSteps?: StepId[];
  updatedAt: number;
};

const SESSION_DRAFT_KEY = 'tax_wizard_session_v4';
function getAccountDraftsKey(userId: string) {
  return `tax_wizard_account_${userId}_drafts_v1`;
}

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
  const [drafts, setDrafts]         = useState<WizardDraft[]>([]);
  const [resendSent, setResendSent] = useState(false);
  const [resending, setResending]   = useState(false);
  const [oldPw, setOldPw]           = useState('');
  const [newPw, setNewPw]           = useState('');
  const [confirmPw, setConfirmPw]   = useState('');
  const [pwLoading, setPwLoading]   = useState(false);
  const [showOld, setShowOld]       = useState(false);
  const [showNew, setShowNew]       = useState(false);
  const [editFirst, setEditFirst]   = useState('');
  const [editLast, setEditLast]     = useState('');
  const [editDob, setEditDob]       = useState('');
  const [editCountry, setEditCountry] = useState('');
  const [profileDirty, setProfileDirty] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [showLimitWarning, setShowLimitWarning] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [draftToDelete, setDraftToDelete] = useState<WizardDraft | null>(null);

  const { language, setLanguage, t } = useLanguage();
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
    setEditDob(user?.dateOfBirth  || '');
    setEditCountry(user?.countryCode || '');
    setProfileDirty(false);
  }, [user?.firstName, user?.lastName, user?.dateOfBirth, user?.countryCode]);

  function reloadDrafts(uid: string) {
    try {
      const raw = localStorage.getItem(getAccountDraftsKey(uid));
      const parsed: WizardDraft[] = raw ? JSON.parse(raw) : [];
      setDrafts([...parsed].sort((a, b) => b.updatedAt - a.updatedAt));
    } catch { setDrafts([]); }
  }

  useEffect(() => {
    if (!user?.id) return;
    reloadDrafts(user.id);
  }, [user?.id]);

  // Refresh drafts when user returns to this tab (after wizard session)
  useEffect(() => {
    if (!user?.id) return;
    const onFocus = () => reloadDrafts(user.id!);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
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

  async function saveProfile() {
    if (!profileDirty) return;
    setProfileSaving(true);
    try {
      await updateProfile({
        firstName:   editFirst.trim(),
        lastName:    editLast.trim(),
        countryCode: editCountry || null,
        dateOfBirth: editDob    || null,
      });
      showSuccess(t('profile.profileSaved') || 'Профіль збережено');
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

  function saveSessionDraftAndStartNew() {
    // Reload fresh from localStorage first (wizard might have updated it)
    const freshDrafts: WizardDraft[] = (() => {
      if (!user?.id) return drafts;
      try {
        const raw = localStorage.getItem(getAccountDraftsKey(user.id));
        return raw ? JSON.parse(raw) : drafts;
      } catch { return drafts; }
    })();

    // Block if already at limit
    if (freshDrafts.length >= 5) {
      setDrafts([...freshDrafts].sort((a, b) => b.updatedAt - a.updatedAt));
      setShowLimitWarning(true);
      return;
    }
    setShowLimitWarning(false);

    if (user?.id) {
      try {
        const raw = sessionStorage.getItem(SESSION_DRAFT_KEY);
        if (raw) {
          const sessionData = JSON.parse(raw);
          // Save if there's meaningful progress (country chosen or incomes entered)
          const hasProgress =
            (sessionData?.profile?.residencePeriods?.length ?? 0) > 0 ||
            (sessionData?.profile?.incomes?.length ?? 0) > 0;
          if (hasProgress) {
            const accountKey = getAccountDraftsKey(user.id);
            const draftId   = sessionData.id   || `draft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const draftName = sessionData.name  || `${t('profile.draftDefaultName') || 'Чернетка'} ${new Date().toLocaleDateString(locale)}`;
            const draft: WizardDraft = {
              id: draftId, name: draftName,
              profile: sessionData.profile,
              currentStepId: sessionData.currentStepId || 'residence_country',
              visitedSteps: sessionData.visitedSteps,
              updatedAt: sessionData.updatedAt || Date.now(),
            };
            const filtered = freshDrafts.filter(d => d.id !== draftId);
            if (filtered.length < 5) {
              const updated = [draft, ...filtered].slice(0, 5);
              localStorage.setItem(accountKey, JSON.stringify(updated));
              setDrafts([...updated].sort((a, b) => b.updatedAt - a.updatedAt));
            }
          }
        }
      } catch { /* ignore */ }
    }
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
    borderRadius: 10, color: '#f1f5f9', fontSize: 14, outline: 'none',
    padding: '10px 14px', transition: 'border-color .18s',
    ...extra,
  });

  const EyeOff = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>;
  const EyeOn  = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>;

  return (
    <div className="dark" style={{ background: '#06101f', minHeight: '100vh' }}>
      <style>{`
        .pf-inp:focus { border-color: rgba(59,130,246,.6) !important; box-shadow: 0 0 0 3px rgba(59,130,246,.1); }
        .pf-inp::placeholder { color: rgba(100,116,139,.4); }
        .pf-tab { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border-radius: 8px; border: 1px solid transparent; cursor: pointer; font-size: 13px; font-weight: 500; transition: all .18s; background: transparent; color: rgba(148,163,184,.55); width: 100%; }
        .pf-tab:hover { background: rgba(255,255,255,0.05); color: #cbd5e1; }
        .pf-tab.active { background: rgba(255,255,255,0.08); color: #f1f5f9; font-weight: 600; border-color: rgba(255,255,255,0.1); box-shadow: 0 1px 8px rgba(0,0,0,0.2); }
        .pf-card { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07); border-radius: 16px; padding: 22px 26px; }
        .pf-row { display: flex; align-items: center; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid rgba(255,255,255,0.045); }
        .pf-row:last-child { border-bottom: none; padding-bottom: 0; }
        .pf-row:first-child { padding-top: 0; }
        .pf-draft { transition: background .15s, border-color .15s; }
        .pf-draft:hover { background: rgba(255,255,255,0.04) !important; border-color: rgba(255,255,255,0.1) !important; }
        .pf-btn-open:hover { background: rgba(255,255,255,0.07) !important; }
        .pf-btn-del:hover { background: rgba(239,68,68,.12) !important; }
        .pf-logout:hover { background: rgba(239,68,68,.1) !important; border-color: rgba(239,68,68,.3) !important; color: #f87171 !important; }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      <div style={{ padding: '48px 60px 80px', display: 'grid', gridTemplateColumns: '220px 1fr', gap: 40, alignItems: 'start' }}>

        {/* ── LEFT SIDEBAR ── */}
        <div style={{ position: 'sticky', top: 88 }}>

          <div style={{ marginBottom: 24, paddingBottom: 20, borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
            <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'linear-gradient(135deg,#1d4ed8,#7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 800, color: '#fff', boxShadow: '0 0 0 2px rgba(99,102,241,0.25), 0 8px 20px rgba(29,78,216,0.3)', marginBottom: 10 }}>{initials}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#f1f5f9', letterSpacing: '-0.02em' }}>{displayName}</span>
              {user?.role === 'Admin' && (
                <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 100, background: 'rgba(245,158,11,.12)', border: '1px solid rgba(245,158,11,.22)', color: '#fbbf24', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <Shield style={{ width: 9, height: 9 }} />Admin
                </span>
              )}
            </div>
            <p style={{ margin: '3px 0 0', fontSize: 12, color: 'rgba(148,163,184,.4)', wordBreak: 'break-all' }}>
              {user?.email || `@${user?.username}`}
            </p>
            {lastLoginText && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 7 }}>
                <Clock style={{ width: 11, height: 11, color: 'rgba(148,163,184,.3)', flexShrink: 0 }} />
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
            style={{ display: 'flex', alignItems: 'center', gap: 7, width: '100%', padding: '9px 14px', borderRadius: 9, border: '1px solid rgba(239,68,68,.15)', background: 'transparent', color: 'rgba(248,113,113,.6)', fontSize: 13, fontWeight: 500, cursor: 'pointer', transition: 'all .18s' }}>
            <LogOut style={{ width: 14, height: 14 }} /> {t('profile.logout') || 'Вийти'}
          </button>
        </div>

        {/* ── RIGHT CONTENT ── */}
        <div>

          {/* ══ DECLARATIONS ══ */}
          {tab === 'declarations' && (
            <div>
              {showLimitWarning && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, background: 'rgba(245,158,11,.08)', border: '1px solid rgba(245,158,11,.25)', borderRadius: 12, padding: '14px 18px', marginBottom: 18 }}>
                  <span style={{ fontSize: 18, lineHeight: 1, flexShrink: 0 }}>⚠</span>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: '0 0 4px', fontSize: 13.5, fontWeight: 700, color: '#fbbf24' }}>{t('profile.limitTitle') || 'Досягнуто ліміту 5 декларацій'}</p>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'rgba(253,230,138,.65)', lineHeight: 1.5 }}>
                      {t('profile.limitHint') || 'Видаліть одну зі збережених декларацій нижче, щоб розпочати новий розрахунок.'}
                    </p>
                  </div>
                  <button onClick={() => setShowLimitWarning(false)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(253,230,138,.4)', fontSize: 16, lineHeight: 1, padding: '2px 4px', flexShrink: 0 }}>✕</button>
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#f1f5f9' }}>{t('profile.savedDeclarations') || 'Збережені декларації'}</h2>
                  <p style={{ margin: '3px 0 0', fontSize: 12.5, color: drafts.length >= 5 ? 'rgba(245,158,11,.6)' : 'rgba(148,163,184,.4)' }}>
                    {drafts.length} {t('profile.declarationCount') || 'з 5'}{drafts.length >= 5 ? (t('profile.limitReached') || ' · ліміт досягнуто') : (t('profile.autoSaveOn') || ' · автозбереження увімкнено')}
                  </p>
                </div>
                <button onClick={saveSessionDraftAndStartNew}
                  title={drafts.length >= 5 ? 'Видаліть одну декларацію, щоб створити нову' : undefined}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 18px', borderRadius: 9, border: drafts.length >= 5 ? '1px solid rgba(245,158,11,.4)' : 'none', background: drafts.length >= 5 ? 'rgba(245,158,11,.12)' : 'linear-gradient(135deg,#1d4ed8,#3b82f6)', color: drafts.length >= 5 ? '#fbbf24' : '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', boxShadow: drafts.length >= 5 ? 'none' : '0 4px 14px rgba(29,78,216,0.35)' }}>
                  <Plus style={{ width: 14, height: 14 }} /> {t('profile.newCalculation') || 'Новий розрахунок'}
                </button>
              </div>

              {drafts.length === 0 ? (
                <div className="pf-card" style={{ textAlign: 'center', padding: '60px 0' }}>
                  <div style={{ width: 52, height: 52, margin: '0 auto 16px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FileText style={{ width: 24, height: 24, color: 'rgba(148,163,184,.3)' }} />
                  </div>
                  <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'rgba(241,245,249,.3)' }}>{t('profile.noDeclarations') || 'Декларацій ще немає'}</p>
                  <p style={{ margin: '6px 0 20px', fontSize: 13, color: 'rgba(148,163,184,.22)' }}>{t('profile.noDeclarationsHint') || 'Заповніть розрахунок — він збережеться автоматично'}</p>
                  <button onClick={saveSessionDraftAndStartNew}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 20px', borderRadius: 9, border: '1px solid rgba(59,130,246,.3)', background: 'rgba(59,130,246,.08)', color: '#93c5fd', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                    {t('profile.startCalculation') || 'Розпочати розрахунок'}
                  </button>
                </div>
              ) : (
                <div className="pf-card" style={{ padding: 0, overflow: 'hidden' }}>
                  {drafts.map((draft, i) => {
                    const country = draft.profile?.residencePeriods?.[0]?.country || '';
                    const taxYear = draft.profile?.taxYear;
                    const flag    = COUNTRY_FLAGS[country] ?? '📄';
                    const date    = new Date(draft.updatedAt);
                    const deadline = country && taxYear ? getDeadline(country, taxYear) : null;
                    const dlStatus = deadline ? deadlineStatus(deadline.date) : null;
                    const dlColor = dlStatus === 'overdue' ? '#f87171' : dlStatus === 'soon' ? '#fbbf24' : '#6ee7b7';
                    const dlBg    = dlStatus === 'overdue' ? 'rgba(239,68,68,.1)'   : dlStatus === 'soon' ? 'rgba(245,158,11,.1)' : 'rgba(16,185,129,.08)';
                    const dlBorder= dlStatus === 'overdue' ? 'rgba(239,68,68,.2)'   : dlStatus === 'soon' ? 'rgba(245,158,11,.2)' : 'rgba(16,185,129,.18)';
                    return (
                      <div key={draft.id} className="pf-draft"
                        style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 22px', borderBottom: i < drafts.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none', cursor: 'pointer', background: 'transparent' }}
                        onClick={() => navigate(`/calculate?draft=${draft.id}`)}>
                        <div style={{ width: 42, height: 42, borderRadius: 11, flexShrink: 0, background: country ? 'rgba(99,102,241,.15)' : 'rgba(255,255,255,0.05)', border: `1px solid ${country ? 'rgba(99,102,241,.25)' : 'rgba(255,255,255,0.08)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, color: country ? '#a5b4fc' : 'rgba(148,163,184,.4)', letterSpacing: '0.03em' }}>
                          {country || <FileText style={{ width: 16, height: 16 }} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 14, fontWeight: 600, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{draft.name}</span>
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
                        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                          <button onClick={() => navigate(`/calculate?draft=${draft.id}`)} className="pf-btn-open"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '7px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.09)', background: 'rgba(255,255,255,0.04)', color: '#cbd5e1', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', transition: 'all .15s' }}>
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
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#f1f5f9' }}>{t('profile.profileTitle') || 'Профіль'}</h2>
                {profileDirty && (
                  <button onClick={saveProfile} disabled={profileSaving}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 18px', borderRadius: 9, border: 'none', background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: profileSaving ? 'not-allowed' : 'pointer', opacity: profileSaving ? 0.7 : 1, boxShadow: '0 4px 12px rgba(29,78,216,0.3)' }}>
                    <Check style={{ width: 13, height: 13 }} />{profileSaving ? (t('profile.saving') || 'Збереження…') : (t('profile.saveChanges') || 'Зберегти зміни')}
                  </button>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                {/* Account info */}
                <div className="pf-card">
                  <p style={{ margin: '0 0 14px', fontSize: 11, fontWeight: 700, color: 'rgba(148,163,184,.4)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.accountSection') || 'Акаунт'}</p>
                  <div className="pf-row">
                    <span style={{ fontSize: 13, color: 'rgba(148,163,184,.6)' }}>{t('profile.usernameLabel') || 'Нікнейм'}</span>
                    <code style={{ fontSize: 13, fontWeight: 600, color: '#e2e8f0', fontFamily: 'monospace' }}>@{user?.username}</code>
                  </div>
                  <div className="pf-row">
                    <span style={{ fontSize: 13, color: 'rgba(148,163,184,.6)' }}>{t('profile.emailLabel') || 'Email'}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: user?.email ? '#e2e8f0' : 'rgba(148,163,184,.3)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {user?.email || (t('profile.emailNotSet') || 'Не вказано')}
                    </span>
                  </div>
                  <div className="pf-row">
                    <span style={{ fontSize: 13, color: 'rgba(148,163,184,.6)' }}>{t('profile.roleLabel') || 'Роль'}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>{user?.role === 'Admin' ? (t('profile.roleAdmin') || '⭐ Адміністратор') : (t('profile.roleUser') || '👤 Користувач')}</span>
                  </div>
                  <div className="pf-row">
                    <span style={{ fontSize: 13, color: 'rgba(148,163,184,.6)' }}>{t('profile.authMethod') || 'Авторизація'}</span>
                    {user?.hasGoogleAuth
                      ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>
                          <svg width="13" height="13" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                          Google
                        </span>
                      : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>
                          <Lock style={{ width: 12, height: 12, color: '#818cf8' }} /> {t('profile.authPassword') || 'Пароль'}
                        </span>
                    }
                  </div>
                </div>

                {/* Personal data */}
                <div className="pf-card">
                  <p style={{ margin: '0 0 14px', fontSize: 11, fontWeight: 700, color: 'rgba(148,163,184,.4)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.personalData') || 'Особисті дані'}</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      {([
                        { label: t('profile.firstNameLabel') || "Ім'я",    val: editFirst, set: setEditFirst, ph: t('profile.firstNamePh') || "Ім'я" },
                        { label: t('profile.lastNameLabel')  || 'Прізвище', val: editLast,  set: setEditLast,  ph: t('profile.lastNamePh')  || 'Прізвище' },
                      ] as const).map(({ label, val, set, ph }) => (
                        <div key={label}>
                          <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(148,163,184,.4)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>{label}</label>
                          <input className="pf-inp" value={val} onChange={mark(set as (v: string) => void)} placeholder={ph} style={inp()} onKeyDown={e => { if (e.key === 'Enter' && profileDirty) saveProfile(); }} />
                        </div>
                      ))}
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(148,163,184,.4)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>{t('profile.dobLabel') || 'Дата народження'}</label>
                      <input className="pf-inp" type="date" value={editDob} onChange={mark(setEditDob)}
                        style={{ ...inp(), colorScheme: 'dark' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(148,163,184,.4)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>{t('profile.countryLabel') || 'Країна проживання'}</label>
                      <select className="pf-inp" value={editCountry} onChange={mark(setEditCountry)} style={{ ...inp(), appearance: 'none' }}>
                        <option value="" style={{ background: '#0f172a' }}>{t('profile.countryNotSet') || '— не вказано —'}</option>
                        {Object.keys(COUNTRY_FLAGS).map(code => (
                          <option key={code} value={code} style={{ background: '#0f172a' }}>{COUNTRY_FLAGS[code]} {t(`countryNames.${code}`) || code}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══ SETTINGS ══ */}
          {tab === 'settings' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>

              <div className="pf-card">
                <p style={{ margin: '0 0 16px', fontSize: 11, fontWeight: 700, color: 'rgba(148,163,184,.4)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.languageSection') || 'Мова інтерфейсу'}</p>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <Globe style={{ width: 15, height: 15, color: 'rgba(148,163,184,.4)' }} />
                    <span style={{ fontSize: 13, color: '#e2e8f0' }}>{t('profile.languageLabel') || 'Мова'}</span>
                  </div>
                  <div style={{ width: 160 }}>
                    <Select value={language} onValueChange={(val: any) => setLanguage(val)}>
                      <SelectTrigger style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.09)', color: '#f1f5f9', borderRadius: 9, height: 37, fontSize: 13 }}>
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

              {!user?.hasGoogleAuth ? (
                <div className="pf-card">
                  <p style={{ margin: '0 0 16px', fontSize: 11, fontWeight: 700, color: 'rgba(148,163,184,.4)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.passwordSection') || 'Зміна паролю'}</p>
                  <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {[
                      { label: t('profile.currentPassword') || 'Поточний пароль', val: oldPw,     set: setOldPw,     show: showOld, toggle: () => setShowOld(p => !p) },
                      { label: t('profile.newPassword')     || 'Новий пароль',    val: newPw,     set: setNewPw,     show: showNew, toggle: () => setShowNew(p => !p) },
                      { label: t('profile.confirmPasswordLabel') || 'Підтвердження', val: confirmPw, set: setConfirmPw, show: showNew, toggle: () => setShowNew(p => !p) },
                    ].map(({ label, val, set, show, toggle }, i) => (
                      <div key={i}>
                        <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'rgba(148,163,184,.4)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 7 }}>{label}</label>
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
                  <p style={{ margin: '0 0 16px', fontSize: 11, fontWeight: 700, color: 'rgba(148,163,184,.4)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('profile.googlePasswordSection') || 'Пароль'}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, color: 'rgba(148,163,184,.4)' }}>
                    <Lock style={{ width: 14, height: 14 }} />
                    <span style={{ fontSize: 13 }}>{t('profile.googlePasswordHint') || 'Вхід через Google — пароль не використовується'}</span>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>{/* end right */}
      </div>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent style={{
          background: 'rgb(8, 16, 36)',
          border: '1px solid rgba(255,255,255,0.10)',
          borderRadius: 16,
          color: '#f1f5f9',
          maxWidth: 400,
        }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ color: '#f1f5f9', fontSize: 16, fontWeight: 700 }}>
              {t('wizard.drafts.deleteConfirm') || 'Видалити чернетку?'}
            </AlertDialogTitle>
            <AlertDialogDescription style={{ color: 'rgba(148,163,184,0.75)', fontSize: 13 }}>
              «{draftToDelete?.name}»
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.10)',
              color: '#e2e8f0',
              borderRadius: 8,
              fontSize: 13,
            }}>
              {t('common.cancel') || 'Скасувати'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!user?.id || !draftToDelete) return;
                const updated = drafts.filter(d => d.id !== draftToDelete.id);
                setDrafts(updated);
                localStorage.setItem(getAccountDraftsKey(user.id), JSON.stringify(updated));
                showSuccess(t('profile.deleted') || 'Видалено');
                setDraftToDelete(null);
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
