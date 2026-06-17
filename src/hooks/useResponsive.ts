/**
 * useResponsive
 * =============
 * Hook para manejar breakpoints y escalar elementos según el tamaño de pantalla.
 */

import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export const breakpoints = {
  mobile: 0,
  tablet: 480,
  desktop: 768,
  wide: 1024,
} as const;

type Breakpoint = keyof typeof breakpoints;

export const useResponsive = () => {
  const { width, height } = useWindowDimensions();

  const current = useMemo<Breakpoint>(() => {
    if (width >= breakpoints.wide) return 'wide';
    if (width >= breakpoints.desktop) return 'desktop';
    if (width >= breakpoints.tablet) return 'tablet';
    return 'mobile';
  }, [width]);

  // Helpers para condicionar estilos basados en breakpoint
  const is = {
    mobile: current === 'mobile',
    tablet: current === 'tablet',
    desktop: current === 'desktop',
    wide: current === 'wide',
  };

  // Or: at least this breakpoint
  const atLeast = {
    tablet: width >= breakpoints.tablet,
    desktop: width >= breakpoints.desktop,
    wide: width >= breakpoints.wide,
  };

  // Scale a value based on screen width
  const scale = (mobileVal: number, tabletVal?: number, desktopVal?: number) => {
    if (atLeast.desktop && desktopVal !== undefined) return desktopVal;
    if (atLeast.tablet && tabletVal !== undefined) return tabletVal;
    return mobileVal;
  };

  // Orientation
  const isPortrait = height >= width;
  const isLandscape = !isPortrait;

  return {
    width,
    height,
    current,
    is,
    atLeast,
    scale,
    isPortrait,
    isLandscape,
  };
};
