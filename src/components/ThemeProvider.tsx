import { useEffect } from "react";
import { useTheme } from "../hooks/useTheme";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  
  useEffect(() => {
    // Theme is already set by useTheme hook
  }, [theme]);

  return <>{children}</>;
}

