import { useState, useEffect } from 'react';
import { CheckCircle2, Circle, ChevronDown, ChevronRight, FileText, Lock } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export type TaskStatus = 'pending' | 'completed' | 'blocked';

export interface TaskItem {
    id: string;
    title: string;
    status: TaskStatus;
    subtasks?: TaskItem[];
    artifactLink?: string; // e.g., "design_doc.md"
    isGate?: boolean;
}

const INITIAL_TASKS: TaskItem[] = [
    {
        id: '0',
        title: 'Analyze existing TaxQuestionnaire implementation',
        status: 'completed',
        artifactLink: 'src/pages/TaxQuestionnaire.tsx'
    },
    {
        id: '1',
        title: 'Create detailed Tax Questionnaire Design Document (v3.1.1a)',
        status: 'completed',
        artifactLink: 'tax_questionnaire_design.md',
        subtasks: [
            { id: '2', title: 'Define Data Model (v3.1.1a strict)', status: 'completed' },
            { id: '3', title: 'Design Decision Tree & Logic Flow', status: 'completed' },
            { id: '4', title: 'Definition of Questionnaire Steps & Questions', status: 'completed' },
            { id: '5', title: 'Define Outputs & Determining Obligations', status: 'completed' },
        ]
    },
    {
        id: '6',
        title: 'Review Design with User (GATE)',
        status: 'completed',
        isGate: true
    },
    {
        id: '7',
        title: 'Implementation (v3.1.1a)',
        status: 'pending',
        subtasks: [
            { id: '8', title: 'Create TaskChecklist UI Component', status: 'completed', artifactLink: 'src/components/tax-wizard/TaskChecklist.tsx' },
            { id: '13', title: 'Create Wizard Shell & Navigation', status: 'completed', artifactLink: 'src/components/tax-wizard/WizardShell.tsx' },
            { id: '9', title: 'Implement taxUtils logic engine', status: 'pending', artifactLink: 'src/lib/tax/' },
            { id: '10', title: 'Create Questionnaire Steps (A-E)', status: 'pending', artifactLink: 'src/components/tax-wizard/steps/' },
            { id: '11', title: 'Implement Validation Engine', status: 'pending', artifactLink: 'src/lib/tax/validations.ts' },
            { id: '12', title: 'Run Manual Test Suite (25 cases)', status: 'pending' }
        ]
    }
];

const CHECKLIST_STORAGE_KEY = 'tax_questionnaire_redesign_tasks_v3_1_1a';

export interface TaskChecklistProps {
    className?: string;
    mode?: 'inline' | 'floating';
}

export function TaskChecklist({ className, mode = 'floating' }: TaskChecklistProps) {
    const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_TASKS);
    const [isOpen, setIsOpen] = useState(false);

    // Load from local storage on mount
    useEffect(() => {
        const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                // Simple merge logic: if length matches, assume structure is compatible and load state
                setTasks(prev => {
                    if (parsed.length === prev.length) return parsed;
                    return prev;
                });
            } catch (e) {
                console.error("Failed to load checklist", e);
            }
        }
    }, []);

    // Save on change
    useEffect(() => {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(tasks));
    }, [tasks]);

    const toggleTask = (taskId: string) => {
        setTasks(prev => {
            const newTasks = JSON.parse(JSON.stringify(prev)); // Deep clone

            const findAndToggle = (list: TaskItem[], parentBlocked: boolean = false): boolean => {
                for (const task of list) {
                    if (task.id === taskId) {
                        if (task.status === 'blocked' || parentBlocked) return false;

                        const newStatus = task.status === 'completed' ? 'pending' : 'completed';
                        task.status = newStatus;

                        // Auto-update children
                        if (task.subtasks) {
                            task.subtasks.forEach(t => t.status = newStatus);
                        }
                        return true;
                    }
                    if (task.subtasks) {
                        const subChanged = findAndToggle(task.subtasks, task.status === 'blocked');
                        if (subChanged) {
                            // Check if all children completed -> complete parent
                            const allComplete = task.subtasks.every(t => t.status === 'completed');
                            const anyPending = task.subtasks.some(t => t.status === 'pending');

                            if (allComplete && !task.isGate) task.status = 'completed';
                            else if (anyPending && task.status === 'completed' && !task.isGate) task.status = 'pending';

                            return true;
                        }
                    }
                }
                return false;
            };

            findAndToggle(newTasks);
            return newTasks;
        });
    };

    const calculateProgress = () => {
        let total = 0;
        let completed = 0;

        const visit = (list: TaskItem[]) => {
            list.forEach(t => {
                total++;
                if (t.status === 'completed') completed++;
                if (t.subtasks) visit(t.subtasks);
            });
        };
        visit(tasks);
        return total === 0 ? 0 : (completed / total) * 100;
    };

    const isBlocked = (task: TaskItem): boolean => {
        // Implementation (id 7) is blocked until Review (id 6) is complete
        if (task.id === '7') {
            const reviewTask = tasks.find(t => t.id === '6');
            return reviewTask?.status !== 'completed';
        }
        return false;
    };

    const renderTask = (task: TaskItem, depth = 0) => {
        const blocked = isBlocked(task);
        const isCompleted = task.status === 'completed';

        return (
            <div key={task.id} className={cn("flex flex-col", depth > 0 && "ml-6")}>
                <div className={cn(
                    "flex items-center py-2 group",
                    blocked && "opacity-50 cursor-not-allowed"
                )}>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="p-0 h-auto hover:bg-transparent mr-2"
                        onClick={() => !blocked && toggleTask(task.id)}
                        disabled={blocked}
                    >
                        {blocked ? (
                            <Lock className="w-4 h-4 text-muted-foreground" />
                        ) : isCompleted ? (
                            <CheckCircle2 className="w-4 h-4 text-green-600" />
                        ) : (
                            <Circle className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
                        )}
                    </Button>

                    <span className={cn(
                        "text-sm flex-1 font-medium",
                        isCompleted && "text-muted-foreground line-through decoration-transparent transition-colors", // Soft strike
                        blocked && "text-muted-foreground"
                    )}>
                        {task.title}
                    </span>

                    {task.artifactLink && (
                        <span title={`Related: ${task.artifactLink}`} className="ml-2 cursor-help">
                            <FileText className="w-3 h-3 text-blue-400" />
                        </span>
                    )}
                </div>

                {task.subtasks && task.subtasks.length > 0 && (
                    <div className="border-l border-border/50 ml-2 pl-2">
                        {task.subtasks.map(sub => renderTask(sub, depth + 1))}
                    </div>
                )}
            </div>
        );
    };

    if (mode === 'inline') {
        return (
            <div className={cn("flex flex-col", className)}>
                <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-semibold text-sm">Checklist v3.1.1a</h3>
                    <span className="text-xs text-muted-foreground">{Math.round(calculateProgress())}%</span>
                </div>
                <div className="h-1 w-full bg-secondary mb-4">
                    <Progress value={calculateProgress()} className="h-1 rounded-none" />
                </div>
                <div className="space-y-1">
                    {tasks.map(t => renderTask(t))}
                </div>
            </div>
        );
    }

    return (
        <div className={cn("fixed bottom-20 md:bottom-4 right-4 z-[50] flex flex-col items-end pointer-events-none", className)}>
            <Card className={cn(
                "w-[92vw] sm:w-[360px] shadow-2xl border-primary/20 flex flex-col bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 transition-all pointer-events-auto",
                isOpen ? "max-h-[calc(100vh-120px)]" : "max-h-[60px]"
            )}>
                <div
                    className="p-4 border-b bg-muted/20 flex items-center justify-between cursor-pointer hover:bg-muted/40 transition-colors"
                    onClick={() => setIsOpen(!isOpen)}
                >
                    <div className="flex items-center space-x-2">
                        <h3 className="font-semibold text-sm">Redesign Checklist v3.1.1a</h3>
                        <span className="text-xs text-muted-foreground">({Math.round(calculateProgress())}%)</span>
                    </div>
                    {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </div>

                {isOpen && (
                    <>
                        <div className="h-1 w-full bg-secondary">
                            <Progress value={calculateProgress()} className="h-1 rounded-none" />
                        </div>
                        <div className="p-4 overflow-y-auto flex-1">
                            <div className="space-y-1">
                                {tasks.map(t => renderTask(t))}
                            </div>
                        </div>
                        <div className="p-2 border-t text-center text-xs text-muted-foreground bg-muted/10">
                            Data saved locally. v3.1.1a
                        </div>
                    </>
                )}
            </Card>
        </div>
    );
}
