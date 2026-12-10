import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, BottomSheet, Button, UI_ICONS } from '@/shared/ui';
import { ACTIONS, CONCEPTS } from '@/shared/copy/vocabulary';
import { useGoalsStore } from '@/features/goals/goals.store';
import type { Step } from '@/features/goals/goals.types';
import { TimeChips } from './TimeChips';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Día en que se agenda (YYYY-MM-DD) */
  dateKey: string;
  dateLabel: string;
  /** Si se pasa, edita este paso */
  step?: Step | null;
  /** Hora sugerida para abrir el selector cerca de ahora */
  timeHint?: string;
}

/** Crear o editar un paso para un día: qué, de qué meta (opcional) y a qué hora (opcional). */
export function StepSheet({ visible, onClose, dateKey, dateLabel, step, timeHint }: Props) {
  const { colors, spacing, radius, typography } = useTheme();
  const goals = useGoalsStore((s) => s.goals);
  const { addStep, updateStep, removeStep } = useGoalsStore.getState();
  const activeGoals = useMemo(() => goals.filter((g) => !g.archived && !g.completedAt), [goals]);

  const [title, setTitle] = useState('');
  const [goalId, setGoalId] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTitle(step?.title ?? '');
    setGoalId(step?.goalId ?? null);
    setTime(step?.scheduledTime ?? null);
    setError(null);
  }, [visible, step]);

  const save = () => {
    if (!title.trim()) {
      setError('Escribe qué vas a hacer.');
      return;
    }
    if (step) {
      // Con hora, el paso necesita fecha: el día que se está viendo
      const date = step.scheduledDate ?? (time ? dateKey : null);
      updateStep(step.id, { title, goalId, scheduledDate: date, scheduledTime: time });
    } else {
      addStep({ title, goalId, scheduledDate: dateKey, scheduledTime: time });
    }
    onClose();
  };

  const remove = () => {
    if (step) removeStep(step.id);
    onClose();
  };

  const chip = (selected: boolean) => ({
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    justifyContent: 'center' as const,
    backgroundColor: selected ? colors.brand.primary : colors.bg.surface2,
    borderWidth: 1,
    borderColor: selected ? colors.brand.primary : colors.border.default,
    maxWidth: 220,
  });

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={step ? `Editar ${CONCEPTS.paso.singular.toLowerCase()}` : CONCEPTS.paso.newLabel}
      subtitle={`Para ${dateLabel}`}
      footer={
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {step ? (
            <Button label={ACTIONS.delete} icon={UI_ICONS.delete} variant="danger" onPress={remove} style={{ flex: 1 }} />
          ) : null}
          <Button label={ACTIONS.save} onPress={save} style={{ flex: 2 }} />
        </View>
      }
    >
      <AppText variant="label" tone="secondary" nativeID="stepTitleLabel" style={{ marginTop: spacing.sm }}>
        ¿Qué vas a hacer?
      </AppText>
      <TextInput
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          if (error) setError(null);
        }}
        placeholder="Ej: Llamar al banco"
        placeholderTextColor={colors.text.tertiary}
        accessibilityLabel="¿Qué vas a hacer?"
        accessibilityLabelledBy="stepTitleLabel"
        autoFocus={!step}
        returnKeyType="done"
        onSubmitEditing={save}
        style={[
          typography.body,
          {
            minHeight: 48,
            marginTop: spacing.xs,
            paddingHorizontal: spacing.md,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: error ? colors.danger.DEFAULT : colors.border.strong,
            backgroundColor: colors.bg.surface2,
            color: colors.text.primary,
          },
        ]}
      />
      {error ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite" style={{ marginTop: 4 }}>
          {error}
        </AppText>
      ) : null}

      {activeGoals.length > 0 ? (
        <>
          <AppText variant="label" tone="secondary" style={{ marginTop: spacing.lg, marginBottom: spacing.xs }}>
            ¿De qué meta? (opcional)
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            {[{ id: null as string | null, title: 'Sin meta' }, ...activeGoals].map((g) => {
              const selected = g.id === goalId;
              return (
                <Pressable
                  key={g.id ?? 'none'}
                  onPress={() => setGoalId(g.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={g.title}
                  style={chip(selected)}
                >
                  <AppText variant="bodyMedium" numberOfLines={1} color={selected ? colors.on.brand : colors.text.primary}>
                    {g.title}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}

      <AppText variant="label" tone="secondary" style={{ marginTop: spacing.lg, marginBottom: spacing.xs }}>
        ¿A qué hora? (opcional)
      </AppText>
      <TimeChips value={time} onChange={setTime} scrollToHint={timeHint} />
    </BottomSheet>
  );
}
