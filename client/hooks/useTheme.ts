import { useThemeContext } from "@/contexts/ThemeContext";

export function useTheme() {
  const { theme, isDark, mode, toggleTheme, setMode } = useThemeContext();

  return {
    theme,
    isDark,
    mode,
    toggleTheme,
    setMode,
  };
}
