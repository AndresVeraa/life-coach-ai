/**
 * Tamaño de letra elegido por el usuario (Yo → Accesibilidad, fase 6).
 *
 * Se aplica sobre la escala tipográfica de tokens.ts y se suma a la escala de
 * fuente del sistema, que React Native ya aplica por su cuenta a cada <Text>.
 * Por eso AppText limita maxFontSizeMultiplier: el tamaño final queda acotado.
 */
import { typography } from './tokens';

export type FontScaleLevel = 'normal' | 'grande' | 'muy_grande';

export const FONT_SCALES: Record<FontScaleLevel, number> = {
  normal: 1.0,
  grande: 1.15,
  muy_grande: 1.3,
};

export const FONT_SCALE_LABELS: Record<FontScaleLevel, string> = {
  normal: 'Normal',
  grande: 'Grande',
  muy_grande: 'Muy grande',
};

export const isFontScaleLevel = (value: unknown): value is FontScaleLevel =>
  value === 'normal' || value === 'grande' || value === 'muy_grande';

export type Typography = {
  [K in keyof typeof typography]: Omit<(typeof typography)[K], 'fontSize' | 'lineHeight'> & {
    fontSize: number;
    lineHeight: number;
  };
};

/** Escala fontSize y lineHeight (redondeados a px enteros); deja intactos peso y tracking. */
export function scaleTypography(base: typeof typography, factor: number): Typography {
  const f = Number.isFinite(factor) && factor > 0 ? factor : 1;
  const out = {} as Record<string, unknown>;
  (Object.keys(base) as (keyof typeof typography)[]).forEach((k) => {
    const v = base[k];
    out[k] = { ...v, fontSize: Math.round(v.fontSize * f), lineHeight: Math.round(v.lineHeight * f) };
  });
  return out as Typography;
}
