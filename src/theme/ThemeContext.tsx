import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { darkColors, lightColors, shadows, rs, radius, spacing, typography, pixelScale } from './tokens';
import type { ColorPalette } from './tokens';

/** 'system' sigue el tema del teléfono en vivo; 'light'/'dark' lo fijan. */
export type ThemeMode = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = '@app_theme';

type ThemeContextType = {
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  colors: ColorPalette;
  /** @deprecated Usa setMode. Alterna entre claro y oscuro fijos. */
  toggleTheme: () => void;
  shadows: typeof shadows;
  rs: typeof rs;
  radius: typeof radius;
  spacing: typeof spacing;
  typography: typeof typography;
  pixelScale: number;
};

const ThemeContext = createContext<ThemeContextType>({
  isDark: true,
  mode: 'system',
  setMode: () => {},
  colors: darkColors,
  toggleTheme: () => {},
  shadows,
  rs,
  radius,
  spacing,
  typography,
  pixelScale,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setModeState(saved);
      }
    });
  }, []);

  const isDark = mode === 'system' ? systemScheme !== 'light' : mode === 'dark';

  const value = useMemo<ThemeContextType>(() => {
    const setMode = (next: ThemeMode) => {
      setModeState(next);
      void AsyncStorage.setItem(THEME_STORAGE_KEY, next);
    };
    return {
      isDark,
      mode,
      setMode,
      colors: isDark ? darkColors : lightColors,
      toggleTheme: () => setMode(isDark ? 'light' : 'dark'),
      shadows,
      rs,
      radius,
      spacing,
      typography,
      pixelScale,
    };
  }, [isDark, mode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
