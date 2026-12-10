import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, UI_ICONS } from '@/shared/ui';
import { ACTIONS, CONCEPTS } from '@/shared/copy/vocabulary';
import type { DayItem } from '../dayAgenda';
import { itemA11yLabel, itemIcon, metaLine } from './itemVisuals';

interface Props {
  item: DayItem;
  onToggle: (item: DayItem) => void;
  onFocus: (item: DayItem) => void;
  onOpen: (item: DayItem) => void;
  /** Solo hoy se puede enfocar (es una acción del momento presente) */
  canFocus?: boolean;
}

/**
 * Tarjeta de la lista de Hoy: check de 48×48 a la izquierda (si se puede marcar),
 * título de hasta 2 líneas, hora y tipo, y "Enfocarme" (48 px) en lo pendiente.
 */
export function DayItemCard({ item, onToggle, onFocus, onOpen, canFocus = true }: Props) {
  const { colors, spacing, radius } = useTheme();
  const accent = item.color ?? colors.brand.primary;

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: item.done ? colors.bg.surface2 : colors.bg.surface1,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border.subtle,
        borderLeftWidth: 4,
        borderLeftColor: item.done ? colors.success.DEFAULT : accent,
        paddingVertical: spacing.sm,
        paddingRight: spacing.md,
        paddingLeft: spacing.xs,
        gap: spacing.xs,
      }}
    >
      {item.completable ? (
        <Pressable
          onPress={() => onToggle(item)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.done }}
          accessibilityLabel={`${item.done ? 'Desmarcar' : 'Marcar como hecho'}: ${item.title}`}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons
            name={item.done ? UI_ICONS.doneCircle : UI_ICONS.pending}
            size={28}
            color={item.done ? colors.success.DEFAULT : colors.text.tertiary}
          />
        </Pressable>
      ) : (
        <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={itemIcon(item)} size={24} color={colors.text.secondary} />
        </View>
      )}

      <View style={{ flex: 1, paddingTop: 4 }}>
        <Pressable onPress={() => onOpen(item)} accessibilityRole="button" accessibilityLabel={itemA11yLabel(item)}>
          {item.goalTitle ? (
            <AppText variant="captionMedium" tone="brand" numberOfLines={1}>
              {CONCEPTS.meta.singular}: {item.goalTitle}
            </AppText>
          ) : null}
          <AppText
            variant="bodyStrong"
            numberOfLines={2}
            tone={item.done ? 'secondary' : 'primary'}
            style={item.done ? { textDecorationLine: 'line-through' } : null}
          >
            {item.title}
          </AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {item.overdue ? (
              <AppText variant="label" tone="danger">
                Atrasado
              </AppText>
            ) : null}
            <AppText variant="caption" tone="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
              {metaLine(item)}
            </AppText>
          </View>
        </Pressable>

        {!item.done && canFocus ? (
          <Pressable
            onPress={() => onFocus(item)}
            accessibilityRole="button"
            accessibilityLabel={`${ACTIONS.focus} en ${item.title}`}
            style={({ pressed }) => ({
              alignSelf: 'flex-start',
              minHeight: 48,
              marginTop: spacing.xs,
              paddingHorizontal: spacing.md,
              borderRadius: radius.md,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: pressed ? colors.brand.primarySoft : 'transparent',
              borderWidth: 1,
              borderColor: colors.border.default,
            })}
          >
            <Ionicons name={UI_ICONS.play} size={16} color={colors.brand.primary} />
            <AppText variant="bodyMedium" tone="brand">
              {ACTIONS.focus}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
