import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, AREA_ICONS, Button, UI_ICONS } from '@/shared/ui';
import { ACTIONS } from '@/shared/copy/vocabulary';
import { useToday } from '@/shared/hooks/useToday';
import { getCategoryConfig } from '@/features/tasks/tasks.store';
import { useAuditStore } from '@/features/audit/audit.store';
import { useStartFocus } from '@/features/focus/useStartFocus';
import type { RootStackParamList } from '@/features/focus/focus.types';
import { TextField } from '@/features/home/components/formParts';
import { addDaysToKey } from '@/shared/utils/date';
import { useGoalsStore } from './goals.store';
import { goalProgress, nextStep, stepsOfGoal } from './goals.logic';
import type { Step } from './goals.types';
import { focusTotalForGoal, minutesLabel, shortDate, targetDateText } from './goalsView';
import { areaLabel, ProgressBar } from './components/goalFormParts';
import { GoalEditSheet, StepEditSheet } from './components/GoalEditSheets';

/** Detalle de una meta: progreso, tiempo enfocado y su lista de pasos editable. */
export function GoalDetailScreen() {
  const { colors, spacing, radius, isDark } = useTheme();
  const navigation = useNavigation();
  const { goalId } = useRoute<RouteProp<RootStackParamList, 'GoalDetail'>>().params;
  const today = useToday().key;
  const startFocus = useStartFocus();

  const goal = useGoalsStore((s) => s.goals.find((g) => g.id === goalId) ?? null);
  const allSteps = useGoalsStore((s) => s.steps);
  const entries = useAuditStore((s) => s.entries);

  const steps = useMemo(() => stepsOfGoal(allSteps, goalId), [allSteps, goalId]);
  const focus = useMemo(() => focusTotalForGoal(entries, goalId), [entries, goalId]);

  const [newStep, setNewStep] = useState('');
  const [editGoal, setEditGoal] = useState(false);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!goal) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md }}>
        <AppText variant="h3" align="center">
          Esta meta ya no existe
        </AppText>
        <Button label={ACTIONS.back} onPress={() => navigation.goBack()} />
      </View>
    );
  }

  const progress = goalProgress(allSteps, goal.id);
  const next = nextStep(allSteps, goal.id);
  const date = targetDateText(goal.targetDate, today);
  const area = goal.area ? getCategoryConfig(isDark)[goal.area] : null;
  const completed = !!goal.completedAt;
  const store = useGoalsStore.getState;
  const editingIndex = steps.findIndex((s) => s.id === editingStepId);

  const addStep = () => {
    if (!newStep.trim()) return;
    store().addStep({ title: newStep, goalId: goal.id });
    setNewStep('');
  };

  const whenLabel = (s: Step) => {
    if (!s.scheduledDate) return 'Sin fecha';
    const day =
      s.scheduledDate === today
        ? 'Hoy'
        : s.scheduledDate === addDaysToKey(today, 1)
          ? 'Mañana'
          : s.scheduledDate < today
            ? `Pendiente desde el ${shortDate(s.scheduledDate, today)}`
            : shortDate(s.scheduledDate, today);
    return s.scheduledTime ? `${day} · ${s.scheduledTime}` : day;
  };

  const removeGoal = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    store().removeGoal(goal.id);
    navigation.goBack();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg.base }}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl }} keyboardShouldPersistTaps="handled">
        {/* Resumen */}
        <View style={{ gap: spacing.sm }}>
          {area && goal.area ? (
            <View
              style={{
                alignSelf: 'flex-start',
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
          ) : null}
          <AppText variant="h2" accessibilityRole="header">
            {goal.title}
          </AppText>
          <AppText variant="bodyMedium" tone={date?.overdue && !completed ? 'danger' : 'secondary'}>
            {completed ? '¡Meta lograda!' : date ? `${date.relative} · ${date.absolute}` : 'Sin fecha objetivo'}
          </AppText>
          <ProgressBar percent={progress.percent} label={`Progreso de ${goal.title}`} />
          <AppText variant="bodyMedium" tone="secondary">
            {progress.total ? `${progress.done} de ${progress.total} ${progress.total === 1 ? 'paso' : 'pasos'} · ${progress.percent} %` : 'Aún sin pasos'}
          </AppText>
        </View>

        {/* Tiempo enfocado */}
        <View
          accessible
          accessibilityLabel={
            focus.sessions
              ? `Tiempo enfocado en esta meta: ${minutesLabel(focus.minutes)} en ${focus.sessions} ${focus.sessions === 1 ? 'sesión' : 'sesiones'}`
              : 'Aún no hay tiempo enfocado en esta meta'
          }
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            padding: spacing.md,
            borderRadius: radius.lg,
            backgroundColor: colors.brand.primarySoft,
          }}
        >
          <Ionicons name={UI_ICONS.focus} size={28} color={colors.brand.primary} />
          <View style={{ flex: 1 }}>
            <AppText variant="h3">{minutesLabel(focus.minutes)}</AppText>
            <AppText variant="caption" tone="secondary">
              {focus.sessions
                ? `de enfoque en ${focus.sessions} ${focus.sessions === 1 ? 'sesión' : 'sesiones'}`
                : 'Usa Enfocarme en un paso y el tiempo sumará aquí'}
            </AppText>
          </View>
        </View>

        {next && !completed ? (
          <Button
            label={`${ACTIONS.focus}: ${next.title}`}
            icon={UI_ICONS.play}
            onPress={() =>
              startFocus({
                kind: 'step',
                id: next.id,
                title: next.title,
                goalId: goal.id,
                goalTitle: goal.title,
                plannedMin: next.durationMin ?? null,
                dateKey: today,
              })
            }
            fullWidth
          />
        ) : null}

        {/* Pasos */}
        <View style={{ gap: spacing.sm }}>
          <AppText variant="h3" accessibilityRole="header">
            Pasos
          </AppText>
          {steps.map((s, i) => {
            const inToday = s.scheduledDate === today;
            return (
              <View
                key={s.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.xs,
                  paddingHorizontal: spacing.xs,
                  borderRadius: radius.lg,
                  backgroundColor: colors.bg.surface1,
                  borderWidth: 1,
                  borderColor: colors.border.subtle,
                }}
              >
                <Pressable
                  onPress={() => store().toggleStep(s.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: s.done }}
                  accessibilityLabel={`Paso ${i + 1}: ${s.title}, listo`}
                  style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons
                    name={s.done ? UI_ICONS.doneCircle : UI_ICONS.pending}
                    size={28}
                    color={s.done ? colors.success.DEFAULT : colors.text.tertiary}
                  />
                </Pressable>
                <Pressable
                  onPress={() => setEditingStepId(s.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.title}. ${whenLabel(s)}`}
                  accessibilityHint="Abre el paso para editarlo"
                  style={{ flex: 1, minHeight: 56, justifyContent: 'center', paddingVertical: spacing.sm }}
                >
                  <AppText
                    variant="bodyStrong"
                    tone={s.done ? 'tertiary' : 'primary'}
                    style={s.done ? { textDecorationLine: 'line-through' } : undefined}
                    numberOfLines={3}
                  >
                    {s.title}
                  </AppText>
                  <AppText variant="caption" tone={inToday && !s.done ? 'brand' : 'secondary'}>
                    {whenLabel(s)}
                  </AppText>
                </Pressable>
                {!s.done && !inToday ? (
                  <Pressable
                    onPress={() => store().scheduleStep(s.id, today, null)}
                    accessibilityRole="button"
                    accessibilityLabel={`${ACTIONS.addToToday}: ${s.title}`}
                    style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Ionicons name="today-outline" size={24} color={colors.brand.primary} />
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => setEditingStepId(s.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar ${s.title}`}
                  style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="ellipsis-horizontal" size={22} color={colors.text.secondary} />
                </Pressable>
              </View>
            );
          })}

          {/* Agregar paso */}
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <TextField
                value={newStep}
                onChangeText={setNewStep}
                placeholder={steps.length ? 'Agregar otro paso' : 'Ej: Buscar 3 cursos en línea'}
                accessibilityLabel="Nuevo paso"
                returnKeyType="done"
                onSubmitEditing={addStep}
                blurOnSubmit={false}
              />
            </View>
            <Pressable
              onPress={addStep}
              disabled={!newStep.trim()}
              accessibilityRole="button"
              accessibilityLabel="Agregar paso"
              accessibilityState={{ disabled: !newStep.trim() }}
              style={{
                width: 48,
                height: 48,
                borderRadius: radius.md,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: newStep.trim() ? colors.brand.primary : colors.bg.surface2,
              }}
            >
              <Ionicons name={UI_ICONS.add} size={26} color={newStep.trim() ? colors.on.brand : colors.text.tertiary} />
            </Pressable>
          </View>
        </View>

        {/* Acciones de la meta */}
        <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
          <Button label="Editar meta" icon={UI_ICONS.edit} variant="secondary" onPress={() => setEditGoal(true)} fullWidth />
          <Button
            label={completed ? 'Volver a activarla' : 'Marcar meta como lograda'}
            icon={completed ? 'refresh' : 'trophy-outline'}
            variant="secondary"
            onPress={() => store().setGoalCompleted(goal.id, !completed)}
            fullWidth
          />
          <Button
            label={confirmDelete ? '¿Seguro? Toca otra vez para eliminar' : 'Eliminar meta'}
            icon={UI_ICONS.delete}
            variant="danger"
            onPress={removeGoal}
            fullWidth
          />
          {confirmDelete ? (
            <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
              {`Se borrarán la meta y sus ${steps.length} pasos.`}
            </AppText>
          ) : null}
        </View>
      </ScrollView>

      <GoalEditSheet goal={goal} visible={editGoal} today={today} onClose={() => setEditGoal(false)} />
      <StepEditSheet
        step={editingIndex >= 0 ? steps[editingIndex] : null}
        index={editingIndex}
        count={steps.length}
        today={today}
        onClose={() => setEditingStepId(null)}
      />
    </View>
  );
}
