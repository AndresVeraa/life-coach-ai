import React, { ReactNode } from 'react';
import { Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';

export interface CardProps {
  children: ReactNode;
  /** Si se pasa, la tarjeta entera es un botón */
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Tono de fondo: superficie normal, marca suave o éxito suave */
  tone?: 'default' | 'brand' | 'success' | 'warning';
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const Card = ({
  children,
  onPress,
  onLongPress,
  accessibilityLabel,
  accessibilityHint,
  tone = 'default',
  padded = true,
  style,
}: CardProps) => {
  const { colors, radius, spacing } = useTheme();
  const bg = {
    default: colors.bg.surface1,
    brand: colors.brand.primarySoft,
    success: colors.success.soft,
    warning: colors.warning.soft,
  }[tone];

  const base: ViewStyle = {
    backgroundColor: bg,
    borderRadius: radius.xl,
    borderWidth: tone === 'default' ? 1 : 0,
    borderColor: colors.border.subtle,
    padding: padded ? spacing.lg : 0,
  };

  if (!onPress && !onLongPress) return <View style={[base, style]}>{children}</View>;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [base, { opacity: pressed ? 0.9 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
};
