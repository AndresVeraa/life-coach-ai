import React from 'react';
import { Pressable, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppHeader, AppText, UI_ICONS } from '@/shared/ui';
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

/** Cabecera de Hoy: la cabecera común con fecha, progreso y la píldora Enfocarme. */
export function TodayHeader({ dateLabel, progressLabel, onFocus, focusLabel, onProfile }: Props) {
  const { colors, spacing, radius } = useTheme();
  // En pantallas angostas la píldora queda solo con el icono para no cortar la fecha
  const compact = useWindowDimensions().width < 400;
  return (
    <AppHeader
      title={dateLabel}
      subtitle={progressLabel}
      onProfile={onProfile}
      right={
        onFocus ? (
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
        ) : null
      }
    />
  );
}
