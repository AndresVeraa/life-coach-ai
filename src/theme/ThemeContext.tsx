import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { darkColors, lightColors, shadows, rs, radius, spacing, typography, pixelScale } from './tokens';
import type { ColorPalette } from './tokens';

type ThemeContextType = {
  isDark: boolean;
  colors: ColorPalette;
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
  const [isDark, setIsDark] = useState(systemScheme !== 'light');

  useEffect(() => {
    AsyncStorage.getItem('@app_theme').then((saved) => {
      if (saved !== null) {
        setIsDark(saved === 'dark');
      }
    });
  }, []);

  const toggleTheme = async () => {
    const next = !isDark;
    setIsDark(next);
    await AsyncStorage.setItem('@app_theme', next ? 'dark' : 'light');
  };

  return (
    <ThemeContext.Provider
      value={{
        isDark,
        colors: isDark ? darkColors : lightColors,
        toggleTheme,
        shadows,
        rs,
        radius,
        spacing,
        typography,
        pixelScale,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
