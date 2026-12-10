import React, { useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, Button } from '@/shared/ui';
import { ACTIONS } from '@/shared/copy/vocabulary';
import { SCHEDULE_COLORS, useScheduleStore, type ScheduleBlock } from '@/store/schedule.store';
import { TimeChips } from './TimeChips';
import { ChoiceChip, FieldLabel, TextField } from './formParts';

const TYPES: { value: ScheduleBlock['type']; label: string }[] = [
  { value: 'class', label: 'Clase' },
  { value: 'work', label: 'Trabajo' },
  { value: 'other', label: 'Otro' },
];

/** Duraciones rápidas (min) */
const DURATIONS = [30, 60, 90, 120, 180];
const durationLabel = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`);

interface Props {
  dateKey: string;
  /** Hora inicial propuesta (HH:mm) */
  startHint: string;
  onDone: () => void;
}

/** Compromiso nuevo con hora fija: qué, tipo, hora, duración y si se repite. */
export function CommitmentForm({ dateKey, startHint, onDone }: Props) {
  const { colors, spacing } = useTheme();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ScheduleBlock['type']>('other');
  const [time, setTime] = useState<string | null>(startHint);
  const [duration, setDuration] = useState(60);
  const [repeats, setRepeats] = useState(false);
  const [error, setError] = useState<{ field: 'title' | 'time'; message: string } | null>(null);

  const save = () => {
    if (!title.trim()) {
      setError({ field: 'title', message: 'Escribe qué compromiso es.' });
      return;
    }
    if (!time) {
      setError({ field: 'time', message: 'Elige a qué hora empieza.' });
      return;
    }
    const [h, m] = time.split(':').map(Number);
    const startHour = h + m / 60;
    const { addBlock, blocks } = useScheduleStore.getState();
    addBlock({
      title: title.trim(),
      date: dateKey,
      repeatsWeekly: repeats,
      startHour,
      // Que no pase de medianoche
      duration: Math.min(duration / 60, 24 - startHour),
      color: SCHEDULE_COLORS[blocks.length % SCHEDULE_COLORS.length],
      type,
    });
    onDone();
  };

  return (
    <View>
      <FieldLabel nativeID="commitmentTitleLabel" first>
        ¿Qué compromiso es?
      </FieldLabel>
      <TextField
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          if (error?.field === 'title') setError(null);
        }}
        placeholder="Ej: Cita médica"
        accessibilityLabel="¿Qué compromiso es?"
        accessibilityLabelledBy="commitmentTitleLabel"
        autoFocus
        returnKeyType="done"
        error={error?.field === 'title' ? error.message : null}
      />

      <FieldLabel>Tipo</FieldLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {TYPES.map((t) => (
          <ChoiceChip key={t.value} label={t.label} selected={t.value === type} onPress={() => setType(t.value)} />
        ))}
      </View>

      <FieldLabel>¿A qué hora empieza?</FieldLabel>
      <TimeChips
        value={time}
        onChange={(t) => {
          setTime(t);
          if (error?.field === 'time') setError(null);
        }}
        scrollToHint={startHint}
        allowNone={false}
      />
      {error?.field === 'time' ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite" style={{ marginTop: 4 }}>
          {error.message}
        </AppText>
      ) : null}

      <FieldLabel>¿Cuánto dura?</FieldLabel>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {DURATIONS.map((d) => (
          <ChoiceChip
            key={d}
            label={durationLabel(d)}
            accessibilityLabel={`${d} minutos`}
            selected={d === duration}
            onPress={() => setDuration(d)}
          />
        ))}
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          minHeight: 48,
          marginTop: spacing.lg,
        }}
      >
        <AppText variant="bodyMedium" style={{ flex: 1 }} nativeID="commitmentRepeatsLabel">
          {ACTIONS.repeatsWeekly}
        </AppText>
        <Switch
          value={repeats}
          onValueChange={setRepeats}
          accessibilityLabel={ACTIONS.repeatsWeekly}
          accessibilityLabelledBy="commitmentRepeatsLabel"
          trackColor={{ false: colors.text.tertiary, true: colors.brand.primary }}
          thumbColor={colors.white}
        />
      </View>

      <Button label={ACTIONS.save} fullWidth onPress={save} style={{ marginTop: spacing.xl }} />
    </View>
  );
}
