export type StatusFilterValue = "all" | "Draft" | "InProgress" | "Completed" | "Submitted";

interface StatusFilterProps {
  value: StatusFilterValue;
  onChange: (value: StatusFilterValue) => void;
}

const filters: Array<{ value: StatusFilterValue; label: string }> = [
  { value: "all", label: "Всі" },
  { value: "Draft", label: "Чернетка" },
  { value: "InProgress", label: "В процесі" },
  { value: "Completed", label: "Завершено" },
  { value: "Submitted", label: "Відправлено" },
];

export function StatusFilter({ value, onChange }: StatusFilterProps) {
  return (
    <div className="status-filter">
      {filters.map((filter) => (
        <button
          key={filter.value}
          className={`status-filter-btn ${value === filter.value ? "active" : ""}`}
          onClick={() => onChange(filter.value)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}

