import React from 'react';
import { Pressable, TextInput, type TextInputProps } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from '@/shared/ui';

/** Etiqueta de campo de las hojas de Hoy */
export function FieldLabel({ children, nativeID, first }: { children: React.ReactNode; nativeID?: string; first?: boolean }) {
  const { spacing } = useTheme();
  return (
    <AppText
      variant="label"
      tone="secondary"
      nativeID={nativeID}
      style={{ marginTop: first ? spacing.sm : spacing.lg, marginBottom: spacing.xs }}
    >
      {children}
    </AppText>
  );
}

/** Campo de texto de 48 px con borde de error */
export function TextField({ error, style, ...props }: TextInputProps & { error?: string | null }) {
  const { colors, spacing, radius, typography } = useTheme();
  return (
    <>
      <TextInput
        placeholderTextColor={colors.text.tertiary}
        {...props}
        style={[
          typography.body,
          {
            minHeight: 48,
            paddingHorizontal: spacing.md,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: error ? colors.danger.DEFAULT : colors.border.strong,
            backgroundColor: colors.bg.surface2,
            color: colors.text.primary,
          },
          style,
        ]}
      />
      {error ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite" style={{ marginTop: 4 }}>
          {error}
        </AppText>
      ) : null}
    </>
  );
}

/** Opción tipo chip de 48 px (radio) */
export function ChoiceChip({
  label,
  selected,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={{
        minHeight: 48,
        minWidth: 64,
        maxWidth: 220,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: selected ? colors.brand.primary : colors.bg.surface2,
        borderWidth: 1,
        borderColor: selected ? colors.brand.primary : colors.border.default,
      }}
    >
      <AppText variant="bodyMedium" numberOfLines={1} color={selected ? colors.on.brand : colors.text.primary}>
        {label}
      </AppText>
    </Pressable>
  );
}
