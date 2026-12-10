import React from 'react';
import { Pressable, View } from 'react-native';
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
  const { colors, spacing, fontScale } = useTheme();
  // Con letra grande en pantallas angostas los dos botones pasan a ir uno debajo del otro
  const actionBasis = Math.round(108 * fontScale);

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
    // La tarjeta no es un botón: solo lo son Enfocarme, Marcar listo y el título
    // (que abre el detalle). Así no hay un botón dentro de otro.
    <Card tone="brand">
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
      <Pressable
        onPress={() => onOpen(item)}
        accessibilityRole="button"
        accessibilityLabel={`Ahora mismo: ${item.title}. ${eyebrow}`}
        accessibilityHint="Abre el detalle"
        style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}
      >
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
      </Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md }}>
        <Button
          label={ACTIONS.focus}
          icon={UI_ICONS.play}
          onPress={() => onFocus(item)}
          accessibilityLabel={`${ACTIONS.focus} en ${item.title}`}
          style={{ flexGrow: 1, flexBasis: actionBasis }}
        />
        {item.completable ? (
          <Button
            label={ACTIONS.markDone}
            variant="secondary"
            onPress={() => onDone(item)}
            accessibilityLabel={`${ACTIONS.markDone}: ${item.title}`}
            style={{ flexGrow: 1, flexBasis: actionBasis }}
          />
        ) : null}
      </View>
    </Card>
  );
}
