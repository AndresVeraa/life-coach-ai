import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, Button, type IconName } from '@/shared/ui';
import { ChoiceChip, FieldLabel, TextField } from '@/features/home/components/formParts';
import { TimeChips } from '@/features/home/components/TimeChips';
import { useGoalsStore } from '@/features/goals/goals.store';
import { useTasksStore } from '@/features/tasks/tasks.store';
import { useScheduleStore } from '@/store/schedule.store';
import { useHealthStore } from '@/features/health/health.store';
import { useAuthStore } from '@/features/auth/auth.store';
import { usePreferencesStore, shouldShowOnboarding } from './preferences.store';
import { applyOnboarding, type OnboardingAnswers } from './onboarding';

const GOAL_IDEAS = ['Hacer más ejercicio', 'Aprobar el semestre', 'Ahorrar dinero', 'Dormir mejor', 'Aprender algo nuevo'];

/** ¿Mostrar la bienvenida? Espera a que los datos guardados se hayan cargado. */
export function useOnboardingGate(): boolean {
  const stores = [usePreferencesStore, useGoalsStore, useTasksStore, useScheduleStore] as const;
  const [hydrated, setHydrated] = useState(() => stores.every((st) => st.persist.hasHydrated()));
  useEffect(() => {
    if (hydrated) return;
    const check = () => {
      if (stores.every((st) => st.persist.hasHydrated())) setHydrated(true);
    };
    const unsubs = stores.map((st) => st.persist.onFinishHydration(check));
    check();
    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const onboardingDone = usePreferencesStore((st) => st.onboardingDone);
  const createdAt = useAuthStore((st) => st.user?.created_at);
  // Tres hooks siempre en el mismo orden (nada de || entre hooks)
  const hasGoals = useGoalsStore((st) => st.goals.length > 0);
  const hasTasks = useTasksStore((st) => st.tasks.length > 0);
  const hasBlocks = useScheduleStore((st) => st.blocks.length > 0);
  const hasData = hasGoals || hasTasks || hasBlocks;
  return hydrated && shouldShowOnboarding({ onboardingDone, accountCreatedAt: createdAt, hasData });
}

/**
 * Bienvenida de 3 preguntas para cuentas nuevas (fase 6):
 * 1) meta principal y primer paso, 2) horario del día, 3) ¿estudias?
 */
export function OnboardingScreen() {
  const { colors, spacing, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const health = useHealthStore.getState();
  const [step, setStep] = useState(1);
  const [a, setA] = useState<OnboardingAnswers>({
    goalTitle: '',
    firstStep: '',
    wake: health.targetWakeTime || '06:30',
    bed: health.targetBedTime || '22:30',
    studies: null,
  });
  const set = (patch: Partial<OnboardingAnswers>) => setA((prev) => ({ ...prev, ...patch }));

  const next = () => (step < 3 ? setStep(step + 1) : applyOnboarding(a, 3));
  // "Saltar por ahora": se guarda lo que ya respondió (las preguntas anteriores)
  const skip = () => applyOnboarding(a, step - 1);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg.base }} behavior="padding">
      <View style={{ paddingTop: insets.top + spacing.sm, paddingHorizontal: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText variant="label" tone="secondary">{`Pregunta ${step} de 3`}</AppText>
          <Pressable
            onPress={skip}
            accessibilityRole="button"
            accessibilityLabel="Saltar por ahora"
            accessibilityHint="Puedes cambiar todo después desde Yo y Metas"
            style={{ minHeight: 48, minWidth: 48, justifyContent: 'center', paddingHorizontal: spacing.sm }}
          >
            <AppText variant="label" tone="secondary">
              Saltar por ahora
            </AppText>
          </Pressable>
        </View>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Pregunta ${step} de 3`}
          accessibilityValue={{ min: 1, max: 3, now: step }}
          style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs }}
        >
          {[1, 2, 3].map((i) => (
            <View
              key={i}
              style={{ flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: i <= step ? colors.brand.primary : colors.bg.surface3 }}
            />
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl }} keyboardShouldPersistTaps="handled">
        {step === 1 && (
          <>
            <AppText variant="h2" accessibilityRole="header">
              ¿Cuál es tu meta principal en este momento?
            </AppText>
            <AppText variant="body" tone="secondary" style={{ marginTop: spacing.xs }}>
              La guardamos en Metas y ponemos su primer paso en tu día de hoy.
            </AppText>
            <FieldLabel nativeID="obGoal">Tu meta</FieldLabel>
            <TextField
              value={a.goalTitle}
              onChangeText={(t) => set({ goalTitle: t })}
              placeholder="Por ejemplo: correr 5 km"
              accessibilityLabel="Tu meta principal"
              accessibilityLabelledBy="obGoal"
              returnKeyType="next"
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md }} accessibilityRole="radiogroup">
              {GOAL_IDEAS.map((idea) => (
                <ChoiceChip key={idea} label={idea} selected={a.goalTitle === idea} onPress={() => set({ goalTitle: idea })} />
              ))}
            </View>
            <FieldLabel nativeID="obStep">Un primer paso pequeño para hoy (opcional)</FieldLabel>
            <TextField
              value={a.firstStep}
              onChangeText={(t) => set({ firstStep: t })}
              placeholder="Por ejemplo: caminar 15 minutos"
              accessibilityLabel="Primer paso para hoy"
              accessibilityLabelledBy="obStep"
              editable={!!a.goalTitle.trim()}
            />
          </>
        )}

        {step === 2 && (
          <>
            <AppText variant="h2" accessibilityRole="header">
              ¿A qué hora empieza y termina tu día normalmente?
            </AppText>
            <AppText variant="body" tone="secondary" style={{ marginTop: spacing.xs }}>
              Así Hoy muestra solo tus horas despierto y Descanso y sueño te ayuda con tu horario.
            </AppText>
            <FieldLabel>Me despierto a las</FieldLabel>
            <TimeChips value={a.wake} onChange={(t) => t && set({ wake: t })} allowNone={false} />
            <FieldLabel>Me duermo a las</FieldLabel>
            <TimeChips value={a.bed} onChange={(t) => t && set({ bed: t })} allowNone={false} />
          </>
        )}

        {step === 3 && (
          <>
            <AppText variant="h2" accessibilityRole="header">
              ¿Actualmente estudias?
            </AppText>
            <AppText variant="body" tone="secondary" style={{ marginTop: spacing.xs, marginBottom: spacing.md }}>
              Si estudias, activamos el Modo Estudiante: horario de clases y avisos de exámenes.
            </AppText>
            <View accessibilityRole="radiogroup" style={{ gap: spacing.md }}>
              <BigChoice
                icon="school-outline"
                title="Sí, estudio"
                hint="Ver Universidad y avisos de exámenes"
                selected={a.studies === true}
                onPress={() => set({ studies: true })}
              />
              <BigChoice
                icon="briefcase-outline"
                title="No por ahora"
                hint="Puedes activarlo después en Yo"
                selected={a.studies === false}
                onPress={() => set({ studies: false })}
              />
            </View>
          </>
        )}
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          gap: spacing.sm,
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.sm,
          paddingBottom: insets.bottom + spacing.md,
          borderTopWidth: 1,
          borderTopColor: colors.border.subtle,
          backgroundColor: colors.bg.surface1,
        }}
      >
        {step > 1 ? <Button label="Atrás" variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
        <Button
          label={step < 3 ? 'Siguiente' : 'Empezar'}
          onPress={next}
          disabled={step === 3 && a.studies === null}
          accessibilityHint={step === 3 && a.studies === null ? 'Elige una opción para terminar' : undefined}
          style={{ flex: 2 }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function BigChoice({
  icon,
  title,
  hint,
  selected,
  onPress,
}: {
  icon: IconName;
  title: string;
  hint: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={title}
      accessibilityHint={hint}
      style={{
        minHeight: 72,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.lg,
        borderRadius: radius.lg,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? colors.brand.primary : colors.border.default,
        backgroundColor: selected ? colors.brand.primarySoft : colors.bg.surface1,
      }}
    >
      <Ionicons name={icon} size={28} color={selected ? colors.brand.primary : colors.text.secondary} />
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="caption" tone="secondary">
          {hint}
        </AppText>
      </View>
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={24}
        color={selected ? colors.brand.primary : colors.text.tertiary}
      />
    </Pressable>
  );
}
