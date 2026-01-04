import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft, ArrowRight, Save } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { useLanguage } from '@/i18n/LanguageContext';
import { toast } from 'sonner';
import { TaxProfile, DEFAULT_PROFILE } from '@/lib/tax/types';
import { StepResidence } from './steps/StepResidence';
import { StepIncome } from './steps/StepIncome';
import { StepDeductions } from './steps/StepDeductions';
import { StepDeductionsExtended } from './steps/StepDeductionsExtended';
import { StepSummary } from './steps/StepSummary';
import { QuestionTree } from './QuestionTree';
import { getNextStep, getPreviousStep, getTreeNodes, WIZARD_GROUPS, isStepRelevant } from '@/lib/wizard/flow';
import { StepId, StepProps } from '@/lib/wizard/types';
import { Currency } from '@/lib/tax/money';

function getComponentForStep(stepId: StepId): React.FC<StepProps> | null {
    if (stepId.startsWith('residence_')) return StepResidence;
    if (stepId.startsWith('work_mismatch_')) return StepResidence;
    if (stepId.startsWith('income_') || stepId === 'assets_ukraine' || stepId === 'social_insurance' || stepId === 'financial_assistance') return StepIncome;
    if (stepId === 'deductions_early_filing' || stepId === 'deductions_health_insurance' || stepId === 'deductions_loans' || stepId === 'deductions_foreign_assets') return StepDeductions;
    if (stepId.startsWith('deductions_')) return StepDeductionsExtended;
    if (stepId === 'summary') return StepSummary;
    return null;
}

export function WizardShell() {
    const { t } = useLanguage();
    const [currentStepId, setCurrentStepId] = useState<StepId>('residence_country');
    const [profile, setProfile] = useState<TaxProfile>(DEFAULT_PROFILE);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    // Global currency selector - EUR by default
    const [displayCurrency, setDisplayCurrency] = useState<Currency>('EUR');

    // Initial Load
    useEffect(() => {
        const saved = localStorage.getItem('tax_wizard_v3_2_0_draft') || localStorage.getItem('tax_wizard_v3_1_1a_draft');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                // Migrate old version to new structure
                if (parsed.meta?.version === '3.1.1a' || parsed.meta?.version === '3.2.0') {
                    // Ensure deductions structure exists
                    if (!parsed.deductions) {
                        parsed.deductions = DEFAULT_PROFILE.deductions;
                    }
                    parsed.meta = { version: '3.2.0' };
                    setProfile(parsed);
                }
            } catch (e) {
                console.error("Failed to load draft");
            }
        }
    }, []);

    // Derived State
    const treeNodes = getTreeNodes(currentStepId, profile);
    const allSteps = WIZARD_GROUPS.flatMap(g => g.steps);
    const relevantSteps = allSteps.filter(s => isStepRelevant(s as StepId, profile));
    const currentIndex = relevantSteps.indexOf(currentStepId);
    const totalRelevantSteps = relevantSteps.length;
    const progress = currentIndex >= 0 ? ((currentIndex + 1) / totalRelevantSteps) * 100 : 0;

    const handleNext = () => {
        const next = getNextStep(currentStepId, profile);
        if (next) {
            setCurrentStepId(next);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            // Reached end?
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
        // Allow jumping if step is accessible (e.g. completed or current)
        // In this liberal design, we might allow jumping to any 'relevant' step,
        // but typically only 'completed' ones.
        // For now, let's allow it for tree navigation.
        setCurrentStepId(stepId);
        setIsSidebarOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSave = () => {
        localStorage.setItem('tax_wizard_v3_2_0_draft', JSON.stringify(profile));
        toast.success(t('common.saved') || "Draft saved");
    };

    const CurrentComponent = getComponentForStep(currentStepId);

    return (
        <div className="min-h-screen bg-background flex flex-col md:flex-row">
            {/* Sidebar / Question Tree - Desktop */}
            <div className="hidden md:block w-80 p-6 border-r border-border h-screen sticky top-0 overflow-y-auto bg-muted/10">
                <div className="mb-8">
                    <h2 className="text-lg font-bold mb-2">{t('wizard.sidebarTitle') || 'My Tax Journey'}</h2>
                </div>
                <QuestionTree
                    nodes={treeNodes}
                    onNodeClick={handleJump}
                />
            </div>

            {/* Mobile Header / Sidebar Toggle */}
            <div className="md:hidden flex items-center justify-between p-4 border-b bg-card">
                <h1 className="font-semibold">{t('wizard.mobileTitle') || 'Tax Wizard'}</h1>
                <Button variant="outline" size="sm" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
                    {isSidebarOpen ? (t('wizard.closeMenu') || 'Close Menu') : (t('wizard.menu') || 'Menu')}
                </Button>
            </div>

            {/* Mobile Sidebar Overlay */}
            {isSidebarOpen && (
                <div className="md:hidden fixed inset-0 z-50 bg-background/95 p-6 overflow-y-auto">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-lg font-bold">{t('wizard.progress') || 'Progress'}</h2>
                        <Button variant="ghost" onClick={() => setIsSidebarOpen(false)}>{t('wizard.close') || 'Close'}</Button>
                    </div>
                    <QuestionTree
                        nodes={treeNodes}
                        onNodeClick={handleJump}
                    />
                </div>
            )}

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-h-screen">
                {/* Header (Desktop) */}
                <header className="hidden md:flex h-16 border-b border-border items-center justify-between px-8 bg-card/50 backdrop-blur sticky top-0 z-10">
                    <div className="flex items-center gap-4">
                        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-medium">BETA v3.1.1a</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={handleSave}>
                            <Save className="w-4 h-4 mr-2" />
                            {t('wizard.saveDraft') || 'Save Draft'}
                        </Button>
                    </div>
                </header>

                {/* Progress Bar - Blue */}
                <div className="w-full bg-slate-200 h-2">
                    <div 
                        className="bg-blue-600 h-full transition-all duration-500 ease-out"
                        style={{ width: `${progress}%` }}
                    />
                </div>

                {/* Step Content */}
                <main className="flex-1 p-4 md:p-8 max-w-4xl mx-auto w-full">
                    <div className="mb-4">
                        <div className="text-sm text-muted-foreground">
                            {t('questionnaire.stepOf') || 'Step'} {currentIndex + 1} {t('common.of') || 'of'} {totalRelevantSteps}
                        </div>
                    </div>

                    <Card className="p-6 md:p-8 min-h-[400px] border-dashed border-2 flex flex-col bg-card shadow-sm">
                        {CurrentComponent ? (
                            <CurrentComponent
                                profile={profile}
                                setProfile={setProfile}
                                onNext={handleNext}
                                onBack={handleBack}
                                onJump={handleJump}
                                stepId={currentStepId}
                                displayCurrency={displayCurrency}
                                setDisplayCurrency={setDisplayCurrency}
                            />
                        ) : (
                            <div>Step Component Not Found for {currentStepId}</div>
                        )}
                    </Card>
                </main>

                {/* Footer / Navigation */}
                <footer className="p-4 md:p-8 border-t border-border bg-card mt-auto sticky bottom-0 z-10">
                    <div className="max-w-4xl mx-auto w-full flex justify-between">
                        <Button
                            variant="outline"
                            size="lg"
                            onClick={handleBack}
                            disabled={!getPreviousStep(currentStepId, profile)}
                        >
                            <ArrowLeft className="w-5 h-5 mr-2" />
                            {t('wizard.backButton') || 'Back'}
                        </Button>

                        {!currentStepId.includes('summary') && (
                            <Button size="lg" onClick={handleNext}>
                                {t('wizard.nextButton') || 'Next'}
                                <ArrowRight className="w-5 h-5 ml-2" />
                            </Button>
                        )}
                    </div>
                </footer>
            </div>
        </div>
    );
}
