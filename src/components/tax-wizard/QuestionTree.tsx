import React from 'react';
import { cn } from '@/lib/utils';
import { CheckCircle2, Circle, Lock, ArrowRightCircle } from 'lucide-react';
import { WizardNodeDisplay, StepId } from '@/lib/wizard/types';

interface QuestionTreeProps {
    nodes: WizardNodeDisplay[];
    onNodeClick: (id: StepId) => void;
}

export const QuestionTree: React.FC<QuestionTreeProps> = ({ nodes, onNodeClick }) => {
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
                            {node.title}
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
