/**
 * Design Tokens — Sistema de diseño profesional y cohesivo
 * ============================================================
 * Paleta: Slate neutrals + Indigo accent + Teal health + Amber caution
 * Inspiración: Linear, Notion, Figma (interfaces limpias y profesionales)
 */

import { Dimensions, PixelRatio } from 'react-native';

// ── Breakpoints responsive ─────────────────────────────────
export const breakpoints = {
  mobile: 0,      // < 480 (default)
  tablet: 480,    // ≥ 480
  desktop: 768,   // ≥ 768
  wide: 1024,     // ≥ 1024
} as const;

// ── Base font size para scaling ────────────────────────────
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BASE_WIDTH = 375; // Baseline: iPhone 14 Pro
export const pixelScale = Math.min(Math.max(SCREEN_WIDTH / BASE_WIDTH, 0.85), 1.25);

// Utilidad para escalar valores responsive
export const rs = (size: number): number => {
  return Math.round(PixelRatio.roundToNearestPixel(size * pixelScale));
};
export const rsPx = (size: number): string => `${rs(size)}px`;

// ── Colores Dark (default) ─────────────────────────────────
export const darkColors = {
  // Backgrounds
  bg: {
    base: '#0B0C0F',       // Fondo principal profundo
    surface1: '#15171E',   // Tarjetas y contenedores
    surface2: '#1C1E26',   // Elementos elevados
    surface3: '#232530',   // Hover / selección
    overlay: 'rgba(0,0,0,0.72)',
  },
  // Brand / Accent
  brand: {
    primary: '#818CF8',           // Indigo 400 — vibrante pero profesional
    primarySoft: 'rgba(82, 84, 225, 0.18)', // Indigo soft
    primaryHover: '#A5B4FC',      // Indigo 300
    accent: '#38BDF8',             // Sky 400 — toques frescos
    accentSoft: 'rgba(56, 189, 248, 0.15)',
  },
  // Functional
  // Regla: DEFAULT solo para rellenos, puntos e iconos (3:1). El texto usa siempre `.text`.
  success: {
    DEFAULT: '#34D399',           // Emerald 400
    soft: 'rgba(52, 211, 153, 0.15)',
    bg: '#064E3B',
    text: '#34D399',
  },
  warning: {
    DEFAULT: '#FBBF24',           // Amber 400
    soft: 'rgba(251, 191, 36, 0.15)',
    bg: '#451A03',
    text: '#FBBF24',
  },
  danger: {
    DEFAULT: '#F4726B',           // Red 400 (tomato)
    soft: 'rgba(244, 114, 107, 0.15)',
    bg: '#450A0A',
    text: '#F4726B',
  },
  info: {
    DEFAULT: '#38BDF8',           // Sky 400
    soft: 'rgba(56, 189, 248, 0.15)',
    bg: '#082F49',
    text: '#38BDF8',
  },
  // Texto sobre rellenos de color
  on: {
    brand: '#0F172A',             // sobre #818CF8: 5,98:1
    success: '#0F172A',           // sobre #34D399: 9,29:1
  },
  header: {
    brandBg: '#312E81',           // cabecera de marca en oscuro (onBrandBg encima)
    onBrandBg: '#F1F5F9',
    successBg: '#34D399',         // cabecera de Hábitos (on.success encima: 9,29:1)
  },
  // Text
  text: {
    primary: '#F1F5F9',           // Slate 100
    secondary: '#94A3B8',         // Slate 400
    tertiary: '#8695AB',          // ≥4,5:1 sobre base y surface1-3 (spec 1.1; antes #64748B)
    inverse: '#0F172A',           // Slate 900 (sobre fondos claros)
    link: '#818CF8',              // Indigo 400
  },
  // Borders
  border: {
    subtle: 'rgba(255,255,255,0.06)',
    default: 'rgba(255,255,255,0.10)',
    strong: 'rgba(255,255,255,0.18)',
    focus: '#818CF8',
  },
  // Additional tokens used elsewhere
  surfaceElevated: '#1C1E26', // same as bg.surface2
  surface: '#15171E',         // same as bg.surface1
  textPrimary: '#F1F5F9',     // same as text.primary
  health: '#38BDF8',          // brand.accent
  healthSoft: 'rgba(56, 189, 248, 0.15)', // brand.accentSoft
  warningSoft: 'rgba(251, 191, 36, 0.15)', // warning.soft
  white: '#FFFFFF',
  blue: '#818CF8',            // brand.primary
  shadow: '#000000',
} as const;

// Tipo de paleta sin literales: permite que darkColors y lightColors compartan tipo
type WidenColors<T> = T extends string ? string : { [K in keyof T]: WidenColors<T[K]> };
export type ColorPalette = WidenColors<typeof darkColors>;

// ── Colores Light ──────────────────────────────────────────
export const lightColors = {
  bg: {
    base: '#F8FAFC',       // Slate 50
    surface1: '#FFFFFF',   // Blanco puro
    surface2: '#F1F5F9',   // Slate 100
    surface3: '#E2E8F0',   // Slate 200 — hover
    overlay: 'rgba(15,23,42,0.60)',
  },
  brand: {
    primary: '#4F46E5',           // Indigo 600
    primarySoft: 'rgba(79, 70, 229, 0.12)',
    primaryHover: '#6366F1',      // Indigo 500
    accent: '#0EA5E9',             // Sky 500
    accentSoft: 'rgba(14, 165, 233, 0.12)',
  },
  success: {
    DEFAULT: '#10B981',           // Emerald 500 (rellenos)
    soft: 'rgba(16, 185, 129, 0.12)',
    bg: '#ECFDF5',
    text: '#046C4E',              // ≥4,5:1 hasta surface3 (spec 1.1)
  },
  warning: {
    DEFAULT: '#F59E0B',           // Amber 500 (rellenos)
    soft: 'rgba(245, 158, 11, 0.12)',
    bg: '#FFFBEB',
    text: '#92400E',              // ≥4,5:1 hasta surface3 (spec 1.1)
  },
  danger: {
    DEFAULT: '#EF4444',           // Red 500 (rellenos)
    soft: 'rgba(239, 68, 68, 0.12)',
    bg: '#FEF2F2',
    text: '#B91C1C',              // ≥4,5:1 hasta surface3 (spec 1.1)
  },
  info: {
    DEFAULT: '#0EA5E9',           // Sky 500 (rellenos)
    soft: 'rgba(14, 165, 233, 0.12)',
    bg: '#F0F9FF',
    text: '#0369A1',              // 5,93:1
  },
  on: {
    brand: '#FFFFFF',             // sobre #4F46E5: 6,29:1
    success: '#FFFFFF',           // sobre header.successBg #046C4E
  },
  header: {
    brandBg: '#4F46E5',
    onBrandBg: '#FFFFFF',
    successBg: '#046C4E',         // cabecera de Hábitos (on.success encima)
  },
  text: {
    primary: '#0F172A',           // Slate 900
    secondary: '#475569',         // Slate 600
    tertiary: '#56657A',          // ≥4,5:1 sobre base y surface1-3 (spec 1.1; antes #94A3B8)
    inverse: '#F8FAFC',           // Slate 50
    link: '#4F46E5',              // Indigo 600
  },
  border: {
    subtle: 'rgba(15,23,42,0.05)',
    default: 'rgba(15,23,42,0.10)',
    strong: 'rgba(15,23,42,0.18)',
    focus: '#4F46E5',
  },
  // Additional tokens used elsewhere
  surfaceElevated: '#F1F5F9', // same as bg.surface2
  surface: '#FFFFFF',         // same as bg.surface1
  textPrimary: '#0F172A',     // same as text.primary
  health: '#0EA5E9',          // brand.accent
  healthSoft: 'rgba(14, 165, 233, 0.12)', // brand.accentSoft
  warningSoft: 'rgba(245, 158, 11, 0.12)', // warning.soft
  white: '#FFFFFF',
  blue: '#4F46E5',            // brand.primary
  shadow: '#000000',
} as const;

// ── Tokens de diseño ───────────────────────────────────────
export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

// Escala tipográfica (spec UX 3.3). Mínimo 12 px; solo `overline` baja a 11 (mayúsculas, 700).
// No escalar tipografía con rs(): el usuario ya escala con la fuente del sistema.
export const typography = {
  display: { fontSize: 28, fontWeight: '700' as const, lineHeight: 34, letterSpacing: -0.5 },
  h1: { fontSize: 28, fontWeight: '700' as const, lineHeight: 34, letterSpacing: -0.5 }, // = display
  h2: { fontSize: 22, fontWeight: '600' as const, lineHeight: 28, letterSpacing: -0.3 },
  h3: { fontSize: 18, fontWeight: '600' as const, lineHeight: 24, letterSpacing: -0.2 },
  h4: { fontSize: 16, fontWeight: '600' as const, lineHeight: 22, letterSpacing: -0.1 },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22, letterSpacing: 0 },
  bodyStrong: { fontSize: 15, fontWeight: '600' as const, lineHeight: 22, letterSpacing: 0 },
  bodyMedium: { fontSize: 15, fontWeight: '500' as const, lineHeight: 22, letterSpacing: 0 },
  caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18, letterSpacing: 0.1 },
  captionMedium: { fontSize: 13, fontWeight: '500' as const, lineHeight: 18, letterSpacing: 0.1 },
  label: { fontSize: 12, fontWeight: '600' as const, lineHeight: 16, letterSpacing: 0.2 },
  overline: { fontSize: 11, fontWeight: '700' as const, lineHeight: 14, letterSpacing: 0.6, textTransform: 'uppercase' as const },
} as const;

// ── Sombras ────────────────────────────────────────────────
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.20,
    shadowRadius: 4,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
} as const;

/**
 * @deprecated Siempre es la paleta oscura: rompe el modo claro. Usa `useTheme().colors`.
 * Se elimina al terminar la fase C del rediseño.
 */
export const colors = darkColors;
