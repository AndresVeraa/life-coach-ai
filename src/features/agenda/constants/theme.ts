/**
 * Tema del módulo Universidad, derivado de la paleta activa (claro/oscuro).
 * Antes era una paleta oscura fija ("Dark Luxury Wellness"); ahora cada
 * color sale de los tokens globales para respetar el modo y el contraste AA.
 */
import type { ColorPalette } from '@/theme/tokens';

const makeColors = (c: ColorPalette) => ({
  // Fondos
  background: c.bg.base,
  surface: c.bg.surface1,
  surfaceElevated: c.bg.surface2,
  surfaceCard: c.bg.surface2,

  // Acentos (rellenos)
  primary: c.brand.primary,
  primaryLight: c.brand.primary,
  primaryDark: c.brand.primary,
  secondary: c.info.DEFAULT,
  secondaryLight: c.info.DEFAULT,
  secondaryDark: c.info.DEFAULT,

  // Texto
  textPrimary: c.text.primary,
  textSecondary: c.text.secondary,
  textMuted: c.text.tertiary,
  onPrimary: c.on.brand,

  // Superficies translúcidas
  glassBg: c.brand.primarySoft,
  glassBorder: c.border.default,
  glassHighlight: c.border.subtle,

  // Estados: *Text para texto (AA), el resto para rellenos y bordes
  success: c.success.DEFAULT,
  successText: c.success.text,
  successBg: c.success.soft,
  warning: c.warning.DEFAULT,
  warningText: c.warning.text,
  warningBg: c.warning.soft,
  error: c.danger.DEFAULT,
  errorText: c.danger.text,
  errorBg: c.danger.soft,
  secondaryText: c.info.text,

  // Grid
  gridLine: c.border.subtle,
  gridAlt: c.bg.surface1,
});

const makeShadows = (c: ColorPalette) => ({
  sm: {
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: c.brand.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  glow: {
    shadowColor: c.brand.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
});

export const UNIVERSIDAD_SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };

export const UNIVERSIDAD_RADIUS = { sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, pill: 100 };

export const UNIVERSIDAD_TYPOGRAPHY = {
  hero: 32,
  h1: 24,
  h2: 20,
  h3: 18,
  body: 15,
  bodySmall: 13,
  caption: 12, // mínimo legible (spec): antes 11; se elimina micro: 9
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  black: '800' as const,
};

export const makeUniversidadTheme = (c: ColorPalette) => ({
  colors: makeColors(c),
  spacing: UNIVERSIDAD_SPACING,
  borderRadius: UNIVERSIDAD_RADIUS,
  typography: UNIVERSIDAD_TYPOGRAPHY,
  shadows: makeShadows(c),
});

export type UniversidadTheme = ReturnType<typeof makeUniversidadTheme>;

// Colores para materias
export const SUBJECT_COLORS = [
  '#7C6FCD', // Violeta
  '#4ECDC4', // Teal
  '#F472B6', // Rosa
  '#60A5FA', // Azul
  '#34D399', // Verde
  '#FBBF24', // Amarillo
  '#F87171', // Rojo
  '#A78BFA', // Lavanda
  '#2DD4BF', // Cyan
  '#FB923C', // Naranja
];

// Tipos de materia: el texto cambia de tono según el modo para llegar a AA
type SubjectTypeTheme = Record<string, { bg: string; text: string; icon: string }>;

const SUBJECT_TYPE_THEME_DARK: SubjectTypeTheme = {
  tecnica: { bg: '#3B82F620', text: '#60A5FA', icon: '⚙️' },
  matematica: { bg: '#8B5CF620', text: '#A78BFA', icon: '📐' },
  teorica: { bg: '#10B98120', text: '#34D399', icon: '📚' },
  humanistica: { bg: '#F59E0B20', text: '#FBBF24', icon: '🎭' },
  laboratorio: { bg: '#EC489920', text: '#F472B6', icon: '🧪' },
};

const SUBJECT_TYPE_THEME_LIGHT: SubjectTypeTheme = {
  tecnica: { bg: '#3B82F61A', text: '#1D4ED8', icon: '⚙️' },
  matematica: { bg: '#8B5CF61A', text: '#6D28D9', icon: '📐' },
  teorica: { bg: '#10B9811A', text: '#047857', icon: '📚' },
  humanistica: { bg: '#F59E0B1A', text: '#92400E', icon: '🎭' },
  laboratorio: { bg: '#EC48991A', text: '#BE185D', icon: '🧪' },
};

export const getSubjectTypeTheme = (isDark: boolean): SubjectTypeTheme =>
  isDark ? SUBJECT_TYPE_THEME_DARK : SUBJECT_TYPE_THEME_LIGHT;
