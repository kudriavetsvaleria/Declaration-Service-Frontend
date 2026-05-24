import { Sun, Moon } from "lucide-react";
import { useTheme } from "../hooks/useTheme";

interface ThemeToggleProps {
  size?: "sm" | "md";
}

export function ThemeToggle({ size = "md" }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const dim = size === "sm" ? 32 : 36;
  const iconSize = size === "sm" ? 15 : 17;

  return (
    <button
      onClick={toggleTheme}
      aria-label={isDark ? "Увімкнути світлу тему" : "Увімкнути темну тему"}
      title={isDark ? "Увімкнути світлу тему" : "Увімкнути темну тему"}
      style={{
        width: dim,
        height: dim,
        borderRadius: "50%",
        border: "1px solid var(--border)",
        background: "var(--secondary)",
        color: "var(--muted-foreground)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transition: "background 0.2s, color 0.2s, border-color 0.2s, transform 0.2s",
        flexShrink: 0,
      }}
      onMouseEnter={e => {
        const btn = e.currentTarget;
        btn.style.background = "var(--accent)";
        btn.style.color = "var(--foreground)";
        btn.style.transform = "scale(1.08)";
      }}
      onMouseLeave={e => {
        const btn = e.currentTarget;
        btn.style.background = "var(--secondary)";
        btn.style.color = "var(--muted-foreground)";
        btn.style.transform = "scale(1)";
      }}
    >
      <span
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "transform 0.4s cubic-bezier(.34,1.56,.64,1), opacity 0.25s",
          transform: isDark ? "rotate(0deg)" : "rotate(180deg)",
        }}
      >
        {isDark
          ? <Sun size={iconSize} strokeWidth={2} />
          : <Moon size={iconSize} strokeWidth={2} />
        }
      </span>
    </button>
  );
}
