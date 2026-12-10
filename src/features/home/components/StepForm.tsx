import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { Button, UI_ICONS } from '@/shared/ui';
import { ACTIONS } from '@/shared/copy/vocabulary';
import { useGoalsStore } from '@/features/goals/goals.store';
import type { Step } from '@/features/goals/goals.types';
import { TimeChips } from './TimeChips';
import { ChoiceChip, FieldLabel, TextField } from './formParts';

interface Props {
  /** Día en que se agenda (YYYY-MM-DD) */
  dateKey: string;
  /** Si se pasa, edita este paso */
  step?: Step | null;
  /** Hora con la que se abre el carrusel cerca de ahora */
  timeHint?: string;
  onDone: () => void;
}

/** Formulario de paso: qué, de qué meta (opcional) y a qué hora (opcional). */
export function StepForm({ dateKey, step, timeHint, onDone }: Props) {
  const { spacing } = useTheme();
  const goals = useGoalsStore((s) => s.goals);
  const activeGoals = useMemo(() => goals.filter((g) => !g.archived && !g.completedAt), [goals]);

  const [title, setTitle] = useState(step?.title ?? '');
  const [goalId, setGoalId] = useState<string | null>(step?.goalId ?? null);
  const [time, setTime] = useState<string | null>(step?.scheduledTime ?? null);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!title.trim()) {
      setError('Escribe qué vas a hacer.');
      return;
    }
    const { addStep, updateStep } = useGoalsStore.getState();
    if (step) {
      // Con hora, el paso necesita fecha: el día que se está viendo
      const date = step.scheduledDate ?? (time ? dateKey : null);
      updateStep(step.id, { title, goalId, scheduledDate: date, scheduledTime: time });
    } else {
      addStep({ title, goalId, scheduledDate: dateKey, scheduledTime: time });
    }
    onDone();
  };

  const remove = () => {
    if (step) useGoalsStore.getState().removeStep(step.id);
    onDone();
  };

  return (
    <View>
      <FieldLabel nativeID="stepTitleLabel" first>
        ¿Qué vas a hacer?
      </FieldLabel>
      <TextField
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          if (error) setError(null);
        }}
        placeholder="Ej: Llamar al banco"
        accessibilityLabel="¿Qué vas a hacer?"
        accessibilityLabelledBy="stepTitleLabel"
        autoFocus={!step}
        returnKeyType="done"
        onSubmitEditing={save}
        error={error}
      />

      {activeGoals.length > 0 ? (
        <>
          <FieldLabel>¿De qué meta? (opcional)</FieldLabel>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            {[{ id: null as string | null, title: 'Sin meta' }, ...activeGoals].map((g) => (
              <ChoiceChip key={g.id ?? 'none'} label={g.title} selected={g.id === goalId} onPress={() => setGoalId(g.id)} />
            ))}
          </ScrollView>
        </>
      ) : null}

      <FieldLabel>¿A qué hora? (opcional)</FieldLabel>
      <TimeChips value={time} onChange={setTime} scrollToHint={timeHint} />

      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl }}>
        {step ? (
          <Button label={ACTIONS.delete} icon={UI_ICONS.delete} variant="danger" onPress={remove} style={{ flex: 1 }} />
        ) : null}
        <Button label={ACTIONS.save} onPress={save} style={{ flex: 2 }} />
      </View>
    </View>
  );
}
