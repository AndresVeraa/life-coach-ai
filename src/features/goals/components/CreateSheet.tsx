import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, BottomSheet, Button, SegmentedControl, UI_ICONS } from '@/shared/ui';
import { ACTIONS, CONCEPTS } from '@/shared/copy/vocabulary';
import { useTasksStore, type Category } from '@/features/tasks/tasks.store';
import { isRoutineDueOn } from '@/features/tasks/routines';
import { FieldLabel, TextField } from '@/features/home/components/formParts';
import { TimeChips } from '@/features/home/components/TimeChips';
import type { DateKey } from '@/shared/utils/date';
import { useGoalsStore } from '../goals.store';
import { frequencyLabel, presetDate } from '../goalsView';
import { AreaPicker, DaysPicker, TargetDatePicker } from './goalFormParts';

export type CreateKind = 'meta' | 'rutina';

/** Valores con los que abre la hoja (ideas rápidas, botón + de Hoy) */
export interface CreatePreset {
  kind: CreateKind;
  title?: string;
  area?: Category | null;
  frequency?: 'daily' | 'custom';
  reminderTime?: string | null;
  /** Abre directamente en el paso 2 (la idea ya trae el qué) */
  startAtStep2?: boolean;
}

interface Props {
  visible: boolean;
  preset: CreatePreset;
  today: DateKey;
  /** Hora cercana a ahora (HH:mm) para abrir el selector de hora */
  timeHint: string;
  onClose: () => void;
  onCreated: (kind: CreateKind, id: string) => void;
}

type StepNo = 1 | 2 | 3;

const KIND_OPTIONS = [
  { value: 'meta' as const, label: 'Meta grande' },
  { value: 'rutina' as const, label: 'Rutina diaria' },
];

/**
 * Creación en 3 pasos dentro de una sola hoja:
 * 1. ¿Qué quieres lograr?  2. ¿Para cuándo? / ¿Con qué frecuencia?  3. Primer paso para Hoy.
 */
export function CreateSheet({ visible, preset, today, timeHint, onClose, onCreated }: Props) {
  const { colors, spacing, radius } = useTheme();
  const [step, setStep] = useState<StepNo>(1);
  const [kind, setKind] = useState<CreateKind>(preset.kind);
  const [title, setTitle] = useState('');
  const [area, setArea] = useState<Category | null>(null);
  const [targetDate, setTargetDate] = useState<DateKey | null>(null);
  const [frequency, setFrequency] = useState<'daily' | 'custom'>('daily');
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const [time, setTime] = useState<string | null>(null);
  const [firstStep, setFirstStep] = useState('');
  const [firstStepTime, setFirstStepTime] = useState<string | null>(null);
  const [doneToday, setDoneToday] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cada apertura empieza limpia con los valores del preset
  useEffect(() => {
    if (!visible) return;
    setKind(preset.kind);
    setTitle(preset.title ?? '');
    setArea(preset.area ?? null);
    setTargetDate(presetDate(3, today));
    setFrequency(preset.frequency ?? 'daily');
    setDays([1, 3, 5]);
    setTime(preset.reminderTime ?? null);
    setFirstStep('');
    setFirstStepTime(null);
    setDoneToday(false);
    setError(null);
    setStep(preset.startAtStep2 && preset.title ? 2 : 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const isMeta = kind === 'meta';
  const dueToday = isRoutineDueOn({ frequency, repeatDays: days }, today);

  const next = () => {
    if (step === 1) {
      if (!title.trim()) {
        setError(isMeta ? 'Escribe qué quieres lograr.' : 'Escribe qué quieres repetir.');
        return;
      }
      setError(null);
      setStep(2);
    } else if (step === 2) {
      if (!isMeta && frequency === 'custom' && !days.length) {
        setError('Elige al menos un día.');
        return;
      }
      setError(null);
      setStep(3);
    }
  };

  const create = () => {
    if (isMeta) {
      const goals = useGoalsStore.getState();
      const goalId = goals.addGoal({ title, area, targetDate });
      if (!goalId) return;
      if (firstStep.trim()) {
        goals.addStep({ title: firstStep, goalId, scheduledDate: today, scheduledTime: firstStepTime });
      }
      onCreated('meta', goalId);
    } else {
      const tasks = useTasksStore.getState();
      const id = tasks.addTask({
        title: title.trim(),
        category: area ?? 'cuidado',
        frequency,
        repeatDays: frequency === 'custom' ? days : undefined,
        reminderTime: time ?? undefined,
      });
      if (doneToday && dueToday) tasks.setRoutineDone(id, true);
      onCreated('rutina', id);
    }
  };

  const sheetTitle =
    step === 1 ? '¿Qué quieres lograr?' : step === 2 ? (isMeta ? '¿Para cuándo?' : '¿Con qué frecuencia?') : 'Tu primer paso para Hoy';
  const newLabel = isMeta ? CONCEPTS.meta.newLabel : CONCEPTS.rutina.newLabel;

  const footer =
    step < 3 ? (
      <Button label={ACTIONS.next} icon={UI_ICONS.next} onPress={next} fullWidth size="lg" />
    ) : (
      <Button
        label={isMeta ? (firstStep.trim() ? 'Crear y poner en Hoy' : 'Crear meta') : 'Crear rutina'}
        icon={UI_ICONS.done}
        onPress={create}
        fullWidth
        size="lg"
      />
    );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onBack={step > 1 ? () => setStep((s) => (s - 1) as StepNo) : undefined}
      title={sheetTitle}
      subtitle={`${newLabel} · paso ${step} de 3`}
      footer={footer}
    >
      {/* Indicador de avance */}
      <View
        style={{ flexDirection: 'row', gap: 6, marginTop: spacing.xs }}
        accessible
        accessibilityLabel={`Paso ${step} de 3`}
      >
        {[1, 2, 3].map((n) => (
          <View
            key={n}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              backgroundColor: n <= step ? colors.brand.primary : colors.bg.surface3,
            }}
          />
        ))}
      </View>

      {step === 1 ? (
        <View>
          <FieldLabel>Es una…</FieldLabel>
          <SegmentedControl
            options={KIND_OPTIONS}
            value={kind}
            onChange={(k) => {
              setKind(k);
              setError(null);
            }}
            accessibilityLabel="Tipo"
          />
          <FieldLabel nativeID="createTitleLabel">
            {isMeta ? 'Lo que quieres lograr' : 'Lo que quieres repetir'}
          </FieldLabel>
          <TextField
            value={title}
            onChangeText={(t) => {
              setTitle(t);
              if (error) setError(null);
            }}
            placeholder={isMeta ? 'Ej: Aprender inglés para viajar' : 'Ej: Caminar 20 minutos'}
            accessibilityLabel={isMeta ? 'Lo que quieres lograr' : 'Lo que quieres repetir'}
            accessibilityLabelledBy="createTitleLabel"
            autoFocus
            returnKeyType="next"
            onSubmitEditing={next}
            error={error}
          />
          <FieldLabel>Área de vida (opcional)</FieldLabel>
          <AreaPicker value={area} onChange={setArea} />
        </View>
      ) : null}

      {step === 2 && isMeta ? (
        <View>
          <FieldLabel>Fecha objetivo</FieldLabel>
          <TargetDatePicker value={targetDate} onChange={setTargetDate} today={today} />
          <AppText variant="caption" tone="secondary" style={{ marginTop: spacing.md }}>
            Una fecha ayuda a avanzar; puedes cambiarla cuando quieras.
          </AppText>
        </View>
      ) : null}

      {step === 2 && !isMeta ? (
        <View>
          <FieldLabel>Se repite</FieldLabel>
          <SegmentedControl
            options={[
              { value: 'daily' as const, label: 'Todos los días' },
              { value: 'custom' as const, label: 'Algunos días' },
            ]}
            value={frequency}
            onChange={(f) => {
              setFrequency(f);
              setError(null);
            }}
            accessibilityLabel="Frecuencia"
          />
          {frequency === 'custom' ? (
            <View style={{ marginTop: spacing.md }}>
              <DaysPicker
                value={days}
                onChange={(d) => {
                  setDays(d);
                  if (error) setError(null);
                }}
              />
              {error ? (
                <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite" style={{ marginTop: 4 }}>
                  {error}
                </AppText>
              ) : null}
            </View>
          ) : null}
          <FieldLabel>¿A qué hora te lo recordamos? (opcional)</FieldLabel>
          <TimeChips value={time} onChange={setTime} scrollToHint={timeHint} />
        </View>
      ) : null}

      {step === 3 && isMeta ? (
        <View>
          <AppText variant="body" tone="secondary" style={{ marginTop: spacing.md }}>
            Algo pequeño que puedas hacer hoy para empezar con «{title.trim()}».
          </AppText>
          <FieldLabel nativeID="firstStepLabel">Primer paso (opcional)</FieldLabel>
          <TextField
            value={firstStep}
            onChangeText={setFirstStep}
            placeholder="Ej: Buscar 3 cursos en línea"
            accessibilityLabel="Primer paso para hoy"
            accessibilityLabelledBy="firstStepLabel"
            autoFocus
            returnKeyType="done"
          />
          {firstStep.trim() ? (
            <>
              <FieldLabel>¿A qué hora? (opcional)</FieldLabel>
              <TimeChips value={firstStepTime} onChange={setFirstStepTime} scrollToHint={timeHint} />
            </>
          ) : null}
        </View>
      ) : null}

      {step === 3 && !isMeta ? (
        <View style={{ gap: spacing.md, marginTop: spacing.md }}>
          <View style={{ padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bg.surface2, gap: 4 }}>
            <AppText variant="bodyStrong">{title.trim()}</AppText>
            <AppText variant="body" tone="secondary">
              {`${frequencyLabel(frequency, days)}${time ? ` · a las ${time}` : ''}`}
            </AppText>
            <AppText variant="caption" tone="secondary">
              {dueToday ? 'Aparecerá en Hoy desde hoy mismo.' : 'Hoy no le toca: la verás en Hoy el día que corresponda.'}
            </AppText>
          </View>
          {dueToday ? (
            <Pressable
              onPress={() => setDoneToday((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: doneToday }}
              accessibilityLabel="Ya la hice hoy"
              style={{
                minHeight: 56,
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                paddingHorizontal: spacing.md,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: doneToday ? colors.success.DEFAULT : colors.border.default,
                backgroundColor: doneToday ? colors.success.soft : 'transparent',
              }}
            >
              <Ionicons
                name={doneToday ? 'checkbox' : 'square-outline'}
                size={26}
                color={doneToday ? colors.success.text : colors.text.secondary}
              />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">Ya la hice hoy</AppText>
                <AppText variant="caption" tone="secondary">
                  Tu racha empieza hoy con 1 día.
                </AppText>
              </View>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </BottomSheet>
  );
}
