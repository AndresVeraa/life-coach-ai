import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { darkColors, lightColors, shadows, rs, radius, spacing, typography, pixelScale } from './tokens';
import type { ColorPalette } from './tokens';
import { FONT_SCALES, isFontScaleLevel, scaleTypography } from './fontScale';
import type { FontScaleLevel, Typography } from './fontScale';

/** 'system' sigue el tema del teléfono en vivo; 'light'/'dark' lo fijan. */
export type ThemeMode = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = '@app_theme';
const FONT_SCALE_STORAGE_KEY = '@app_font_scale';

const BASE_TYPOGRAPHY = scaleTypography(typography, 1);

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
  /** Escala tipográfica ya multiplicada por fontScale */
  typography: Typography;
  pixelScale: number;
  /** Tamaño de letra elegido por el usuario: Normal / Grande / Muy grande */
  fontScaleLevel: FontScaleLevel;
  setFontScaleLevel: (level: FontScaleLevel) => void;
  /** Multiplicador numérico de fontScaleLevel (1, 1.15 o 1.3) */
  fontScale: number;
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
  typography: BASE_TYPOGRAPHY,
  pixelScale,
  fontScaleLevel: 'normal',
  setFontScaleLevel: () => {},
  fontScale: 1,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [fontScaleLevel, setFontScaleLevelState] = useState<FontScaleLevel>('normal');

  useEffect(() => {
    AsyncStorage.multiGet([THEME_STORAGE_KEY, FONT_SCALE_STORAGE_KEY]).then((pairs) => {
      const saved = pairs[0]?.[1];
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setModeState(saved);
      }
      const savedScale = pairs[1]?.[1];
      if (isFontScaleLevel(savedScale)) setFontScaleLevelState(savedScale);
    });
  }, []);

  const fontScale = FONT_SCALES[fontScaleLevel];
  const scaledTypography = useMemo(
    () => (fontScale === 1 ? BASE_TYPOGRAPHY : scaleTypography(typography, fontScale)),
    [fontScale]
  );

  const isDark = mode === 'system' ? systemScheme !== 'light' : mode === 'dark';

  const value = useMemo<ThemeContextType>(() => {
    const setMode = (next: ThemeMode) => {
      setModeState(next);
      void AsyncStorage.setItem(THEME_STORAGE_KEY, next);
    };
    const setFontScaleLevel = (next: FontScaleLevel) => {
      setFontScaleLevelState(next);
      void AsyncStorage.setItem(FONT_SCALE_STORAGE_KEY, next);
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
      typography: scaledTypography,
      pixelScale,
      fontScaleLevel,
      setFontScaleLevel,
      fontScale,
    };
  }, [isDark, mode, fontScaleLevel, fontScale, scaledTypography]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
