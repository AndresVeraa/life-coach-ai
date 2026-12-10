import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, AREA_ICONS, Button, CONCEPT_ICONS, UI_ICONS } from '@/shared/ui';
import { ACTIONS } from '@/shared/copy/vocabulary';
import { getCategoryConfig } from '@/features/tasks/tasks.store';
import type { DateKey } from '@/shared/utils/date';
import type { Goal, GoalProgress, Step } from '../goals.types';
import { targetDateText } from '../goalsView';
import { areaLabel, ProgressBar } from './goalFormParts';

interface Props {
  goal: Goal;
  progress: GoalProgress;
  next: Step | null;
  today: DateKey;
  onOpen: () => void;
  /** Agenda el siguiente paso hoy */
  onPutInToday: (step: Step) => void;
}

/**
 * Tarjeta amplia de una meta: área, título, progreso por pasos, fecha en
 * lenguaje natural, siguiente paso y "Poner en Hoy". La zona superior abre el
 * detalle; el botón va aparte (nunca un botón dentro de otro).
 */
export function GoalCard({ goal, progress, next, today, onOpen, onPutInToday }: Props) {
  const { colors, spacing, radius, isDark } = useTheme();
  const area = goal.area ? getCategoryConfig(isDark)[goal.area] : null;
  const date = targetDateText(goal.targetDate, today);
  const done = !!goal.completedAt;
  const nextInToday = !!next && next.scheduledDate === today;
  const progressText = progress.total
    ? `${progress.done} de ${progress.total} ${progress.total === 1 ? 'paso' : 'pasos'} · ${progress.percent} %`
    : 'Aún sin pasos';

  const a11y = [
    `Meta: ${goal.title}`,
    goal.area ? `área ${areaLabel(goal.area)}` : null,
    progressText.replace(' · ', ', ').replace(' %', ' por ciento'),
    date ? `${date.relative}, ${date.absolute}` : 'sin fecha objetivo',
    next ? `siguiente paso: ${next.title}` : null,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <View
      style={{
        backgroundColor: colors.bg.surface1,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border.subtle,
        overflow: 'hidden',
      }}
    >
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        accessibilityHint="Abre la meta con sus pasos"
        style={({ pressed }) => ({ padding: spacing.lg, gap: spacing.sm, opacity: pressed ? 0.85 : 1 })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {area && goal.area ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: spacing.sm,
                paddingVertical: 2,
                borderRadius: radius.pill,
                backgroundColor: area.bg,
              }}
            >
              <Ionicons name={AREA_ICONS[goal.area]} size={14} color={area.color} />
              <AppText variant="label" color={area.color}>
                {areaLabel(goal.area)}
              </AppText>
            </View>
          ) : (
            <Ionicons name={CONCEPT_ICONS.meta} size={16} color={colors.text.tertiary} />
          )}
          <View style={{ flex: 1 }} />
          {done ? (
            <AppText variant="label" tone="success">
              ¡Lograda!
            </AppText>
          ) : null}
          <Ionicons name={UI_ICONS.next} size={20} color={colors.text.tertiary} />
        </View>

        <AppText variant="h3" numberOfLines={3}>
          {goal.title}
        </AppText>

        <ProgressBar percent={progress.percent} label={`Progreso de ${goal.title}`} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: 2 }}>
          <AppText variant="bodyMedium" tone="secondary">
            {progressText}
          </AppText>
          {date ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="flag-outline" size={14} color={date.overdue ? colors.danger.text : colors.text.secondary} />
              <AppText variant="bodyMedium" tone={date.overdue ? 'danger' : 'secondary'}>
                {`${date.relative} · ${date.absolute}`}
              </AppText>
            </View>
          ) : null}
        </View>

        {next ? (
          <View
            style={{
              marginTop: spacing.xs,
              padding: spacing.md,
              borderRadius: radius.lg,
              backgroundColor: colors.bg.surface2,
              gap: 2,
            }}
          >
            <AppText variant="label" tone="secondary">
              SIGUIENTE PASO
            </AppText>
            <AppText variant="bodyStrong" numberOfLines={2}>
              {next.title}
            </AppText>
          </View>
        ) : null}
      </Pressable>

      {!done ? (
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
          {next ? (
            nextInToday ? (
              <View
                accessibilityLabel={`${next.title} ya está en Hoy`}
                style={{
                  minHeight: 48,
                  borderRadius: radius.md,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  backgroundColor: colors.success.soft,
                }}
              >
                <Ionicons name={UI_ICONS.doneCircle} size={20} color={colors.success.text} />
                <AppText variant="bodyStrong" tone="success">
                  Ya está en Hoy
                </AppText>
              </View>
            ) : (
              <Button
                label={`+ ${ACTIONS.addToToday}`}
                accessibilityLabel={`${ACTIONS.addToToday}: ${next.title}`}
                onPress={() => onPutInToday(next)}
                fullWidth
              />
            )
          ) : (
            <Button
              label={progress.total ? 'Agregar el siguiente paso' : 'Agregar el primer paso'}
              icon={UI_ICONS.add}
              variant="secondary"
              onPress={onOpen}
              fullWidth
            />
          )}
        </View>
      ) : null}
    </View>
  );
}
