import { useState, useEffect, useRef, lazy, Suspense, type Dispatch, type SetStateAction } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { toast } from 'sonner';
import { TaxProfile, DEFAULT_PROFILE } from '@/lib/tax/types';
import { QuestionTree } from './QuestionTree';

const StepResidence        = lazy(() => import('./steps/StepResidence').then(m => ({ default: m.StepResidence })));
const StepIncome           = lazy(() => import('./steps/StepIncome').then(m => ({ default: m.StepIncome })));
const StepSelfEmployed     = lazy(() => import('./steps/StepSelfEmployed').then(m => ({ default: m.StepSelfEmployed })));
const StepDeductions       = lazy(() => import('./steps/StepDeductions').then(m => ({ default: m.StepDeductions })));
const StepDeductionsExtended = lazy(() => import('./steps/StepDeductionsExtended').then(m => ({ default: m.StepDeductionsExtended })));
const StepDeGermany        = lazy(() => import('./steps/StepDeGermany').then(m => ({ default: m.StepDeGermany })));
const StepSummary          = lazy(() => import('./steps/StepSummary').then(m => ({ default: m.StepSummary })));
import { getNextStep, getPreviousStep, getTreeNodes, getWizardGroups, isStepRelevant, isStepValid } from '@/lib/wizard/flow';
import { getSupportedCountries, preloadCountry } from '@/lib/tax/core/country-registry';
import { StepId, StepProps } from '@/lib/wizard/types';
import { useAuth } from '@/contexts/AuthContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogFooter, AlertDialogTitle, AlertDialogDescription, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { Calculator, ArrowLeft, FlaskConical } from 'lucide-react';
import { Link, useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import type { LocalizedString } from '@/lib/tax/test-registry';
import { useTheme } from '@/hooks/useTheme';
import { listDeclarations, createDeclaration, updateDeclaration, deleteDeclaration } from '@/api/declarations';
import type { DeclarationDto } from '@/api/declarations';

type WizardDraft = {
    id: string;
    name: string;
    profile: TaxProfile;
    currentStepId: StepId;
    visitedSteps?: StepId[];
    updatedAt: number;
};

const SESSION_DRAFT_KEY = 'tax_wizard_session_v4';
const WIZARD_DRAFTS_CACHE_KEY = (uid: string) => `wizard_drafts_v1_${uid}`;

function migrateLegacyCountryCode(countryCode: string): string {
    return (countryCode || '').toUpperCase() === 'CZ' ? 'UA' : countryCode;
}

function migrateLegacyStepId(stepId: StepId): StepId {
    if (stepId === 'deductions_intro') return 'deductions_credits';
    return stepId;
}

function migrateLegacyProfile(profile: TaxProfile): TaxProfile {
    if (!profile || typeof profile !== 'object') return DEFAULT_PROFILE;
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

function declarationToDraft(d: DeclarationDto): WizardDraft | null {
    if (!d.profileSnapshot) return null;
    try {
        const profile = migrateLegacyProfile(JSON.parse(d.profileSnapshot) as TaxProfile);
        const stepId = d.wizardStepId ? migrateLegacyStepId(d.wizardStepId as StepId) : 'residence_country';
        const visited: StepId[] = d.visitedSteps
            ? (JSON.parse(d.visitedSteps) as StepId[]).map(migrateLegacyStepId)
            : ['residence_country'];
        return {
            id: d.id,
            name: d.name ?? `Декларація ${new Date(d.updatedAtUtc ?? d.createdAtUtc).toLocaleDateString()}`,
            profile,
            currentStepId: stepId,
            visitedSteps: visited,
            updatedAt: new Date(d.updatedAtUtc ?? d.createdAtUtc).getTime(),
        };
    } catch {
        return null;
    }
}

function getComponentForStep(stepId: StepId): React.LazyExoticComponent<React.FC<StepProps>> | null {
    if (stepId.startsWith('residence_')) return StepResidence;
    if (stepId.startsWith('work_mismatch_')) return StepResidence;
    if (stepId === 'tax_class' || stepId === 'tax_regime') return StepResidence;
    if (stepId.startsWith('income_')) return StepIncome;
    if (stepId === 'assets_ukraine' || stepId === 'social_insurance' || stepId === 'financial_assistance' || stepId === 'government_benefits') return StepIncome;
    if (stepId === 'selfemployed_gate' || stepId === 'selfemployed_financials') return StepSelfEmployed;
    if (stepId === 'deductions_intro' || stepId === 'deductions_credits' || stepId === 'deductions_fop' || stepId === 'fop_group' || stepId === 'fop_financials' || stepId === 'family_status') return StepDeductions;
    if (stepId.startsWith('de_')) return StepDeGermany;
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
    const { theme } = useTheme();
    const isDark = theme === 'dark';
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
    const [saveBeforeCreateOpen, setSaveBeforeCreateOpen] = useState(false);
    const [sessionHydrated, setSessionHydrated] = useState(false);
    const previousCountryRef = useRef<string>('');
    const skipCountryResetRef = useRef(false);
    const initialLoadRef = useRef(true);
    const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isSavingRef = useRef(false);
    const pendingDataRef = useRef<{
        profile: TaxProfile; currentStepId: StepId; visitedSteps: StepId[];
        activeDraftId: string | null; hasProgress: boolean; autosaveToAccount: boolean;
        isAuthenticated: boolean; userId: string | null;
    } | null>(null);

    const hasProgress =
        currentStepId !== 'residence_country' ||
        profile.residencePeriods.length > 0 ||
        profile.incomes.length > 0;
    const selectedCountry = profile.residencePeriods[0]?.country || '';

    // Preload all country tax modules in the background on mount so that
    // getCountryTaxSystem() is ready before the user finishes step 1.
    useEffect(() => {
        getSupportedCountries().forEach(preloadCountry);
    }, []);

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
                const parsed = JSON.parse(raw) as { id?: string; profile?: TaxProfile; currentStepId?: StepId; visitedSteps?: StepId[] };
                if (parsed?.profile) setProfile(migrateLegacyProfile(parsed.profile));
                if (parsed?.currentStepId) setCurrentStepId(migrateLegacyStepId(parsed.currentStepId));
                if (Array.isArray(parsed?.visitedSteps) && parsed.visitedSteps.length > 0) {
                    setVisitedSteps(parsed.visitedSteps.map((step) => migrateLegacyStepId(step)));
                }
                if (parsed?.id) setActiveDraftId(parsed.id);
            }
        } catch {
            // ignore broken session draft
        } finally {
            setSessionHydrated(true);
        }
    }, []);

    // Load drafts from API on login.
    useEffect(() => {
        if (!isAuthenticated || !user?.id) {
            setDrafts((prev) => (prev.length === 0 ? prev : []));
            setActiveDraftId((prev) => (prev === null ? prev : null));
            setAutosaveToAccount((prev) => (prev === true ? prev : true));
            initialLoadRef.current = true;
            return;
        }
        if (!initialLoadRef.current) return;
        initialLoadRef.current = false;

        // Show cached drafts immediately while API fetches
        const userId = user.id;
        // Remove old conflicting cache format (DeclarationDto[] stored under old key)
        try { localStorage.removeItem(`decl_cache_v1_${userId}`); } catch {}
        try {
            const cached = localStorage.getItem(WIZARD_DRAFTS_CACHE_KEY(userId));
            if (cached) {
                const parsed = JSON.parse(cached) as WizardDraft[];
                // Validate each draft has a proper profile object before using
                const valid = parsed.filter(d => d && d.profile && Array.isArray(d.profile.residencePeriods));
                if (valid.length > 0) setDrafts(valid);
            }
        } catch {}

        listDeclarations()
            .then(items => {
                const loaded = items
                    .filter(d => d.status === 'Draft' && d.profileSnapshot)
                    .map(declarationToDraft)
                    .filter((d): d is WizardDraft => d !== null)
                    .sort((a, b) => b.updatedAt - a.updatedAt);
                setDrafts(loaded);
                try { localStorage.setItem(WIZARD_DRAFTS_CACHE_KEY(userId), JSON.stringify(loaded)); } catch {}
                if (loaded.length >= MAX_DRAFTS) {
                    setActiveDraftId(prev => {
                        if (prev !== null) return prev;
                        const newest = loaded[0];
                        if (!newest) return prev;
                        skipCountryResetRef.current = true;
                        setProfile(newest.profile);
                        setCurrentStepId(migrateLegacyStepId(newest.currentStepId));
                        setVisitedSteps(
                            Array.isArray(newest.visitedSteps) && newest.visitedSteps.length > 0
                            ? newest.visitedSteps.map((step: StepId) => migrateLegacyStepId(step))
                            : ['residence_country', migrateLegacyStepId(newest.currentStepId)]
                        );
                        setAutosaveToAccount(true);
                        return newest.id;
                    });
                }
            })
            .catch(() => setDrafts((prev) => (prev.length === 0 ? prev : [])));
    }, [isAuthenticated, user?.id]);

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

    // Keep ProfilePage's decl_cache in sync so it shows the correct country immediately.
    useEffect(() => {
        if (!activeDraftId || !user?.id || !selectedCountry || !sessionHydrated) return;
        try {
            const ck = `decl_cache_v1_${user.id}`;
            const raw = localStorage.getItem(ck);
            if (!raw) return;
            const items: Array<{ id: string; countryCode: string; _wizardUpdatedAt?: number }> = JSON.parse(raw);
            localStorage.setItem(ck, JSON.stringify(
                items.map(x => x.id === activeDraftId ? { ...x, countryCode: selectedCountry, _wizardUpdatedAt: Date.now() } : x)
            ));
        } catch {}
    }, [selectedCountry, activeDraftId, user?.id, sessionHydrated]);

    // Auto-load draft from URL param ?draft=<id> (when navigating from profile cabinet).
    const draftParamLoadedRef = useRef(false);
    useEffect(() => {
        if (draftParamLoadedRef.current) return;
        const draftId = searchParams.get('draft');
        if (!draftId || drafts.length === 0) return;

        const draft = drafts.find((d) => d.id === draftId);
        if (!draft || !draft.profile) return;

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

    // Keep pendingDataRef in sync so unmount-save has fresh values.
    useEffect(() => {
        pendingDataRef.current = {
            profile, currentStepId, visitedSteps, activeDraftId,
            hasProgress, autosaveToAccount, isAuthenticated, userId: user?.id ?? null,
        };
    });

    // Fire an API save with the given snapshot data (fire-and-forget).
    async function doSave(
        snap: { profile: TaxProfile; currentStepId: StepId; visitedSteps: StepId[]; activeDraftId: string | null },
        opts?: { onCreated?: (id: string, name: string) => void }
    ) {
        const snapshotStr = JSON.stringify(snap.profile);
        const visitedStr  = JSON.stringify(snap.visitedSteps);
        const countryCode = snap.profile.residencePeriods[0]?.country || 'UA';
        const taxYear     = snap.profile.taxYear || new Date().getFullYear();

        if (snap.activeDraftId) {
            await updateDeclaration(snap.activeDraftId, {
                taxYear, countryCode,
                profileSnapshot: snapshotStr,
                wizardStepId: snap.currentStepId,
                visitedSteps: visitedStr,
            });
        } else {
            const autoName = `Декларація ${new Date().toLocaleDateString()}`;
            const created  = await createDeclaration({
                taxYear, countryCode, name: autoName,
                profileSnapshot: snapshotStr,
                wizardStepId: snap.currentStepId,
                visitedSteps: visitedStr,
            });
            opts?.onCreated?.(created.id, created.name ?? autoName);
        }
    }

    // Autosave: sessionStorage immediately, API debounced 800ms.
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
        } catch { /* ignore */ }

        if (!isAuthenticated || !user?.id || !hasProgress || !autosaveToAccount) return;

        const userId = user.id;
        if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = setTimeout(async () => {
            if (isSavingRef.current) return;
            isSavingRef.current = true;
            try {
                await doSave({ profile, currentStepId, visitedSteps, activeDraftId }, {
                    onCreated: (id, name) => {
                        const newDraft: WizardDraft = {
                            id, name, profile, currentStepId,
                            visitedSteps: visitedSteps ?? [], updatedAt: Date.now(),
                        };
                        setActiveDraftId(id);
                        setDrafts(prev => {
                            const next = [newDraft, ...prev].sort((a, b) => b.updatedAt - a.updatedAt);
                            try { localStorage.setItem(WIZARD_DRAFTS_CACHE_KEY(userId), JSON.stringify(next)); } catch {}
                            return next;
                        });
                    },
                });
                if (activeDraftId) {
                    setDrafts(prev => {
                        const next = prev.map(d =>
                            d.id === activeDraftId
                                ? { ...d, profile, currentStepId, visitedSteps: visitedSteps ?? [], updatedAt: Date.now() }
                                : d
                        ).sort((a, b) => b.updatedAt - a.updatedAt);
                        try { localStorage.setItem(WIZARD_DRAFTS_CACHE_KEY(userId), JSON.stringify(next)); } catch {}
                        return next;
                    });
                }
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                const isLimit = msg.includes('ліміт') || msg.includes('limit') || msg.includes('Досягнуто');
                if (isLimit) {
                    toast.error('Досягнуто ліміт 5 чернеток. Видаліть стару декларацію у профілі.', { duration: 6000 });
                } else {
                    toast.error(`Автозбереження не вдалося: ${msg}`);
                }
            } finally {
                isSavingRef.current = false;
            }
        }, 800);

        return () => {
            if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
        };
    }, [profile, currentStepId, visitedSteps, sessionHydrated, isAuthenticated, user?.id, activeDraftId, hasProgress, autosaveToAccount]);

    // Save immediately when user navigates away from the wizard.
    useEffect(() => {
        return () => {
            const d = pendingDataRef.current;
            if (!d || !d.isAuthenticated || !d.userId || !d.hasProgress || !d.autosaveToAccount) return;
            if (autosaveTimerRef.current) {
                clearTimeout(autosaveTimerRef.current);
                autosaveTimerRef.current = null;
                // Synchronously update ProfilePage's cache before the async save so it
                // shows the correct country even if reloadDrafts() wins the race.
                if (d.activeDraftId) {
                    const newCC = d.profile.residencePeriods[0]?.country || 'UA';
                    try {
                        const ck = `decl_cache_v1_${d.userId}`;
                        const raw = localStorage.getItem(ck);
                        if (raw) {
                            const items: Array<{ id: string; countryCode: string; _wizardUpdatedAt?: number }> = JSON.parse(raw);
                            localStorage.setItem(ck, JSON.stringify(
                                items.map(x => x.id === d.activeDraftId ? { ...x, countryCode: newCC, _wizardUpdatedAt: Date.now() } : x)
                            ));
                        }
                    } catch {}
                }
                doSave({ profile: d.profile, currentStepId: d.currentStepId, visitedSteps: d.visitedSteps, activeDraftId: d.activeDraftId })
                    .catch(() => {});
            }
        };
    }, []);

    const handleLoadDraft = (draftId: string) => {
        if (draftId === '__none') {
            setActiveDraftId(null);
            setAutosaveToAccount(false);
            return;
        }
        const draft = drafts.find((d) => d.id === draftId);
        if (!draft || !draft.profile) return;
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

    // Core: create a brand-new blank draft with auto-generated name and reset wizard to step 1
    const createBlankDraftNow = async () => {
        const autoName = `${t('wizard.drafts.manualName') ?? 'Чернетка'} ${new Date().toLocaleDateString()}`;

        // Reset wizard immediately - before the API call, so step 1 is guaranteed
        const freshProfile = { ...DEFAULT_PROFILE };
        skipCountryResetRef.current = true;
        setProfile(freshProfile);
        setCurrentStepId('residence_country');
        setVisitedSteps(['residence_country']);
        setActiveDraftId(null);
        setAutosaveToAccount(false);
        setIsSidebarOpen(false);
        try { sessionStorage.removeItem(SESSION_DRAFT_KEY); } catch {}
        window.scrollTo({ top: 0, behavior: 'smooth' });

        // Then persist to API (non-blocking for the UX reset above)
        try {
            const created = await createDeclaration({
                taxYear: new Date().getFullYear(),
                countryCode: 'UA',
                name: autoName,
            });
            setActiveDraftId(created.id);
            setAutosaveToAccount(true);
            const newDraft: WizardDraft = {
                id: created.id,
                name: created.name ?? autoName,
                profile: freshProfile,
                currentStepId: 'residence_country',
                visitedSteps: ['residence_country'],
                updatedAt: Date.now(),
            };
            setDrafts(prev => {
                const next = [newDraft, ...prev].sort((a, b) => b.updatedAt - a.updatedAt);
                if (user?.id) try { localStorage.setItem(WIZARD_DRAFTS_CACHE_KEY(user.id), JSON.stringify(next)); } catch {}
                return next;
            });
            toast.success(t('wizard.drafts.created') ?? 'Нову чернетку створено');
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            if (msg.includes('ліміт') || msg.includes('Досягнуто')) {
                toast.error('Досягнуто ліміт 5 чернеток. Видаліть стару у профілі.', { duration: 6000 });
            } else {
                toast.error(t('wizard.drafts.saveError') ?? 'Не вдалося створити чернетку');
            }
        }
    };

    const MAX_DRAFTS = 5;

    const handleCreateDraft = () => {
        if (drafts.length >= MAX_DRAFTS) {
            toast.error(
                language === 'uk'
                    ? `Досягнуто ліміт ${MAX_DRAFTS} декларацій. Видаліть стару, щоб створити нову.`
                    : `You have reached the limit of ${MAX_DRAFTS} declarations. Delete an old one to create a new one.`,
                { duration: 6000 }
            );
            return;
        }
        if (hasProgress) {
            setSaveBeforeCreateOpen(true);
        } else {
            void createBlankDraftNow();
        }
    };

    const handleSaveCurrentAndCreate = async () => {
        if (autosaveTimerRef.current) {
            clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = null;
        }
        if (isAuthenticated && hasProgress && autosaveToAccount) {
            try {
                await doSave({ profile, currentStepId, visitedSteps, activeDraftId }, {
                    onCreated: (id, name) => {
                        const saved: WizardDraft = {
                            id, name, profile, currentStepId,
                            visitedSteps: visitedSteps ?? [], updatedAt: Date.now(),
                        };
                        setActiveDraftId(id);
                        setDrafts(prev => {
                            const next = [saved, ...prev].sort((a, b) => b.updatedAt - a.updatedAt);
                            if (user?.id) try { localStorage.setItem(WIZARD_DRAFTS_CACHE_KEY(user.id), JSON.stringify(next)); } catch {}
                            return next;
                        });
                    },
                });
                toast.success(t('wizard.drafts.saved') ?? 'Чернетку збережено');
            } catch {
                // proceed even if save failed
            }
        }
        setSaveBeforeCreateOpen(false);
        await createBlankDraftNow();
    };

    const handleDiscardAndCreate = async () => {
        setSaveBeforeCreateOpen(false);
        await createBlankDraftNow();
    };

    const handleRenameDraft = () => {
        if (!activeDraftId) return;
        const current = drafts.find((d) => d.id === activeDraftId);
        if (!current) return;
        setRenameValue(current.name);
        setRenameDialogOpen(true);
    };

    const confirmRenameDraft = async () => {
        const trimmed = renameValue.trim();
        if (!trimmed || !activeDraftId) return;
        try {
            const existing = drafts.find(d => d.id === activeDraftId);
            if (!existing) return;
            await updateDeclaration(activeDraftId, {
                taxYear: existing.profile.taxYear || new Date().getFullYear(),
                countryCode: existing.profile.residencePeriods[0]?.country || 'UA',
                name: trimmed,
            });
            setDrafts(prev => prev.map(d => d.id === activeDraftId ? { ...d, name: trimmed } : d));
            setRenameDialogOpen(false);
        } catch {
            toast.error(t('wizard.drafts.saveError') || 'Не вдалося перейменувати чернетку');
        }
    };

    const handleDeleteDraft = () => {
        if (!activeDraftId) return;
        setDeleteConfirmOpen(true);
    };

    const confirmDeleteDraft = async () => {
        if (!activeDraftId) return;
        try {
            await deleteDeclaration(activeDraftId);
            setDrafts(prev => prev.filter(d => d.id !== activeDraftId));
            setActiveDraftId(null);
            setAutosaveToAccount(false);
            setProfile(DEFAULT_PROFILE);
            setCurrentStepId('residence_country');
            setVisitedSteps(['residence_country']);
            setDeleteConfirmOpen(false);
            toast.success(t('wizard.drafts.deleted') || 'Чернетку видалено');
        } catch {
            toast.error(t('wizard.drafts.deleteError') || 'Не вдалося видалити чернетку');
            setDeleteConfirmOpen(false);
        }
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
        // If user selected a new country but didn't click "Змінити", apply it now
        if (currentStepId === 'residence_country' && profile.pendingResidenceCountry) {
            setProfile(prev => ({
                ...prev,
                residencePeriods: [{
                    country: prev.pendingResidenceCountry!,
                    start: `${prev.taxYear}-01-01`,
                    end: `${prev.taxYear}-12-31`,
                }],
                pendingResidenceCountry: undefined,
            }));
        }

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

    /**
     * Обгортка над setProfile: при зміні ключових "розгалужувальних" полів
     * автоматично очищає дані несумісних гілок, щоб уникнути подвійного рахунку.
     *
     * Приклад: якщо користувач заповнив "Джерела доходу", потім повернувся
     * і вибрав "ФОП" — старі доходи з income_list очищаються, бо ФОП
     * вводить виручку окремо. І навпаки.
     */
    const handleSetProfile: Dispatch<SetStateAction<TaxProfile>> = (updater) => {
        setProfile(prev => {
            const next = typeof updater === 'function' ? updater(prev) : updater;

            // ── Зміна entrepreneurStatus ──────────────────────────────────────
            if (next.entrepreneurStatus !== prev.entrepreneurStatus) {
                // → ФОП: очищаємо profile.incomes (стандартні доходи),
                //   бо ФОП вводить виручку через окремі поля fopAnnualRevenue.
                //   Після заповнення ФОП-кроків користувач зможе додати
                //   ДОДАТКОВІ доходи (оренда, дивіденди) в income_list знову.
                if (next.entrepreneurStatus === 'FOP') {
                    return {
                        ...next,
                        incomes: [],
                    };
                }
                // → Не ФОП: очищаємо ФОП-специфічні поля, щоб не залишалось
                //   сміття від попереднього шляху.
                if (prev.entrepreneurStatus === 'FOP') {
                    return {
                        ...next,
                        fopGroup: undefined,
                        fopAnnualRevenue: undefined,
                        fopAnnualExpenses: undefined,
                        fopUscActual: undefined,
                        fopVatRegistered: undefined,
                    };
                }
            }

            // ── Зміна selfEmployedStatus (BG/PL/DE/FR/ES) ────────────────────
            // Якщо обрали інший статус самозайнятості — скидаємо фінансові дані,
            // бо ліміти, ставки та поля відрізняються між режимами.
            if (next.selfEmployedStatus !== prev.selfEmployedStatus) {
                return {
                    ...next,
                    selfEmployedRevenue: undefined,
                    selfEmployedExpenses: undefined,
                    selfEmployedActivityType: undefined,
                    selfEmployedUseStandardExpenses: undefined,
                    selfEmployedCurrency: undefined,
                };
            }

            // ── Зміна fopGroup ────────────────────────────────────────────────
            // При зміні групи ФОП очищаємо введену виручку та витрати,
            // бо ліміти й логіка відрізняються (гр.1/2 — фіксований ЄП,
            // гр.3 — відсоток від виручки, загальна — чистий прибуток).
            if (next.fopGroup !== prev.fopGroup && prev.fopGroup !== undefined) {
                return {
                    ...next,
                    fopAnnualRevenue: undefined,
                    fopAnnualExpenses: undefined,
                };
            }

            return next;
        });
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

            {/* Draft management - only when authenticated */}
            {isAuthenticated && (
                <div className="ds-wiz-drafts">
                    <div className="ds-wiz-drafts-label">
                        <span>{t('wizard.drafts.count') || 'Чернетки'}</span>
                        <span style={{ color: 'rgba(148,163,184,0.50)' }}>{drafts.length}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                        <Select value={activeDraftId || '__none'} onValueChange={handleLoadDraft}>
                            <SelectTrigger
                                className="[&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:max-w-full [&_[data-slot=select-value]]:overflow-hidden [&_[data-slot=select-value]]:text-ellipsis [&_[data-slot=select-value]]:whitespace-nowrap"
                                style={{
                                    background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
                                    border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.10)'}`,
                                    height: 34,
                                    fontSize: 12,
                                    color: isDark ? '#e2e8f0' : '#0f172a',
                                    borderRadius: 8,
                                    width: 160,
                                    minWidth: 0,
                                    overflow: 'hidden',
                                }}
                            >
                                <SelectValue placeholder={t('wizard.drafts.select') || 'Вибрати чернетку'} />
                            </SelectTrigger>
                            <SelectContent>
                                {drafts.map((d) => (
                                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <button className="ds-wiz-draft-btn" disabled={!activeDraftId} onClick={handleRenameDraft} title={t('wizard.drafts.rename') || 'Перейменувати'}
                            style={{ width: 34, height: 34, padding: 0, flexShrink: 0 }}>
                            ✎
                        </button>
                        <button className="ds-wiz-draft-btn ds-wiz-draft-btn--danger" disabled={!activeDraftId} onClick={handleDeleteDraft} title={t('wizard.drafts.delete') || 'Видалити'}
                            style={{ width: 34, height: 34, padding: 0, flexShrink: 0 }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                            </svg>
                        </button>
                    </div>
                    <button
                        className="ds-wiz-draft-btn"
                        style={{ display: 'flex', width: '100%', marginTop: 7, justifyContent: 'center', fontSize: 12, opacity: drafts.length >= MAX_DRAFTS ? 0.45 : 1, cursor: drafts.length >= MAX_DRAFTS ? 'not-allowed' : 'pointer' }}
                        onClick={handleCreateDraft}
                        title={drafts.length >= MAX_DRAFTS ? (language === 'uk' ? `Ліміт ${MAX_DRAFTS} декларацій досягнуто` : `Limit of ${MAX_DRAFTS} declarations reached`) : undefined}
                    >
                        + {t('wizard.drafts.create') || 'Створити'} {drafts.length}/{MAX_DRAFTS}
                    </button>
                </div>
            )}
        </>
    );

    return (
        <div className="ds-wiz-shell">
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
                        <span style={{ fontSize: 14, fontWeight: 700, color: isDark ? '#f1f5f9' : '#0f172a' }}>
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
                                <SelectTrigger
                                    className="[&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:max-w-full [&_[data-slot=select-value]]:overflow-hidden [&_[data-slot=select-value]]:text-ellipsis [&_[data-slot=select-value]]:whitespace-nowrap"
                                    style={{
                                        flex: 1, minWidth: 0, overflow: 'hidden',
                                        background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
                                        border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.10)'}`,
                                        height: 32, fontSize: 12, color: isDark ? '#e2e8f0' : '#0f172a', borderRadius: 8,
                                    }}>
                                    <SelectValue placeholder={t('wizard.drafts.select') || 'Вибрати чернетку'} />
                                </SelectTrigger>
                                <SelectContent>
                                        {drafts.map((d) => (
                                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <button className="ds-wiz-draft-btn" disabled={!activeDraftId} onClick={handleRenameDraft}
                                style={{ width: 32, height: 32, padding: 0, flexShrink: 0 }}>✎</button>
                            <button className="ds-wiz-draft-btn ds-wiz-draft-btn--danger" disabled={!activeDraftId} onClick={handleDeleteDraft}
                                style={{ width: 32, height: 32, padding: 0, flexShrink: 0 }}>
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="3 6 5 6 21 6"/>
                                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                                    <path d="M10 11v6"/><path d="M14 11v6"/>
                                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                                </svg>
                            </button>
                        </div>
                        <button
                            className="ds-wiz-draft-btn"
                            style={{ display: 'flex', width: '100%', marginTop: 6, justifyContent: 'center', fontSize: 12 }}
                            onClick={handleCreateDraft}
                        >
                            + {t('wizard.drafts.create') || 'Створити'}
                        </button>
                    </div>
                )}

                {/* Test-mode banner */}
                {testCaseState?.testCaseId && (
                    <div style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        gap: 12, padding: '10px 20px',
                        background: isDark ? 'rgba(99,102,241,0.12)' : 'rgba(99,102,241,0.07)',
                        borderBottom: isDark ? '1px solid rgba(99,102,241,0.25)' : '1px solid rgba(99,102,241,0.20)',
                        flexWrap: 'wrap',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <FlaskConical size={15} style={{ color: isDark ? 'rgba(129,140,248,0.9)' : '#4f46e5', flexShrink: 0 }} />
                            <span style={{ fontSize: 13, color: isDark ? 'rgba(199,210,254,0.9)' : '#3730a3', fontWeight: 600 }}>
                                {language === 'uk' ? 'Режим перевірки тест-кейса' : 'Test case review mode'}
                                {testCaseState.testCaseTitle && (
                                    <span style={{ fontWeight: 400, color: isDark ? 'rgba(199,210,254,0.65)' : 'rgba(55,48,163,0.70)', marginLeft: 6 }}>
                                        - {typeof testCaseState.testCaseTitle === 'string'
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
                                background: isDark ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.10)',
                                border: isDark ? '1px solid rgba(99,102,241,0.35)' : '1px solid rgba(99,102,241,0.30)',
                                color: isDark ? '#a5b4fc' : '#4338ca',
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
                        <Suspense fallback={
                            <div style={{ padding: '40px 0', textAlign: 'center', color: 'rgba(148,163,184,0.55)', fontSize: 14 }}>
                                {t('common.loading') || 'Завантаження…'}
                            </div>
                        }>
                            {CurrentComponent ? (
                                <CurrentComponent
                                    profile={profile}
                                    setProfile={handleSetProfile}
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
                        </Suspense>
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
                                    opacity: canNext ? 1 : 0.40,
                                    cursor: canNext ? 'pointer' : 'default',
                                    display: 'flex', alignItems: 'center', gap: 8,
                                }}
                            >
                                {t('common.next') || 'Далі'}
                            </button>
                        )}
                    </div>
                </footer>
            </div>

            {/* ─── MOBILE SIDEBAR OVERLAY ─── */}
            {isSidebarOpen && (
                <div className="ds-wiz-mob-overlay lg:hidden">
                    <div style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        marginBottom: 20, paddingBottom: 16,
                        borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'}`,
                    }}>
                        <h2 style={{ fontSize: 15, fontWeight: 800, color: isDark ? '#f1f5f9' : '#0f172a', margin: 0 }}>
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

            {/* Save-before-create confirmation dialog */}
            <AlertDialog open={saveBeforeCreateOpen} onOpenChange={setSaveBeforeCreateOpen}>
                <AlertDialogContent style={{
                    background: isDark ? 'rgb(8, 16, 36)' : '#ffffff',
                    border: `1px solid ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'}`,
                    borderRadius: 16,
                    color: isDark ? '#f1f5f9' : '#0f172a',
                    maxWidth: 420,
                }}>
                    <AlertDialogHeader>
                        <AlertDialogTitle style={{ color: isDark ? '#f1f5f9' : '#0f172a', fontSize: 16, fontWeight: 700 }}>
                            {t('wizard.drafts.saveBeforeCreateTitle') || 'Зберегти поточну чернетку?'}
                        </AlertDialogTitle>
                        <AlertDialogDescription style={{ color: isDark ? 'rgba(148,163,184,0.75)' : '#64748b', fontSize: 13 }}>
                            {activeDraftId
                                ? `«${(drafts.find(d => d.id === activeDraftId)?.name ?? t('wizard.drafts.currentSession') ?? 'Поточна сесія')}» - ${t('wizard.drafts.saveBeforeCreateDesc') ?? 'зберегти зміни перед тим, як почати нову чернетку?'}`
                                : (t('wizard.drafts.saveBeforeCreateDescNew') || 'У вас є незбережений прогрес. Зберегти як нову чернетку перед тим, як почати?')
                            }
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter style={{ flexDirection: 'column', gap: 8, alignItems: 'stretch' }}>
                        <AlertDialogAction
                            onClick={handleSaveCurrentAndCreate}
                            style={{
                                background: 'rgba(59,130,246,0.18)',
                                border: '1px solid rgba(59,130,246,0.35)',
                                color: '#60a5fa',
                                borderRadius: 8,
                                fontSize: 13,
                                fontWeight: 600,
                                padding: '9px 16px',
                            }}
                        >
                            {t('wizard.drafts.saveAndCreate') || '💾 Зберегти і створити нову'}
                        </AlertDialogAction>
                        <AlertDialogAction
                            onClick={handleDiscardAndCreate}
                            style={{
                                background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                                border: `1px solid ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'}`,
                                color: isDark ? '#e2e8f0' : '#0f172a',
                                borderRadius: 8,
                                fontSize: 13,
                                padding: '9px 16px',
                            }}
                        >
                            {t('wizard.drafts.discardAndCreate') || 'Не зберігати, почати нову'}
                        </AlertDialogAction>
                        <AlertDialogCancel style={{
                            background: 'transparent',
                            border: 'none',
                            color: isDark ? 'rgba(148,163,184,0.55)' : '#94a3b8',
                            borderRadius: 8,
                            fontSize: 13,
                            padding: '6px 16px',
                        }}>
                            {t('common.cancel') || 'Скасувати'}
                        </AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Rename draft dialog */}
            <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
                <DialogContent style={{
                    background: isDark ? 'rgb(8, 16, 36)' : '#ffffff',
                    border: `1px solid ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'}`,
                    borderRadius: 16,
                    color: isDark ? '#f1f5f9' : '#0f172a',
                    maxWidth: 400,
                }}>
                    <DialogHeader>
                        <DialogTitle style={{ color: isDark ? '#f1f5f9' : '#0f172a', fontSize: 16, fontWeight: 700 }}>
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
                            background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                            border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'}`,
                            borderRadius: 8, color: isDark ? '#f1f5f9' : '#0f172a',
                            fontSize: 13, outline: 'none',
                        }}
                    />
                    <DialogFooter>
                        <button onClick={() => setRenameDialogOpen(false)} style={{
                            padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                            background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                            border: `1px solid ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'}`,
                            color: isDark ? '#e2e8f0' : '#0f172a',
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
                    background: isDark ? 'rgb(8, 16, 36)' : '#ffffff',
                    border: `1px solid ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'}`,
                    borderRadius: 16,
                    color: isDark ? '#f1f5f9' : '#0f172a',
                    maxWidth: 400,
                }}>
                    <AlertDialogHeader>
                        <AlertDialogTitle style={{ color: isDark ? '#f1f5f9' : '#0f172a', fontSize: 16, fontWeight: 700 }}>
                            {t('wizard.drafts.deleteConfirm') || 'Видалити чернетку?'}
                        </AlertDialogTitle>
                        <AlertDialogDescription style={{ color: isDark ? 'rgba(148,163,184,0.75)' : '#64748b', fontSize: 13 }}>
                            «{drafts.find(d => d.id === activeDraftId)?.name}»
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel style={{
                            background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
                            border: `1px solid ${isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'}`,
                            color: isDark ? '#e2e8f0' : '#0f172a',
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
