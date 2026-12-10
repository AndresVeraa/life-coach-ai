import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, AREA_ICONS, UI_ICONS } from '@/shared/ui';
import { getCategoryConfig, type Task } from '@/features/tasks/tasks.store';
import { isRoutineDueOn, routineStreak } from '@/features/tasks/routines';
import type { DateKey } from '@/shared/utils/date';
import { frequencyLabel } from '../goalsView';

interface Props {
  routine: Task;
  today: DateKey;
  onToggle: () => void;
  onOpen: () => void;
}

const streakText = (n: number) => (n === 1 ? '1 día seguido' : `${n} días seguidos`);

/**
 * Fila de rutina: icono de área, título, frecuencia y racha real por días;
 * check de 48×48 a la derecha. Tocar la fila abre la edición.
 */
export function RoutineRow({ routine, today, onToggle, onOpen }: Props) {
  const { colors, spacing, radius, isDark } = useTheme();
  const area = getCategoryConfig(isDark)[routine.category] ?? getCategoryConfig(isDark).carrera;
  const doneToday = (routine.completions ?? []).includes(today);
  const dueToday = isRoutineDueOn(routine, today);
  const streak = routineStreak(routine, today);
  const freq = frequencyLabel(routine.frequency, routine.repeatDays);
  const when = `${freq}${routine.reminderTime ? ` · ${routine.reminderTime}` : ''}`;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bg.surface1,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border.subtle,
        paddingRight: spacing.sm,
      }}
    >
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Rutina: ${routine.title}. ${when}. ${
          streak ? `Racha: ${streakText(streak)}` : 'Sin racha todavía'
        }.${dueToday ? '' : ' Hoy no le toca.'}`}
        accessibilityHint="Abre la rutina para editarla"
        style={({ pressed }) => ({
          flex: 1,
          minHeight: 72,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingVertical: spacing.md,
          paddingLeft: spacing.md,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: area.bg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={AREA_ICONS[routine.category] ?? AREA_ICONS.carrera} size={22} color={area.color} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {routine.title}
          </AppText>
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {dueToday ? when : `${when} · hoy no toca`}
          </AppText>
          {streak > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="flame" size={14} color={colors.warning.DEFAULT} />
              <AppText variant="captionMedium" tone="warning">
                {streakText(streak)}
              </AppText>
            </View>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: doneToday }}
        accessibilityLabel={`${routine.title}: hecha hoy`}
        accessibilityHint={doneToday ? 'Toca para desmarcarla' : 'Toca para marcarla como hecha hoy'}
        hitSlop={4}
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: doneToday ? colors.success.DEFAULT : 'transparent',
          borderWidth: doneToday ? 0 : 2,
          borderColor: colors.border.strong,
        }}
      >
        {doneToday ? <Ionicons name={UI_ICONS.done} size={26} color={colors.on.success} /> : null}
      </Pressable>
    </View>
  );
}
