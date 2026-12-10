import React from 'react';
import { Text, TextProps } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import type { Typography } from '@/theme/fontScale';

export type TextVariant = keyof Typography;
export type TextTone =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger'
  | 'onBrand';

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  /** Color explícito; tiene prioridad sobre tone */
  color?: string;
  align?: 'auto' | 'left' | 'center' | 'right';
}

/**
 * Texto base del rediseño. Toma la variante de la escala tipográfica del tema,
 * que ya viene multiplicada por el tamaño de letra del usuario (fontScale).
 * La escala del sistema se suma encima, acotada por maxFontSizeMultiplier.
 */
export const AppText = ({
  variant = 'body',
  tone = 'primary',
  color,
  align,
  style,
  maxFontSizeMultiplier = 1.4,
  ...rest
}: AppTextProps) => {
  const { colors, typography } = useTheme();
  const toneColor: Record<TextTone, string> = {
    primary: colors.text.primary,
    secondary: colors.text.secondary,
    tertiary: colors.text.tertiary,
    brand: colors.brand.primary,
    success: colors.success.text,
    warning: colors.warning.text,
    danger: colors.danger.text,
    onBrand: colors.on.brand,
  };
  return (
    <Text
      {...rest}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[typography[variant], { color: color ?? toneColor[tone] }, align ? { textAlign: align } : null, style]}
    />
  );
};
