import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, BottomSheet, Button, UI_ICONS } from '@/shared/ui';
import { ACTIONS } from '@/shared/copy/vocabulary';
import type { Category } from '@/features/tasks/tasks.store';
import { ChoiceChip, FieldLabel, TextField } from '@/features/home/components/formParts';
import { TimeChips } from '@/features/home/components/TimeChips';
import { addDaysToKey, type DateKey } from '@/shared/utils/date';
import { useGoalsStore } from '../goals.store';
import type { Goal, Step } from '../goals.types';
import { shortDate } from '../goalsView';
import { AreaPicker, TargetDatePicker } from './goalFormParts';

/** Editar la meta: nombre, área y fecha objetivo */
export function GoalEditSheet({ goal, visible, today, onClose }: { goal: Goal; visible: boolean; today: DateKey; onClose: () => void }) {
  const [title, setTitle] = useState(goal.title);
  const [area, setArea] = useState<Category | null>(goal.area);
  const [targetDate, setTargetDate] = useState<DateKey | null>(goal.targetDate);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTitle(goal.title);
    setArea(goal.area);
    setTargetDate(goal.targetDate);
    setError(null);
  }, [visible, goal]);

  const save = () => {
    if (!title.trim()) {
      setError('Escribe qué quieres lograr.');
      return;
    }
    useGoalsStore.getState().updateGoal(goal.id, { title, area, targetDate });
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Editar meta" footer={<Button label={ACTIONS.save} onPress={save} fullWidth />}>
      <FieldLabel nativeID="goalTitleLabel" first>
        Lo que quieres lograr
      </FieldLabel>
      <TextField
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          if (error) setError(null);
        }}
        accessibilityLabel="Lo que quieres lograr"
        accessibilityLabelledBy="goalTitleLabel"
        error={error}
      />
      <FieldLabel>Área de vida (opcional)</FieldLabel>
      <AreaPicker value={area} onChange={setArea} />
      <FieldLabel>Fecha objetivo</FieldLabel>
      <TargetDatePicker value={targetDate} onChange={setTargetDate} today={today} allowExact />
    </BottomSheet>
  );
}

interface StepEditProps {
  step: Step | null;
  index: number;
  count: number;
  today: DateKey;
  onClose: () => void;
}

/** Editar un paso de la meta: nombre, cuándo, orden y eliminar */
export function StepEditSheet(props: StepEditProps) {
  if (!props.step) return null;
  // key: cada paso abre con su propio estado inicial (los selectores leen el valor al montarse)
  return <StepEditBody key={props.step.id} {...props} step={props.step} />;
}

function StepEditBody({ step, index, count, today, onClose }: StepEditProps & { step: Step }) {
  const { spacing } = useTheme();
  const [title, setTitle] = useState(step.title);
  const [date, setDate] = useState<DateKey | null>(step.scheduledDate ?? null);
  const [time, setTime] = useState<string | null>(step.scheduledTime ?? null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const tomorrow = addDaysToKey(today, 1);
  const whenOptions: { label: string; value: DateKey | null }[] = [
    { label: 'Hoy', value: today },
    { label: 'Mañana', value: tomorrow },
    { label: 'Sin fecha', value: null },
  ];
  if (date && date !== today && date !== tomorrow) whenOptions.unshift({ label: shortDate(date, today), value: date });

  const store = useGoalsStore.getState;
  const save = () => {
    if (!title.trim()) {
      setError('Escribe el paso.');
      return;
    }
    store().updateStep(step.id, { title, scheduledDate: date, scheduledTime: date ? time : null });
    onClose();
  };
  const remove = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    store().removeStep(step.id);
    onClose();
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title="Editar paso"
      subtitle={`Paso ${index + 1} de ${count}`}
      footer={
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button
            label={confirmDelete ? '¿Seguro?' : ACTIONS.delete}
            accessibilityLabel={confirmDelete ? 'Toca otra vez para eliminar el paso' : 'Eliminar paso'}
            icon={UI_ICONS.delete}
            variant="danger"
            onPress={remove}
            style={{ flex: 1 }}
          />
          <Button label={ACTIONS.save} onPress={save} style={{ flex: 2 }} />
        </View>
      }
    >
      <FieldLabel nativeID="stepEditLabel" first>
        Paso
      </FieldLabel>
      <TextField
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          if (error) setError(null);
        }}
        accessibilityLabel="Nombre del paso"
        accessibilityLabelledBy="stepEditLabel"
        error={error}
      />
      <FieldLabel>¿Cuándo?</FieldLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }} accessibilityRole="radiogroup">
        {whenOptions.map((o) => (
          <ChoiceChip key={o.label} label={o.label} selected={o.value === date} onPress={() => setDate(o.value)} />
        ))}
      </View>
      {date ? (
        <>
          <FieldLabel>¿A qué hora? (opcional)</FieldLabel>
          <TimeChips value={time} onChange={setTime} />
        </>
      ) : null}
      <FieldLabel>Orden</FieldLabel>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button
          label="Subir"
          icon="arrow-up"
          variant="secondary"
          disabled={index === 0}
          onPress={() => {
            store().moveStep(step.id, index - 1);
            onClose();
          }}
          accessibilityLabel="Subir el paso una posición"
          style={{ flex: 1 }}
        />
        <Button
          label="Bajar"
          icon="arrow-down"
          variant="secondary"
          disabled={index >= count - 1}
          onPress={() => {
            store().moveStep(step.id, index + 1);
            onClose();
          }}
          accessibilityLabel="Bajar el paso una posición"
          style={{ flex: 1 }}
        />
      </View>
      {confirmDelete ? (
        <AppText variant="caption" tone="danger" style={{ marginTop: spacing.md }} accessibilityLiveRegion="polite">
          El paso se borrará de la meta y de Hoy.
        </AppText>
      ) : null}
    </BottomSheet>
  );
}
