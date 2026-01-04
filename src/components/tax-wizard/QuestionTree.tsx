import React from 'react';
import { cn } from '@/lib/utils';
import { CheckCircle2, Circle, Lock, ArrowRightCircle } from 'lucide-react';
import { WizardNodeDisplay, StepId } from '@/lib/wizard/types';
import { useLanguage } from '@/i18n/LanguageContext';

interface QuestionTreeProps {
    nodes: WizardNodeDisplay[];
    onNodeClick: (id: StepId) => void;
}

// Mapping from step IDs to translation keys
const STEP_TRANSLATION_KEYS: Record<StepId, string> = {
    'residence_country': 'wizard.residence_country.title',
    'residence_status': 'wizard.residence_status.title',
    'residence_year': 'wizard.residence_year.title',
    'residence_dates': 'wizard.residence_dates.title',
    'work_mismatch_check': 'wizard.work_mismatch.title',
    'work_mismatch_details': 'wizard.work_details.title',
    'residence_vital_interests': 'wizard.vital_interests.title',
    'income_intro': 'wizard.income.title',
    'income_list': 'wizard.income.detailsTitle',
    'assets_ukraine': 'wizard.assets_ukraine.title',
    'social_insurance': 'wizard.social_insurance.title',
    'financial_assistance': 'wizard.financial_assistance.title',
    'deductions_health_insurance': 'wizard.deductions.socialHealthTitle',
    'deductions_loans': 'wizard.deductions.loansTitle',
    'deductions_foreign_assets': 'wizard.deductions.assetsTitle',
    'deductions_children': 'wizard.deductions.childrenTitle',
    'deductions_disability': 'wizard.deductions.disabilityTitle',
    'deductions_mortgage': 'wizard.deductions.mortgageTitle',
    'deductions_education': 'wizard.deductions.educationTitle',
    'deductions_voluntary': 'wizard.deductions.voluntaryTitle',
    'deductions_donations': 'wizard.deductions.donationsTitle',
    'deductions_renovation': 'wizard.deductions.renovationTitle',
    'deductions_early_filing': 'wizard.deductions.earlyFilingTitle',
    'summary': 'wizard.summary.title',
};

export const QuestionTree: React.FC<QuestionTreeProps> = ({ nodes, onNodeClick }) => {
    const { t } = useLanguage();
    return (
        <div className="space-y-1">
            {nodes.map((node) => {
                const isClickable = node.status === 'completed' || node.status === 'current';

                return (
                    <div
                        key={node.id}
                        onClick={() => isClickable && onNodeClick(node.id)}
                        className={cn(
                            "group flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-all duration-200",
                            node.status === 'current' && "bg-primary/10 text-primary font-medium",
                            node.status === 'completed' && "text-muted-foreground hover:bg-muted/50 hover:text-foreground cursor-pointer",
                            node.status === 'locked' && "text-muted-foreground/50 cursor-not-allowed",
                            node.status === 'next' && "text-muted-foreground/80"
                        )}
                    >
                        <div className="flex-shrink-0">
                            {node.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-green-500" />}
                            {node.status === 'current' && <Circle className="w-4 h-4 text-primary fill-primary/20 animate-pulse" />}
                            {node.status === 'next' && <Circle className="w-4 h-4" />}
                            {node.status === 'locked' && <Lock className="w-3 h-3" />}
                        </div>

                        <div className="flex-1 truncate">
                            {t(STEP_TRANSLATION_KEYS[node.id]) || node.title}
                        </div>

                        {node.status === 'current' && (
                            <ArrowRightCircle className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        )}
                    </div>
                );
            })}
        </div>
    );
};
