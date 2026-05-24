export type Theme = "light" | "dark";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
