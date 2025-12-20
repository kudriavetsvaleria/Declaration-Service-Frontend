import { useMemo } from "react";

export type DeclarationStatus = "Draft" | "InProgress" | "Completed" | "Submitted";

interface StatusBadgeProps {
  status: string;
  showLabel?: boolean;
}

export function StatusBadge({ status, showLabel = false }: StatusBadgeProps) {
  const statusConfig = useMemo(() => {
    const configs: Record<string, { label: string; className: string }> = {
      Draft: {
        label: "Чернетка",
        className: "status-badge status-draft",
      },
      InProgress: {
        label: "В процесі",
        className: "status-badge status-in-progress",
      },
      Completed: {
        label: "Завершено",
        className: "status-badge status-completed",
      },
      Submitted: {
        label: "Відправлено",
        className: "status-badge status-submitted",
      },
    };

    return configs[status] || { label: status, className: "status-badge status-unknown" };
  }, [status]);

  return (
    <span className={statusConfig.className} title={showLabel ? undefined : statusConfig.label}>
      {statusConfig.label}
    </span>
  );
}

