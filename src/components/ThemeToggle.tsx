import { useTheme } from "../hooks/useTheme";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      className="theme-toggle"
      onClick={toggleTheme}
      title={theme === "dark" ? "Увімкнути світлу тему" : "Увімкнути темну тему"}
      aria-label="Перемкнути тему"
    >
      {theme === "dark" ? "☀️" : "🌙"}
    </button>
  );
}

