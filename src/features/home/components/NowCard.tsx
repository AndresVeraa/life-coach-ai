import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, Button, Card, CONCEPT_ICONS, UI_ICONS } from '@/shared/ui';
import { ACTIONS, CONCEPTS } from '@/shared/copy/vocabulary';
import { formatMinutes, type DayItem, type NowPick } from '../dayAgenda';
import { itemIcon, timeRangeLabel } from './itemVisuals';

interface Props {
  pick: NowPick;
  onFocus: (item: DayItem) => void;
  onDone: (item: DayItem) => void;
  onOpen: (item: DayItem) => void;
}

/** "Ahora mismo": una sola cosa, la actual o la siguiente, con Enfocarme y Marcar listo. */
export function NowCard({ pick, onFocus, onDone, onOpen }: Props) {
  const { colors, spacing } = useTheme();

  if (pick.mode === 'calm') {
    return (
      <Card tone="success" accessibilityLabel="Todo listo por hoy">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Ionicons name="leaf-outline" size={28} color={colors.success.text} />
          <View style={{ flex: 1 }}>
            <AppText variant="h4" tone="success">
              Todo listo por hoy
            </AppText>
            <AppText variant="caption" tone="secondary">
              Puedes descansar o agregar algo con el botón +.
            </AppText>
          </View>
        </View>
      </Card>
    );
  }

  const item = pick.item;
  const eyebrow =
    pick.mode === 'now'
      ? `Ahora · quedan ${formatMinutes(pick.minutesLeft)}`
      : pick.mode === 'next'
        ? `A continuación · en ${formatMinutes(pick.minutesUntil)}`
        : item.overdue
          ? 'Pendiente · atrasado'
          : 'Pendiente de hoy';

  return (
    <Card tone="brand" onPress={() => onOpen(item)} accessibilityLabel={`Ahora mismo: ${item.title}. ${eyebrow}`}>
      <AppText variant="overline" tone="brand">
        Ahora mismo
      </AppText>
      {item.goalTitle ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm }}>
          <Ionicons name={CONCEPT_ICONS.meta} size={14} color={colors.brand.primary} />
          <AppText variant="captionMedium" tone="brand" numberOfLines={1} style={{ flex: 1 }}>
            {CONCEPTS.meta.singular}: {item.goalTitle}
          </AppText>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.xs }}>
        <Ionicons name={itemIcon(item)} size={22} color={colors.text.primary} style={{ marginTop: 3 }} />
        <AppText variant="h3" numberOfLines={2} style={{ flex: 1 }}>
          {item.title}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.xs }}>
        <Ionicons name={UI_ICONS.time} size={14} color={colors.text.secondary} />
        <AppText variant="caption" tone="secondary" numberOfLines={2} style={{ flex: 1 }}>
          {eyebrow} · {timeRangeLabel(item)}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
        <Button
          label={ACTIONS.focus}
          icon={UI_ICONS.play}
          onPress={() => onFocus(item)}
          accessibilityLabel={`${ACTIONS.focus} en ${item.title}`}
          style={{ flex: 1 }}
        />
        {item.completable ? (
          <Button
            label={ACTIONS.markDone}
            variant="secondary"
            onPress={() => onDone(item)}
            accessibilityLabel={`${ACTIONS.markDone}: ${item.title}`}
            style={{ flex: 1 }}
          />
        ) : null}
      </View>
    </Card>
  );
}
