import React from 'react';
import { WizardNodeDisplay, StepId } from '@/lib/wizard/types';

interface WizardGroup {
    id: string;
    title: string;
    steps: string[];
}

interface QuestionTreeProps {
    nodes: WizardNodeDisplay[];
    onNodeClick: (id: StepId) => void;
    groups?: WizardGroup[];
}

const GROUP_LABELS: Record<string, string> = {
    residence: 'Проживання',
    income: 'Доходи',
    deductions: 'Вирахування',
    summary: 'Підсумок',
};

export const QuestionTree: React.FC<QuestionTreeProps> = ({ nodes, onNodeClick, groups }) => {
    // Build a map: stepId → group title
    const stepGroupMap = React.useMemo<Record<string, string>>(() => {
        if (!groups) return {};
        const map: Record<string, string> = {};
        for (const g of groups) {
            for (const s of g.steps) {
                map[s] = GROUP_LABELS[g.id] || g.title;
            }
        }
        return map;
    }, [groups]);

    let lastGroup = '';

    return (
        <div>
            {nodes.map((node, idx) => {
                const isClickable =
                    node.status === 'completed' ||
                    node.status === 'current' ||
                    node.status === 'conflict' ||
                    node.status === 'skipped';

                // Determine group header
                const nodeGroup = groups ? (stepGroupMap[node.id] || '') : '';
                const showGroupHeader = groups && nodeGroup && nodeGroup !== lastGroup;
                if (showGroupHeader) lastGroup = nodeGroup;

                // Bullet content
                const bulletContent =
                    node.status === 'completed' ? '✓' :
                    node.status === 'conflict'  ? '!' :
                    node.status === 'skipped'   ? '✓' :
                    node.status === 'locked'    ? '·' :
                    String(idx + 1);

                const bulletClass = `ds-wiz-bullet ds-wiz-bullet--${node.status}`;

                const nodeClass = [
                    'ds-wiz-node',
                    `ds-wiz-node--${node.status}`,
                    isClickable ? 'ds-wiz-node--clickable' : '',
                ].filter(Boolean).join(' ');

                return (
                    <React.Fragment key={node.id}>
                        {showGroupHeader && (
                            <div className="ds-wiz-group">{nodeGroup}</div>
                        )}
                        <div
                            className={nodeClass}
                            onClick={() => isClickable && onNodeClick(node.id)}
                            title={node.title}
                        >
                            <div className={bulletClass}>{bulletContent}</div>
                            <span className="ds-wiz-node-title">{node.title}</span>
                            {node.status === 'current' && (
                                <div className="ds-wiz-node-dot" />
                            )}
                        </div>
                    </React.Fragment>
                );
            })}
        </div>
    );
};
