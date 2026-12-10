jest.mock('@/services/notifications/notificationService', () => ({
  scheduleTaskReminder: jest.fn(async () => null),
  cancelTaskReminder: jest.fn(async () => undefined),
}));

import { useGoalsStore } from '@/features/goals/goals.store';
import { useHealthStore } from '@/features/health/health.store';
import { todayKey } from '@/shared/utils/date';
import { shouldShowOnboarding, usePreferencesStore, NEW_ACCOUNT_DAYS } from '../preferences.store';
import { applyOnboarding } from '../onboarding';
import { focusLabel, hoursLabel, weekSummary } from '../yoSummary';

const THU = '2026-12-10'; // lunes de esa semana: 2026-12-07
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

describe('resumen de la semana en Yo', () => {
  it('suma el enfoque y los pasos logrados desde el lunes, y promedia el sueño de 7 noches', () => {
    const s = weekSummary({
      today: THU,
      entries: [
        { type: 'focus', timestamp: at(2026, 12, 7, 9), durationMinutes: 25 },
        { type: 'focus', timestamp: at(2026, 12, 10), durationMinutes: 45 },
        { type: 'distraction', timestamp: at(2026, 12, 10), durationMinutes: 30 },
        { type: 'focus', timestamp: at(2026, 12, 6, 23), durationMinutes: 60 }, // domingo anterior
      ],
      steps: [
        { done: true, doneAt: at(2026, 12, 8) },
        { done: true, doneAt: at(2026, 12, 1) },
        { done: false, doneAt: null },
      ],
      sleepRecords: [
        { date: '2026-12-10', duration: 7 },
        { date: '2026-12-05', duration: 8 },
        { date: '2026-12-03', duration: 5 }, // fuera de las 7 noches
        { date: '2026-12-09', duration: 0 },
      ],
    });
    expect(s).toEqual({ focusMinutes: 70, stepsDone: 1, sleepAvgHours: 7.5, sleepNights: 2 });
  });

  it('sin registros de sueño el promedio es null', () => {
    expect(weekSummary({ today: THU, entries: [], steps: [], sleepRecords: [] }).sleepAvgHours).toBeNull();
  });

  it('etiquetas de tiempo', () => {
    expect(focusLabel(45)).toBe('45 min');
    expect(focusLabel(60)).toBe('1 h');
    expect(focusLabel(95)).toBe('1 h 35 min');
    expect(hoursLabel(7.5)).toBe('7 h 30 min');
  });
});

describe('bienvenida de 3 preguntas', () => {
  const now = Date.parse('2026-12-10T15:00:00Z');

  it('solo en cuentas recién creadas, sin datos y sin haberla respondido', () => {
    const base = { onboardingDone: false, accountCreatedAt: '2026-12-10T14:00:00Z', hasData: false, now };
    expect(shouldShowOnboarding(base)).toBe(true);
    expect(shouldShowOnboarding({ ...base, onboardingDone: true })).toBe(false);
    expect(shouldShowOnboarding({ ...base, hasData: true })).toBe(false);
    expect(shouldShowOnboarding({ ...base, accountCreatedAt: new Date(now - (NEW_ACCOUNT_DAYS + 1) * 86_400_000).toISOString() })).toBe(false);
    expect(shouldShowOnboarding({ ...base, accountCreatedAt: null })).toBe(false);
    expect(shouldShowOnboarding({ ...base, accountCreatedAt: 'no es fecha' })).toBe(false);
  });

  beforeEach(() => {
    useGoalsStore.setState({ goals: [], steps: [] });
    usePreferencesStore.setState({ studentMode: true, onboardingDone: false });
    useHealthStore.getState().setTargets('06:00', '22:00');
  });

  const answers = { goalTitle: 'Correr 5 km', firstStep: 'Caminar 15 minutos', wake: '07:00', bed: '23:00', studies: false };

  it('al terminar crea la meta con su primer paso para hoy, el horario y el Modo Estudiante', () => {
    applyOnboarding(answers, 3);
    const { goals, steps } = useGoalsStore.getState();
    expect(goals.map((g) => g.title)).toEqual(['Correr 5 km']);
    expect(steps[0]).toMatchObject({ title: 'Caminar 15 minutos', goalId: goals[0].id, scheduledDate: todayKey() });
    expect(useHealthStore.getState()).toMatchObject({ targetWakeTime: '07:00', targetBedTime: '23:00' });
    expect(usePreferencesStore.getState()).toMatchObject({ studentMode: false, onboardingDone: true });
  });

  it('"Saltar por ahora" en la pregunta 2 guarda solo la meta y no toca lo demás', () => {
    applyOnboarding(answers, 1);
    expect(useGoalsStore.getState().goals).toHaveLength(1);
    expect(useHealthStore.getState().targetWakeTime).toBe('06:00');
    expect(usePreferencesStore.getState()).toMatchObject({ studentMode: true, onboardingDone: true });
  });

  it('saltar desde la primera pregunta no crea nada; sin primer paso no hay paso', () => {
    applyOnboarding(answers, 0);
    expect(useGoalsStore.getState().goals).toEqual([]);
    applyOnboarding({ ...answers, firstStep: '  ' }, 1);
    expect(useGoalsStore.getState().steps).toEqual([]);
  });
});
