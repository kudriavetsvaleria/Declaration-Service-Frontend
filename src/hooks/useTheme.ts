import { useState, useEffect } from "react";

export type Theme = "light" | "dark";

// Module-level singleton - single source of truth, no Context needed
let _theme: Theme = (localStorage.getItem("theme") as Theme) || "dark";
const _listeners = new Set<(t: Theme) => void>();

function _apply(theme: Theme) {
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
  localStorage.setItem("theme", theme);
  _listeners.forEach(l => l(theme));
}

// Apply on module load (before React renders, no flash)
_apply(_theme);

export function useTheme() {
  const [theme, setLocal] = useState<Theme>(_theme);

  useEffect(() => {
    // Sync if another instance changed the theme
    setLocal(_theme);
    _listeners.add(setLocal);
    return () => { _listeners.delete(setLocal); };
  }, []);

  const toggleTheme = () => {
    const next: Theme = _theme === "dark" ? "light" : "dark";
    _theme = next;
    _apply(next);
  };

  const setTheme = (t: Theme) => {
    _theme = t;
    _apply(t);
  };

  return { theme, toggleTheme, setTheme };
}
