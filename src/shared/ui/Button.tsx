import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';
import type { IconName } from './icons';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** md = 48 px (mínimo táctil), lg = 56 px */
  size?: ButtonSize;
  icon?: IconName;
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  /** Etiqueta para lector de pantalla si difiere del texto visible */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export const Button = ({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  fullWidth,
  disabled,
  loading,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) => {
  const { colors, radius } = useTheme();
  const inactive = disabled || loading;

  const palette: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
    primary: { bg: colors.brand.primary, fg: colors.on.brand, border: colors.brand.primary },
    secondary: { bg: colors.bg.surface2, fg: colors.text.primary, border: colors.border.default },
    ghost: { bg: 'transparent', fg: colors.brand.primary, border: 'transparent' },
    danger: { bg: colors.danger.soft, fg: colors.danger.text, border: 'transparent' },
  };
  const p = palette[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => [
        {
          minHeight: size === 'lg' ? 56 : 48,
          paddingHorizontal: 20,
          paddingVertical: 10,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: p.border,
          backgroundColor: p.bg,
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: fullWidth ? 'stretch' : 'auto',
          opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {loading ? (
          <ActivityIndicator color={p.fg} />
        ) : icon ? (
          <Ionicons name={icon} size={20} color={p.fg} />
        ) : null}
        <AppText variant="bodyStrong" color={p.fg} numberOfLines={2} align="center" style={{ flexShrink: 1 }}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
};
