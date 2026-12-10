import React from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, UI_ICONS } from '@/shared/ui';
import { ACTIONS } from '@/shared/copy/vocabulary';

interface Props {
  /** "Jueves, 10 dic" */
  dateLabel: string;
  /** "2 de 4 listos hoy" */
  progressLabel: string;
  /** Si hay algo que enfocar, muestra la píldora Enfocarme */
  onFocus?: () => void;
  focusLabel?: string;
  onProfile: () => void;
}

/** Cabecera compacta de Hoy: una línea con fecha y progreso, Enfocarme y perfil. */
export function TodayHeader({ dateLabel, progressLabel, onFocus, focusLabel, onProfile }: Props) {
  const { colors, spacing, radius } = useTheme();
  const insets = useSafeAreaInsets();
  // En pantallas angostas la píldora queda solo con el icono para no cortar la fecha
  const compact = useWindowDimensions().width < 400;
  return (
    <View
      style={{
        paddingTop: insets.top + spacing.md,
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.sm,
        backgroundColor: colors.bg.base,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
      }}
    >
      <View style={{ flex: 1 }}>
        <AppText variant="h2" accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {dateLabel}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={1}>
          {progressLabel}
        </AppText>
      </View>
      {onFocus ? (
        <Pressable
          onPress={onFocus}
          accessibilityRole="button"
          accessibilityLabel={focusLabel ?? ACTIONS.focus}
          style={({ pressed }) => ({
            minHeight: 48,
            minWidth: 48,
            justifyContent: 'center',
            paddingHorizontal: compact ? 0 : spacing.md,
            borderRadius: radius.pill,
            backgroundColor: colors.brand.primary,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Ionicons name={UI_ICONS.play} size={compact ? 20 : 16} color={colors.on.brand} />
          {compact ? null : (
            <AppText variant="bodyStrong" color={colors.on.brand} numberOfLines={1}>
              {ACTIONS.focus}
            </AppText>
          )}
        </Pressable>
      ) : null}
      <Pressable
        onPress={onProfile}
        accessibilityRole="button"
        accessibilityLabel="Ir a Yo: perfil y ajustes"
        style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
      >
        <Ionicons name={UI_ICONS.profile} size={32} color={colors.text.secondary} />
      </Pressable>
    </View>
  );
}
