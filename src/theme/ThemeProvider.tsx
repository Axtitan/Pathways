import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import {
  categories,
  themes,
  type CategoryColor,
  type Mode,
  type ModePreference,
  type Palette,
  type ThemeName,
} from './tokens';

export type Theme = {
  name: ThemeName;
  mode: Mode;
  colors: Palette;
  cat: Record<CategoryColor, string>;
};

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({
  name,
  mode,
  children,
}: {
  name: ThemeName;
  mode: ModePreference;
  children: ReactNode;
}) {
  const system = useColorScheme();
  const resolved: Mode = mode === 'auto' ? (system === 'light' ? 'light' : 'dark') : mode;
  const value = useMemo<Theme>(
    () => ({ name, mode: resolved, colors: themes[name][resolved], cat: categories[resolved] }),
    [name, resolved],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const t = useContext(ThemeContext);
  if (!t) throw new Error('useTheme must be used inside ThemeProvider');
  return t;
}
