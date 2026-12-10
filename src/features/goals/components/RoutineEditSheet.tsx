import React, { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, BottomSheet, Button, SegmentedControl, UI_ICONS } from '@/shared/ui';
import { ACTIONS } from '@/shared/copy/vocabulary';
import { useTasksStore, type Category, type Task } from '@/features/tasks/tasks.store';
import { FieldLabel, TextField } from '@/features/home/components/formParts';
import { TimeChips } from '@/features/home/components/TimeChips';
import { AreaPicker, DaysPicker } from './goalFormParts';

interface Props {
  routine: Task | null;
  onClose: () => void;
}

/** Editar una rutina: nombre, área, frecuencia, días y hora del recordatorio. */
export function RoutineEditSheet({ routine, onClose }: Props) {
  if (!routine) return null;
  // key: cada rutina abre con su propio estado inicial (los selectores leen el valor al montarse)
  return <RoutineEditBody key={routine.id} routine={routine} onClose={onClose} />;
}

function RoutineEditBody({ routine, onClose }: { routine: Task; onClose: () => void }) {
  const { spacing } = useTheme();
  const [title, setTitle] = useState(routine.title);
  const [area, setArea] = useState<Category | null>(routine.category);
  const [frequency, setFrequency] = useState<'daily' | 'custom'>(routine.frequency === 'custom' ? 'custom' : 'daily');
  const [days, setDays] = useState<number[]>(routine.repeatDays ?? [1, 3, 5]);
  const [time, setTime] = useState<string | null>(routine.reminderTime || null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);


  const save = () => {
    if (!title.trim()) {
      setError('Escribe el nombre de la rutina.');
      return;
    }
    if (frequency === 'custom' && !days.length) {
      setError('Elige al menos un día.');
      return;
    }
    useTasksStore.getState().updateTask(routine.id, {
      title: title.trim(),
      category: area ?? routine.category,
      frequency,
      repeatDays: frequency === 'custom' ? days : undefined,
      // '' cancela el recordatorio (undefined no lo tocaría)
      reminderTime: time ?? '',
    });
    onClose();
  };

  const remove = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    useTasksStore.getState().removeTask(routine.id);
    onClose();
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title="Editar rutina"
      footer={
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button
            label={confirmDelete ? '¿Seguro?' : ACTIONS.delete}
            accessibilityLabel={confirmDelete ? 'Toca otra vez para eliminar la rutina y su racha' : 'Eliminar rutina'}
            icon={UI_ICONS.delete}
            variant="danger"
            onPress={remove}
            style={{ flex: 1 }}
          />
          <Button label={ACTIONS.save} onPress={save} style={{ flex: 2 }} />
        </View>
      }
    >
      <FieldLabel nativeID="routineTitleLabel" first>
        Nombre
      </FieldLabel>
      <TextField
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          if (error) setError(null);
        }}
        accessibilityLabel="Nombre de la rutina"
        accessibilityLabelledBy="routineTitleLabel"
        error={error && !title.trim() ? error : null}
      />
      <FieldLabel>Área de vida</FieldLabel>
      <AreaPicker value={area} onChange={(c) => setArea(c ?? area)} />
      <FieldLabel>Se repite</FieldLabel>
      <SegmentedControl
        options={[
          { value: 'daily' as const, label: 'Todos los días' },
          { value: 'custom' as const, label: 'Algunos días' },
        ]}
        value={frequency}
        onChange={setFrequency}
        accessibilityLabel="Frecuencia"
      />
      {frequency === 'custom' ? (
        <View style={{ marginTop: spacing.md }}>
          <DaysPicker value={days} onChange={setDays} />
          {error && title.trim() ? (
            <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite" style={{ marginTop: 4 }}>
              {error}
            </AppText>
          ) : null}
        </View>
      ) : null}
      <FieldLabel>Recordatorio</FieldLabel>
      <TimeChips value={time} onChange={setTime} />
      {confirmDelete ? (
        <AppText variant="caption" tone="danger" style={{ marginTop: spacing.md }} accessibilityLiveRegion="polite">
          Se borrará la rutina y su historial de rachas.
        </AppText>
      ) : null}
    </BottomSheet>
  );
}
