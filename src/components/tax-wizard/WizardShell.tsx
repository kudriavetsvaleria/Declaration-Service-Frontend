import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { toast } from 'sonner';
import { TaxProfile, DEFAULT_PROFILE } from '@/lib/tax/types';
import { StepResidence } from './steps/StepResidence';
import { StepIncome } from './steps/StepIncome';
import { StepDeductions } from './steps/StepDeductions';
import { StepDeductionsExtended } from './steps/StepDeductionsExtended';
import { StepSummary } from './steps/StepSummary';
import { QuestionTree } from './QuestionTree';
import { getNextStep, getPreviousStep, getTreeNodes, getWizardGroups, isStepRelevant, isStepValid } from '@/lib/wizard/flow';
import { StepId, StepProps } from '@/lib/wizard/types';
import { useAuth } from '@/contexts/AuthContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogFooter, AlertDialogTitle, AlertDialogDescription, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { Calculator, ArrowLeft, FlaskConical } from 'lucide-react';
import { Link, useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import type { LocalizedString } from '@/lib/tax/test-registry';

type WizardDraft = {
    id: string;
    name: string;
    profile: TaxProfile;
    currentStepId: StepId;
    visitedSteps?: StepId[];
    updatedAt: number;
};

const SESSION_DRAFT_KEY = 'tax_wizard_session_v4';
const DRAFTS_LIMIT = 5;

function getAccountDraftsKey(userId: string): string {
    return `tax_wizard_account_${userId}_drafts_v1`;
}

function createDraftId(): string {
    return `draft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function migrateLegacyCountryCode(countryCode: string): string {
    return (countryCode || '').toUpperCase() === 'CZ' ? 'UA' : countryCode;
}

function migrateLegacyStepId(stepId: StepId): StepId {
    if (stepId === 'deductions_intro') return 'deductions_credits';
    return stepId;
}

function migrateLegacyProfile(profile: TaxProfile): TaxProfile {
    return {
        ...profile,
        residencePeriods: (profile.residencePeriods || []).map((period) => ({
            ...period,
            country: migrateLegacyCountryCode(period.country)
        })),
        workPeriods: (profile.workPeriods || []).map((period) => ({
            ...period,
            country: migrateLegacyCountryCode(period.country)
        })),
        centerOfVitalInterests: migrateLegacyCountryCode(profile.centerOfVitalInterests),
        incomes: (profile.incomes || []).map((income) => ({
            ...income,
            sourceCountry: migrateLegacyCountryCode(income.sourceCountry),
            workCountry: migrateLegacyCountryCode(income.workCountry || '') || undefined,
            taxPaidCountry: migrateLegacyCountryCode(income.taxPaidCountry || '') || undefined
        }))
    };
}

function getComponentForStep(stepId: StepId): React.FC<StepProps> | null {
    if (stepId.startsWith('residence_')) return StepResidence;
    if (stepId.startsWith('work_mismatch_')) return StepResidence;
    if (stepId === 'tax_class' || stepId === 'tax_regime') return StepResidence;
    if (stepId.startsWith('income_')) return StepIncome;
    if (stepId === 'assets_ukraine' || stepId === 'social_insurance' || stepId === 'financial_assistance') return StepIncome;
    if (stepId === 'deductions_intro' || stepId === 'deductions_credits' || stepId === 'deductions_fop' || stepId === 'family_status') return StepDeductions;
    if (stepId.startsWith('deductions_')) return StepDeductionsExtended;
    if (stepId === 'summary') return StepSummary;
    return null;
}

type TestCaseState = {
    prefilledProfile?: TaxProfile;
    testCaseId?: string;
    testCaseTitle?: LocalizedString | string;
};

export function WizardShell() {
    const { t, language } = useLanguage();
    const { isAuthenticated, user } = useAuth();
    const location = useLocation();
    const navigateTo = useNavigate();
    const testCaseState = (location.state as TestCaseState | null) ?? null;
    const [searchParams, setSearchParams] = useSearchParams();
    const [currentStepId, setCurrentStepId] = useState<StepId>('residence_country');
    const [profile, setProfile] = useState<TaxProfile>(DEFAULT_PROFILE);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [visitedSteps, setVisitedSteps] = useState<StepId[]>(['residence_country']);
    const [drafts, setDrafts] = useState<WizardDraft[]>([]);
    const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
    const [autosaveToAccount, setAutosaveToAccount] = useState(true);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [renameDialogOpen, setRenameDialogOpen] = useState(false);
    const [renameValue, setRenameValue] = useState('');
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [createValue, setCreateValue] = useState('');
    const [sessionHydrated, setSessionHydrated] = useState(false);
    const previousCountryRef = useRef<string>('');
    const skipCountryResetRef = useRef(false);
    const initialLoadRef = useRef(true); // true = need to load from storage, false = persist mode

    const hasProgress =
        currentStepId !== 'residence_country' ||
        profile.residencePeriods.length > 0 ||
        profile.incomes.length > 0;
    const selectedCountry = profile.residencePeriods[0]?.country || '';

    // Restore current-session draft on open/reload.
    // If arriving from admin validation with a prefilled profile, skip session restore.
    useEffect(() => {
        if (testCaseState?.prefilledProfile) {
            skipCountryResetRef.current = true;
            const prefilledProfile = testCaseState.prefilledProfile;
            setProfile(prefilledProfile);
            // Only mark steps as visited that are relevant AND valid for this profile.
            // Steps that are visited but invalid/irrelevant get a red conflict marker.
            const groups = getWizardGroups(prefilledProfile);
            const allSteps = groups.flatMap(g => g.steps) as StepId[];
            const completedSteps = allSteps.filter(
                s => isStepRelevant(s, prefilledProfile) && isStepValid(s, prefilledProfile)
            );
            setVisitedSteps(completedSteps.length > 0 ? completedSteps : ['residence_country']);
            setCurrentStepId('summary');
            setSessionHydrated(true);
            return;
        }

        try {
            const raw = sessionStorage.getItem(SESSION_DRAFT_KEY);
            if (raw) {
                const parsed = JSON.parse(raw) as { profile?: TaxProfile; currentStepId?: StepId; visitedSteps?: StepId[] };
                if (parsed?.profile) setProfile(migrateLegacyProfile(parsed.profile));
                if (parsed?.currentStepId) setCurrentStepId(migrateLegacyStepId(parsed.currentStepId));
                if (Array.isArray(parsed?.visitedSteps) && parsed.visitedSteps.length > 0) {
                    setVisitedSteps(parsed.visitedSteps.map((step) => migrateLegacyStepId(step)));
                }
            }
        } catch {
            // ignore broken session draft
        } finally {
            setSessionHydrated(true);
        }
    }, []);

    // Combined load-then-persist effect.
    // First run per user: reads from localStorage (never wipes).
    // Every subsequent run: persists current drafts state.
    useEffect(() => {
        if (!isAuthenticated || !user?.id) {
            // Use functional updates so React bails out if value is already equal.
            // setDrafts([]) would create a NEW [] each time → changes drafts dep → re-triggers this effect → infinite loop!
            setDrafts((prev) => (prev.length === 0 ? prev : []));
            setActiveDraftId((prev) => (prev === null ? prev : null));
            setAutosaveToAccount((prev) => (prev === true ? prev : true));
            initialLoadRef.current = true; // reset so next login reloads
            return;
        }

        if (initialLoadRef.current) {
            initialLoadRef.current = false;
            try {
                const raw = localStorage.getItem(getAccountDraftsKey(user.id));
                const parsed = raw ? (JSON.parse(raw) as WizardDraft[]) : [];
                const migrated = parsed.map((draft) => ({
                    ...draft,
                    profile: migrateLegacyProfile(draft.profile)
                }));
                const sorted = [...migrated].sort((a, b) => b.updatedAt - a.updatedAt);
                setDrafts(sorted.slice(0, DRAFTS_LIMIT));
            } catch {
                setDrafts((prev) => (prev.length === 0 ? prev : []));
            }
            return; // don't persist on initial load — only read
        }

        // Persist on every subsequent drafts change
        localStorage.setItem(getAccountDraftsKey(user.id), JSON.stringify(drafts.slice(0, DRAFTS_LIMIT)));
    }, [drafts, isAuthenticated, user?.id]);

    useEffect(() => {
        setVisitedSteps((prev) => (prev.includes(currentStepId) ? prev : [...prev, currentStepId]));
    }, [currentStepId]);

    // Reset wizard answers if user changes the selected country.
    useEffect(() => {
        if (!sessionHydrated) {
            previousCountryRef.current = selectedCountry;
            return;
        }

        if (skipCountryResetRef.current) {
            previousCountryRef.current = selectedCountry;
            skipCountryResetRef.current = false;
            return;
        }

        const previousCountry = previousCountryRef.current;
        if (previousCountry && selectedCountry && previousCountry !== selectedCountry) {
            setProfile((prev) => ({
                ...DEFAULT_PROFILE,
                taxYear: prev.taxYear,
                residencePeriods: [{
                    country: selectedCountry,
                    start: `${prev.taxYear}-01-01`,
                    end: `${prev.taxYear}-12-31`
                }]
            }));
            setCurrentStepId('residence_country');
            setVisitedSteps(['residence_country']);
            setIsSidebarOpen(false);
            toast.info(t('wizard.countryChangedReset') || 'Країну змінено. Кроки після вибору країни скинуто.');
        }

        previousCountryRef.current = selectedCountry;
    }, [selectedCountry, sessionHydrated, t]);

    // Auto-load draft from URL param ?draft=<id> (when navigating from profile cabinet).
    const draftParamLoadedRef = useRef(false);
    useEffect(() => {
        if (draftParamLoadedRef.current) return;
        const draftId = searchParams.get('draft');
        if (!draftId || drafts.length === 0) return;

        const draft = drafts.find((d) => d.id === draftId);
        if (!draft) return;

        draftParamLoadedRef.current = true;
        skipCountryResetRef.current = true;
        setProfile(draft.profile);
        setCurrentStepId(migrateLegacyStepId(draft.currentStepId));
        setVisitedSteps(
            Array.isArray(draft.visitedSteps) && draft.visitedSteps.length > 0
                ? draft.visitedSteps.map((s) => migrateLegacyStepId(s))
                : ['residence_country', migrateLegacyStepId(draft.currentStepId)]
        );
        setActiveDraftId(draft.id);
        setAutosaveToAccount(true);
        // Remove param from URL so refresh doesn't re-trigger
        setSearchParams({}, { replace: true });
        toast.success(t('wizard.drafts.loaded') || 'Чернетку завантажено');
    }, [drafts, searchParams]);

    // Autosave session + account draft.
    useEffect(() => {
        if (!sessionHydrated) return;

        try {
            const activeDraftName = activeDraftId
                ? (drafts.find((d) => d.id === activeDraftId)?.name ?? null)
                : null;
            sessionStorage.setItem(
                SESSION_DRAFT_KEY,
                JSON.stringify({ id: activeDraftId, name: activeDraftName, profile, currentStepId, visitedSteps, updatedAt: Date.now() })
            );
        } catch {
            // ignore
        }

        if (!isAuthenticated || !user?.id || !hasProgress || !autosaveToAccount) return;

        const now = Date.now();

        if (activeDraftId) {
            // Update existing draft — setState inside updater is fine here because we call no other setState
            setDrafts((prev) => {
                const next = [...prev];
                const idx = next.findIndex((d) => d.id === activeDraftId);
                if (idx >= 0) {
                    next[idx] = { ...next[idx], profile, currentStepId, visitedSteps, updatedAt: now };
                    return [...next].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, DRAFTS_LIMIT);
                }
                return prev;
            });
            return;
        }

        // No active draft yet: create one.
        // IMPORTANT: setActiveDraftId is called OUTSIDE the setDrafts updater to avoid
        // "setState inside setState updater" which crashes React 19 with "Maximum update depth exceeded".
        if (drafts.length >= DRAFTS_LIMIT) return;
        const newId = createDraftId();
        const autoName = `Чернетка ${new Date().toLocaleDateString()}`;
        const newDraft: WizardDraft = { id: newId, name: autoName, profile, currentStepId, visitedSteps, updatedAt: now };
        setActiveDraftId(newId);
        setDrafts((prev) => {
            if (prev.length >= DRAFTS_LIMIT) return prev;
            return [newDraft, ...prev].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, DRAFTS_LIMIT);
        });
    }, [profile, currentStepId, visitedSteps, sessionHydrated, isAuthenticated, user?.id, activeDraftId, hasProgress, autosaveToAccount]);

    const handleLoadDraft = (draftId: string) => {
        if (draftId === '__none') {
            setActiveDraftId(null);
            setAutosaveToAccount(false);
            return;
        }
        const draft = drafts.find((d) => d.id === draftId);
        if (!draft) return;
        skipCountryResetRef.current = true;
        setProfile(draft.profile);
        setCurrentStepId(migrateLegacyStepId(draft.currentStepId));
        setVisitedSteps(
            Array.isArray(draft.visitedSteps) && draft.visitedSteps.length > 0
            ? draft.visitedSteps.map((step) => migrateLegacyStepId(step))
            : ['residence_country', migrateLegacyStepId(draft.currentStepId)]
        );
        setActiveDraftId(draft.id);
        setAutosaveToAccount(true);
        toast.success(t('wizard.drafts.loaded') || 'Чернетку завантажено');
    };

    const handleCreateDraft = () => {
        if (drafts.length >= DRAFTS_LIMIT) {
            toast.error(t('wizard.drafts.limitReached') || 'Досягнуто ліміту 5 чернеток. Видаліть одну, щоб створити нову.');
            return;
        }
        setCreateValue(`${t('wizard.drafts.manualName') || 'Чернетка'} ${new Date().toLocaleDateString()}`);
        setCreateDialogOpen(true);
    };

    const confirmCreateDraft = () => {
        const trimmed = createValue.trim();
        if (!trimmed) return;
        const draft: WizardDraft = {
            id: createDraftId(),
            name: trimmed,
            profile,
            currentStepId,
            visitedSteps,
            updatedAt: Date.now()
        };
        setDrafts((prev) => [draft, ...prev].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, DRAFTS_LIMIT));
        setActiveDraftId(draft.id);
        setAutosaveToAccount(true);
        setCreateDialogOpen(false);
        toast.success(t('wizard.drafts.saved') || 'Чернетку збережено');
    };

    const handleRenameDraft = () => {
        if (!activeDraftId) return;
        const current = drafts.find((d) => d.id === activeDraftId);
        if (!current) return;
        setRenameValue(current.name);
        setRenameDialogOpen(true);
    };

    const confirmRenameDraft = () => {
        const trimmed = renameValue.trim();
        if (!trimmed) return;
        setDrafts((prev) => prev.map((d) => (d.id === activeDraftId ? { ...d, name: trimmed } : d)));
        setRenameDialogOpen(false);
    };

    const handleDeleteDraft = () => {
        if (!activeDraftId) return;
        setDeleteConfirmOpen(true);
    };

    const confirmDeleteDraft = () => {
        setDrafts((prev) => prev.filter((d) => d.id !== activeDraftId));
        setActiveDraftId(null);
        setAutosaveToAccount(false);
        setDeleteConfirmOpen(false);
        toast.success(t('wizard.drafts.deleted') || 'Чернетку видалено');
    };

    // Derived state
    const treeNodes = getTreeNodes(currentStepId, profile, visitedSteps).map(node => ({
        ...node,
        title: t(`stepTitles.${node.id}`) || node.title,
    }));
    const wizardGroups = getWizardGroups(profile);
    const allSteps = wizardGroups.flatMap(g => g.steps);
    const relevantSteps = allSteps.filter(s => isStepRelevant(s as StepId, profile));
    const currentIndex = relevantSteps.indexOf(currentStepId);
    const totalRelevantSteps = relevantSteps.length;
    const progress = currentIndex >= 0 ? ((currentIndex + 1) / totalRelevantSteps) * 100 : 0;

    const handleNext = () => {
        if (!isStepValid(currentStepId, profile)) {
            if (currentStepId === 'residence_country') {
                toast.error(t('wizard.residence_country.validationError') || 'Будь ласка, оберіть країну перед продовженням.');
            }
            return;
        }
        const next = getNextStep(currentStepId, profile);
        if (next) {
            setCurrentStepId(next);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    const handleBack = () => {
        const prev = getPreviousStep(currentStepId, profile);
        if (prev) {
            setCurrentStepId(prev);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    const handleJump = (stepId: StepId) => {
        if (stepId !== 'residence_country' && (profile.residencePeriods.length === 0 || !profile.residencePeriods[0]?.country)) {
            toast.error(t('wizard.residence_country.validationError') || 'Будь ласка, спочатку оберіть країну.');
            return;
        }
        setCurrentStepId(stepId);
        setIsSidebarOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const CurrentComponent = getComponentForStep(currentStepId);
    const hasPrev = !!getPreviousStep(currentStepId, profile);
    const canNext = isStepValid(currentStepId, profile);
    const isSummary = currentStepId.includes('summary');

    /* ─── SIDEBAR (shared between desktop + mobile overlay) ─── */
    const SidebarContent = () => (
        <>
            {/* Brand / title */}
            <div className="ds-wiz-sidebar-head">
                <Link
                    to="/"
                    style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        fontSize: 11, color: 'rgba(148,163,184,0.45)', fontWeight: 600,
                        marginBottom: 12, textDecoration: 'none', transition: 'color 0.18s',
                        letterSpacing: '0.02em',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.color = 'rgba(148,163,184,0.75)')}
                    onMouseLeave={e => (e.currentTarget.style.color = 'rgba(148,163,184,0.45)')}
                >
                    <ArrowLeft size={11} />
                    Declaration Service
                </Link>
                <div className="ds-wiz-sidebar-brand">
                    <div className="ds-wiz-sidebar-icon">
                        <Calculator size={14} />
                    </div>
                    <div>
                        <div className="ds-wiz-sidebar-title">
                            {t('wizard.taxWizard') || 'Податковий майстер'}
                        </div>
                        <div className="ds-wiz-sidebar-sub">BETA v3.1.1a</div>
                    </div>
                </div>
            </div>

            {/* Progress track + label */}
            <div className="ds-wiz-progress-track">
                <div className="ds-wiz-progress-fill" style={{ width: `${progress}%` }} />
            </div>
            <div className="ds-wiz-progress-label">
                <span>{t('wizard.myTaxJourney') || 'Мій шлях'}</span>
                <span style={{ color: 'rgba(96,165,250,0.70)' }}>{currentIndex + 1}/{totalRelevantSteps}</span>
            </div>

            {/* Scrollable node tree */}
            <div className="ds-wiz-tree-scroll">
                <QuestionTree
                    nodes={treeNodes}
                    onNodeClick={handleJump}
                    groups={wizardGroups}
                />
            </div>

            {/* Draft management — only when authenticated */}
            {isAuthenticated && (
                <div className="ds-wiz-drafts">
                    <div className="ds-wiz-drafts-label">
                        <span>{t('wizard.drafts.count') || 'Чернетки'}</span>
                        <span style={{ color: 'rgba(148,163,184,0.50)' }}>{drafts.length}/{DRAFTS_LIMIT}</span>
                    </div>
                    <Select value={activeDraftId || '__none'} onValueChange={handleLoadDraft}>
                        <SelectTrigger
                            style={{
                                background: 'rgba(255,255,255,0.04)',
                                border: '1px solid rgba(255,255,255,0.08)',
                                height: 34,
                                fontSize: 12,
                                color: '#e2e8f0',
                                borderRadius: 8,
                            }}
                        >
                            <SelectValue placeholder={t('wizard.drafts.select') || 'Вибрати чернетку'} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="__none">{t('wizard.drafts.currentSession') || 'Поточна сесія'}</SelectItem>
                            {drafts.map((d) => (
                                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <div style={{ display: 'flex', gap: 5, marginTop: 7 }}>
                        <button
                            className="ds-wiz-draft-btn"
                            style={{ flex: 1 }}
                            onClick={handleCreateDraft}
                            disabled={drafts.length >= DRAFTS_LIMIT}
                            title={drafts.length >= DRAFTS_LIMIT ? (t('wizard.drafts.limitReached') || 'Досягнуто ліміту 5 чернеток. Видаліть одну, щоб створити нову.') : undefined}
                        >
                            + {t('wizard.drafts.new') || 'Нова'}
                        </button>
                        <button className="ds-wiz-draft-btn" disabled={!activeDraftId} onClick={handleRenameDraft} title={t('wizard.drafts.rename') || 'Перейменувати'}>
                            ✎
                        </button>
                        <button className="ds-wiz-draft-btn ds-wiz-draft-btn--danger" disabled={!activeDraftId} onClick={handleDeleteDraft} title={t('wizard.drafts.delete') || 'Видалити'}>
                            ✕
                        </button>
                    </div>
                </div>
            )}
        </>
    );

    return (
        <div className="dark ds-wiz-shell">
            {/* Ambient background glows */}
            <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0, overflow: 'hidden' }}>
                <div style={{
                    position: 'absolute', width: 560, height: 480,
                    top: -160, left: -80,
                    borderRadius: '50%',
                    background: 'radial-gradient(ellipse, rgba(37,99,235,0.15) 0%, transparent 70%)',
                    filter: 'blur(90px)',
                }} />
                <div style={{
                    position: 'absolute', width: 400, height: 380,
                    bottom: 80, right: '8%',
                    borderRadius: '50%',
                    background: 'radial-gradient(ellipse, rgba(99,102,241,0.10) 0%, transparent 70%)',
                    filter: 'blur(80px)',
                }} />
            </div>

            {/* ─── DESKTOP SIDEBAR ─── */}
            <aside className="ds-wiz-sidebar" style={{ position: 'relative', zIndex: 1 }}>
                <SidebarContent />
            </aside>

            {/* ─── MAIN COLUMN ─── */}
            <div className="ds-wiz-main" style={{ position: 'relative', zIndex: 1 }}>
                {/* Glowing top progress bar */}
                <div className="ds-wiz-top-bar">
                    <div className="ds-wiz-top-bar-fill" style={{ width: `${progress}%` }} />
                </div>

                {/* Mobile header */}
                <div className="ds-wiz-mob-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Link to="/" style={{ display: 'flex', alignItems: 'center', color: 'rgba(148,163,184,0.50)', textDecoration: 'none' }}>
                            <ArrowLeft size={16} />
                        </Link>
                        <div className="ds-wiz-sidebar-icon">
                            <Calculator size={13} />
                        </div>
                        <span style={{ fontSize: 14, fontWeight: 700, color: '#f1f5f9' }}>
                            {t('wizard.taxWizard') || 'Податковий майстер'}
                        </span>
                    </div>
                    <button
                        className="ds-wiz-draft-btn"
                        style={{ padding: '5px 14px', fontSize: 12 }}
                        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                    >
                        {isSidebarOpen ? '✕' : '☰'}
                    </button>
                </div>

                {/* Mobile draft panel */}
                {isAuthenticated && (
                    <div className="ds-wiz-mob-drafts">
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <Select value={activeDraftId || '__none'} onValueChange={handleLoadDraft}>
                                <SelectTrigger style={{
                                    flex: 1, background: 'rgba(255,255,255,0.04)',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    height: 32, fontSize: 12, color: '#e2e8f0', borderRadius: 8,
                                }}>
                                    <SelectValue placeholder={t('wizard.drafts.select') || 'Вибрати чернетку'} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="__none">{t('wizard.drafts.currentSession') || 'Поточна сесія'}</SelectItem>
                                    {drafts.map((d) => (
                                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <button
                                className="ds-wiz-draft-btn"
                                onClick={handleCreateDraft}
                                disabled={drafts.length >= DRAFTS_LIMIT}
                                title={drafts.length >= DRAFTS_LIMIT ? (t('wizard.drafts.limitReached') || 'Досягнуто ліміту 5 чернеток. Видаліть одну, щоб створити нову.') : undefined}
                            >+</button>
                            <button className="ds-wiz-draft-btn" disabled={!activeDraftId} onClick={handleRenameDraft}>✎</button>
                            <button className="ds-wiz-draft-btn ds-wiz-draft-btn--danger" disabled={!activeDraftId} onClick={handleDeleteDraft}>✕</button>
                        </div>
                    </div>
                )}

                {/* Test-mode banner */}
                {testCaseState?.testCaseId && (
                    <div style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        gap: 12, padding: '10px 20px',
                        background: 'rgba(99,102,241,0.12)',
                        borderBottom: '1px solid rgba(99,102,241,0.25)',
                        flexWrap: 'wrap',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <FlaskConical size={15} style={{ color: 'rgba(129,140,248,0.9)', flexShrink: 0 }} />
                            <span style={{ fontSize: 13, color: 'rgba(199,210,254,0.9)', fontWeight: 600 }}>
                                {language === 'uk' ? 'Режим перевірки тест-кейса' : 'Test case review mode'}
                                {testCaseState.testCaseTitle && (
                                    <span style={{ fontWeight: 400, color: 'rgba(199,210,254,0.65)', marginLeft: 6 }}>
                                        — {typeof testCaseState.testCaseTitle === 'string'
                                            ? testCaseState.testCaseTitle
                                            : (testCaseState.testCaseTitle as LocalizedString)[language as keyof LocalizedString]
                                              ?? (testCaseState.testCaseTitle as LocalizedString).en}
                                    </span>
                                )}
                            </span>
                        </div>
                        <button
                            onClick={() => navigateTo('/admin/validation')}
                            style={{
                                padding: '5px 14px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                                background: 'rgba(99,102,241,0.18)',
                                border: '1px solid rgba(99,102,241,0.35)',
                                color: '#a5b4fc',
                                fontWeight: 600,
                            }}
                        >
                            ← {language === 'uk' ? 'Повернутись до тестування' : 'Back to testing'}
                        </button>
                    </div>
                )}

                {/* Step content */}
                <main className="ds-wiz-content">
                    {/* Step counter header */}
                    <div className="ds-wiz-step-header">
                        <div className="ds-wiz-step-num">{currentIndex + 1}</div>
                        <div className="ds-wiz-step-label">
                            {t('questionnaire.stepOf') || 'Крок'} {currentIndex + 1} {t('common.of') || 'з'} {totalRelevantSteps}
                        </div>
                    </div>

                    {/* Glass card */}
                    <div className="ds-wiz-card">
                        {CurrentComponent ? (
                            <CurrentComponent
                                profile={profile}
                                setProfile={setProfile}
                                onNext={handleNext}
                                onBack={handleBack}
                                onJump={handleJump}
                                stepId={currentStepId}
                                visitedSteps={visitedSteps}
                            />
                        ) : (
                            <div style={{ color: 'rgba(148,163,184,0.55)', fontSize: 14 }}>
                                {(t('wizard.stepNotFound') || 'Компонент кроку не знайдено: ') + currentStepId}
                            </div>
                        )}
                    </div>
                </main>

                {/* Sticky footer */}
                <footer className="ds-wiz-footer">
                    <div className="ds-wiz-footer-inner">
                        <button
                            className="ds-btn-ghost"
                            onClick={handleBack}
                            disabled={!hasPrev}
                            style={{
                                padding: '10px 22px', fontSize: 14,
                                opacity: hasPrev ? 1 : 0.28,
                                cursor: hasPrev ? 'pointer' : 'default',
                                display: 'flex', alignItems: 'center', gap: 8,
                            }}
                        >
                            ← {t('common.back') || 'Назад'}
                        </button>

                        {!isSummary && (
                            <button
                                className="ds-btn-primary"
                                onClick={handleNext}
                                disabled={!canNext}
                                style={{
                                    padding: '10px 28px', fontSize: 14,
                                    opacity: canNext ? 1 : 0.40,
                                    cursor: canNext ? 'pointer' : 'default',
                                    display: 'flex', alignItems: 'center', gap: 8,
                                }}
                            >
                                {t('common.next') || 'Далі'} →
                            </button>
                        )}
                    </div>
                </footer>
            </div>

            {/* ─── MOBILE SIDEBAR OVERLAY ─── */}
            {isSidebarOpen && (
                <div className="ds-wiz-mob-overlay md:hidden">
                    <div style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        marginBottom: 20, paddingBottom: 16,
                        borderBottom: '1px solid rgba(255,255,255,0.06)',
                    }}>
                        <h2 style={{ fontSize: 15, fontWeight: 800, color: '#f1f5f9', margin: 0 }}>
                            {t('wizard.progress') || 'Прогрес'}
                        </h2>
                        <button
                            className="ds-wiz-draft-btn"
                            style={{ padding: '5px 14px', fontSize: 12 }}
                            onClick={() => setIsSidebarOpen(false)}
                        >
                            ✕ {t('common.close') || 'Закрити'}
                        </button>
                    </div>
                    <div className="ds-wiz-progress-track" style={{ marginBottom: 6 }}>
                        <div className="ds-wiz-progress-fill" style={{ width: `${progress}%` }} />
                    </div>
                    <div className="ds-wiz-progress-label" style={{ padding: '4px 0 12px' }}>
                        <span>{t('wizard.myTaxJourney') || 'Мій шлях'}</span>
                        <span style={{ color: 'rgba(96,165,250,0.70)' }}>{currentIndex + 1}/{totalRelevantSteps}</span>
                    </div>
                    <QuestionTree
                        nodes={treeNodes}
                        onNodeClick={handleJump}
                        groups={wizardGroups}
                    />
                </div>
            )}

            {/* Create draft dialog */}
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
                <DialogContent style={{
                    background: 'rgb(8, 16, 36)',
                    border: '1px solid rgba(255,255,255,0.10)',
                    borderRadius: 16,
                    color: '#f1f5f9',
                    maxWidth: 400,
                }}>
                    <DialogHeader>
                        <DialogTitle style={{ color: '#f1f5f9', fontSize: 16, fontWeight: 700 }}>
                            {t('wizard.drafts.namePrompt') || 'Назва чернетки'}
                        </DialogTitle>
                    </DialogHeader>
                    <input
                        value={createValue}
                        onChange={(e) => setCreateValue(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && confirmCreateDraft()}
                        autoFocus
                        style={{
                            width: '100%', padding: '8px 12px',
                            background: 'rgba(255,255,255,0.06)',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: 8, color: '#f1f5f9',
                            fontSize: 13, outline: 'none',
                        }}
                    />
                    <DialogFooter>
                        <button onClick={() => setCreateDialogOpen(false)} style={{
                            padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                            background: 'rgba(255,255,255,0.06)',
                            border: '1px solid rgba(255,255,255,0.10)',
                            color: '#e2e8f0',
                        }}>
                            {t('common.cancel') || 'Скасувати'}
                        </button>
                        <button onClick={confirmCreateDraft} disabled={!createValue.trim()} style={{
                            padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                            background: 'rgba(59,130,246,0.18)',
                            border: '1px solid rgba(59,130,246,0.35)',
                            color: '#60a5fa',
                            opacity: createValue.trim() ? 1 : 0.4,
                        }}>
                            {t('common.save') || 'Зберегти'}
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Rename draft dialog */}
            <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
                <DialogContent style={{
                    background: 'rgb(8, 16, 36)',
                    border: '1px solid rgba(255,255,255,0.10)',
                    borderRadius: 16,
                    color: '#f1f5f9',
                    maxWidth: 400,
                }}>
                    <DialogHeader>
                        <DialogTitle style={{ color: '#f1f5f9', fontSize: 16, fontWeight: 700 }}>
                            {t('wizard.drafts.renamePrompt') || 'Нова назва чернетки'}
                        </DialogTitle>
                    </DialogHeader>
                    <input
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && confirmRenameDraft()}
                        autoFocus
                        style={{
                            width: '100%', padding: '8px 12px',
                            background: 'rgba(255,255,255,0.06)',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: 8, color: '#f1f5f9',
                            fontSize: 13, outline: 'none',
                        }}
                    />
                    <DialogFooter>
                        <button onClick={() => setRenameDialogOpen(false)} style={{
                            padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                            background: 'rgba(255,255,255,0.06)',
                            border: '1px solid rgba(255,255,255,0.10)',
                            color: '#e2e8f0',
                        }}>
                            {t('common.cancel') || 'Скасувати'}
                        </button>
                        <button onClick={confirmRenameDraft} disabled={!renameValue.trim()} style={{
                            padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                            background: 'rgba(59,130,246,0.18)',
                            border: '1px solid rgba(59,130,246,0.35)',
                            color: '#60a5fa',
                            opacity: renameValue.trim() ? 1 : 0.4,
                        }}>
                            {t('common.save') || 'Зберегти'}
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete draft confirmation dialog */}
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
                            «{drafts.find(d => d.id === activeDraftId)?.name}»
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
                            onClick={confirmDeleteDraft}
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
