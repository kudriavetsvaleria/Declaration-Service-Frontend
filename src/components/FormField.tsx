import { ReactNode } from "react";

interface FormFieldProps {
  label: string;
  error?: string;
  children: ReactNode;
}

export function FormField({ label, error, children }: FormFieldProps) {
  return (
    <label style={{ display: "grid", gap: 6 }}>
      <span className="muted">
        <b>{label}</b>
        {error && <span style={{ color: "var(--error, #d32f2f)" }}> * {error}</span>}
      </span>
      {children}
    </label>
  );
}

