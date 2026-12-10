/**
 * Respuestas de la bienvenida de 3 preguntas (fase 6) y cómo se guardan.
 */
import { useGoalsStore } from '@/features/goals/goals.store';
import { useHealthStore } from '@/features/health/health.store';
import { todayKey } from '@/shared/utils/date';
import { usePreferencesStore } from './preferences.store';

export interface OnboardingAnswers {
  goalTitle: string;
  firstStep: string;
  wake: string;
  bed: string;
  studies: boolean | null;
}

/**
 * Aplica las respuestas hasta la pregunta `upTo` (1–3): crea la meta y su
 * primer paso para hoy, guarda despertar/dormir (Salud y Hoy) y el Modo
 * Estudiante. Al saltar se guarda lo ya respondido.
 */
export function applyOnboarding(a: OnboardingAnswers, upTo: number) {
  if (upTo >= 1 && a.goalTitle.trim()) {
    const goals = useGoalsStore.getState();
    const goalId = goals.addGoal({ title: a.goalTitle });
    if (goalId && a.firstStep.trim()) goals.addStep({ title: a.firstStep, goalId, scheduledDate: todayKey() });
  }
  if (upTo >= 2) useHealthStore.getState().setTargets(a.wake, a.bed);
  if (upTo >= 3 && a.studies !== null) usePreferencesStore.getState().setStudentMode(a.studies);
  usePreferencesStore.getState().completeOnboarding();
}
