const mockScheduleEnd = jest.fn(async () => undefined);
const mockCancelEnd = jest.fn(async () => undefined);
jest.mock('@/services/notifications/notificationService', () => ({
  scheduleFocusEndNotice: (...a: unknown[]) => (mockScheduleEnd as jest.Mock)(...a),
  cancelFocusEndNotice: (...a: unknown[]) => (mockCancelEnd as jest.Mock)(...a),
  scheduleTaskReminder: jest.fn(async () => null),
  cancelTaskReminder: jest.fn(async () => undefined),
}));

import {
  defaultPlannedMin,
  focusCategory,
  focusClock,
  focusEntryFor,
  formatClock,
  formatDuration,
  pauseSession,
  resumeSession,
  sessionEndsAt,
  startSession,
} from '../focusSession';
import { useFocusSessionStore } from '../focusSession.store';
import { completeFocusTarget, isFocusTargetDone } from '../focusCompletion';
import { focusTargetFromItem, type FocusTarget } from '../focus.types';
import { useAuditStore } from '@/features/audit/audit.store';
import { useGoalsStore } from '@/features/goals/goals.store';
import { useScheduleStore } from '@/store/schedule.store';
import { useTasksStore, type Task } from '@/features/tasks/tasks.store';
import { todayKey } from '@/shared/utils/date';
import type { DayItem } from '@/features/home/dayAgenda';

const MIN = 60_000;
const T0 = new Date(2026, 11, 10, 9, 0, 0).getTime();
const step: FocusTarget = { kind: 'step', id: 's1', title: 'Leer capítulo 3', goalId: 'g1', goalTitle: 'Inglés', plannedMin: 25 };

describe('reloj de la sesión (marcas de tiempo reales)', () => {
  it('cuenta hacia atrás con la duración planeada y se detiene al cumplirse', () => {
    const s = startSession('x', step, 25, '2026-12-10', T0);
    expect(focusClock(s, T0).remainingMs).toBe(25 * MIN);
    // 10 min con la pantalla bloqueada: el reloj se pone al día al volver
    expect(focusClock(s, T0 + 10 * MIN)).toMatchObject({ elapsedMs: 10 * MIN, remainingMs: 15 * MIN, finished: false, paused: false });
    expect(focusClock(s, T0 + 40 * MIN)).toMatchObject({ elapsedMs: 25 * MIN, remainingMs: 0, finished: true, paused: true });
    expect(sessionEndsAt(s)).toBe(T0 + 25 * MIN);
  });

  it('la pausa congela el tiempo y al reanudar sigue desde ahí', () => {
    let s = startSession('x', step, 25, '2026-12-10', T0);
    s = pauseSession(s, T0 + 5 * MIN);
    expect(focusClock(s, T0 + 60 * MIN)).toMatchObject({ elapsedMs: 5 * MIN, paused: true });
    expect(sessionEndsAt(s)).toBeNull();
    s = resumeSession(s, T0 + 60 * MIN);
    expect(focusClock(s, T0 + 62 * MIN).elapsedMs).toBe(7 * MIN);
    expect(sessionEndsAt(s)).toBe(T0 + 60 * MIN + 20 * MIN);
  });

  it('Libre cuenta hacia arriba sin límite', () => {
    const s = startSession('x', step, null, '2026-12-10', T0);
    expect(focusClock(s, T0 + 300 * MIN)).toMatchObject({ elapsedMs: 300 * MIN, remainingMs: null, finished: false });
    expect(sessionEndsAt(s)).toBeNull();
  });

  it('no se reanuda una sesión cumplida', () => {
    const s = pauseSession(startSession('x', step, 15, '2026-12-10', T0), T0 + 20 * MIN);
    expect(resumeSession(s, T0 + 21 * MIN)).toBe(s);
  });
});

describe('duración por defecto', () => {
  it('usa la de la actividad si es razonable; si no, hay que elegir', () => {
    expect(defaultPlannedMin({ plannedMin: 30 })).toBe(30);
    expect(defaultPlannedMin({ plannedMin: null })).toBeUndefined();
    expect(defaultPlannedMin({})).toBeUndefined();
    expect(defaultPlannedMin({ plannedMin: 0 })).toBeUndefined();
    expect(defaultPlannedMin({ plannedMin: 600 })).toBeUndefined();
  });

  it('los 30 min de dibujo de un paso sin duración no cuentan como duración', () => {
    const item: DayItem = { key: 'step:a', kind: 'step', id: 'a', title: 'A', startMin: 600, endMin: 630, durationMin: null, done: false, completable: true };
    expect(focusTargetFromItem(item).plannedMin).toBeNull();
    const block: DayItem = { key: 'block:b', kind: 'block', id: 'b', title: 'B', startMin: 600, endMin: 690, done: false, completable: true };
    expect(focusTargetFromItem(block, '2026-12-10')).toMatchObject({ plannedMin: 90, dateKey: '2026-12-10' });
  });
});

describe('registro en el historial de enfoque', () => {
  it('guarda minutos completos con la meta y el paso', () => {
    const s = startSession('x', step, 25, '2026-12-10', T0);
    expect(focusEntryFor(s, T0 + 12.5 * MIN)).toEqual({
      timestamp: T0 + 12.5 * MIN,
      type: 'focus',
      durationMinutes: 12,
      category: 'Metas',
      note: 'Leer capítulo 3',
      goalId: 'g1',
      stepId: 's1',
    });
  });

  it('menos de 1 minuto no se guarda', () => {
    const s = startSession('x', step, 25, '2026-12-10', T0);
    expect(focusEntryFor(s, T0 + 59_000)).toBeNull();
  });

  it('categoría según la actividad', () => {
    expect(focusCategory({ kind: 'class', goalId: null })).toBe('Estudio');
    expect(focusCategory({ kind: 'routine' })).toBe('Rutina');
    expect(focusCategory({ kind: 'block' })).toBe('Trabajo');
  });

  it('formatos', () => {
    expect(formatClock(25 * MIN, true)).toBe('25:00');
    expect(formatClock(24 * MIN + 59_400, true)).toBe('25:00');
    expect(formatClock(61 * MIN + 5000)).toBe('1:01:05');
    expect(formatClock(59_999)).toBe('0:59');
    expect(formatDuration(25)).toBe('25 min');
    expect(formatDuration(90)).toBe('1 h 30 min');
    expect(formatDuration(60)).toBe('1 h');
  });
});

describe('tienda de la sesión', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(T0);
    useFocusSessionStore.setState({ session: null });
    useAuditStore.setState({ entries: [] });
    mockScheduleEnd.mockClear();
    mockCancelEnd.mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it('programa el aviso de fin, lo cancela en pausa y guarda al terminar', () => {
    useFocusSessionStore.getState().start(step, 25, '2026-12-10');
    expect(mockScheduleEnd).toHaveBeenLastCalledWith(new Date(T0 + 25 * MIN), 'Leer capítulo 3');
    jest.setSystemTime(T0 + 10 * MIN);
    useFocusSessionStore.getState().pause();
    expect(mockCancelEnd).toHaveBeenCalled();
    jest.setSystemTime(T0 + 30 * MIN);
    useFocusSessionStore.getState().resume();
    expect(mockScheduleEnd).toHaveBeenLastCalledWith(new Date(T0 + 45 * MIN), 'Leer capítulo 3');
    jest.setSystemTime(T0 + 35 * MIN);
    const r = useFocusSessionStore.getState().finish();
    expect(r).toMatchObject({ minutes: 15, saved: true, dateKey: '2026-12-10' });
    expect(useFocusSessionStore.getState().session).toBeNull();
    const [entry] = useAuditStore.getState().entries;
    expect(entry).toMatchObject({ type: 'focus', durationMinutes: 15, goalId: 'g1', stepId: 's1' });
    expect(useAuditStore.getState().getStats('day').focusTime).toBe(15);
  });

  it('empezar otra actividad guarda primero la sesión abierta', () => {
    useFocusSessionStore.getState().start(step, 25, '2026-12-10');
    jest.setSystemTime(T0 + 5 * MIN);
    useFocusSessionStore.getState().start({ kind: 'block', id: 'b1', title: 'Física' }, null, '2026-12-10');
    expect(useAuditStore.getState().entries).toHaveLength(1);
    expect(useFocusSessionStore.getState().session?.target.id).toBe('b1');
  });

  it('salir sin guardar no deja registro', () => {
    useFocusSessionStore.getState().start(step, 25, '2026-12-10');
    jest.setSystemTime(T0 + 5 * MIN);
    useFocusSessionStore.getState().discard();
    expect(useAuditStore.getState().entries).toHaveLength(0);
    expect(useFocusSessionStore.getState().session).toBeNull();
  });
});

describe('cierre conectado: marcar la actividad como lista', () => {
  beforeEach(() => {
    useGoalsStore.setState({ goals: [], steps: [] });
    useScheduleStore.setState({ blocks: [] });
    useTasksStore.setState({ tasks: [] });
  });

  it('marca un paso pendiente y no lo desmarca si ya estaba listo', () => {
    const id = useGoalsStore.getState().addStep({ title: 'Leer', scheduledDate: '2026-12-10' });
    const t = { kind: 'step' as const, id: id! };
    expect(isFocusTargetDone(t, '2026-12-10')).toBe(false);
    expect(completeFocusTarget(t, '2026-12-10')).toBe(true);
    expect(isFocusTargetDone(t, '2026-12-10')).toBe(true);
    expect(completeFocusTarget(t, '2026-12-10')).toBe(false);
    expect(isFocusTargetDone(t, '2026-12-10')).toBe(true);
  });

  it('marca un compromiso solo en ese día', () => {
    const id = useScheduleStore.getState().addBlock({
      title: 'Física', date: '2026-12-10', repeatsWeekly: true, startHour: 9, duration: 1, color: '#fff', type: 'class',
    });
    expect(completeFocusTarget({ kind: 'block', id }, '2026-12-10')).toBe(true);
    expect(useScheduleStore.getState().blocks[0].completedDates).toEqual(['2026-12-10']);
    expect(isFocusTargetDone({ kind: 'block', id }, '2026-12-17')).toBe(false);
  });

  it('las rutinas solo se marcan hoy; las clases no se marcan aquí', () => {
    useTasksStore.setState({
      tasks: [{ id: 'r1', title: 'Agua', completed: false, priority: 'normal', tag: 'personal', category: 'hidratacion', createdAt: 0, frequency: 'daily' }] as Task[],
    });
    expect(isFocusTargetDone({ kind: 'routine', id: 'r1' }, '2020-01-01')).toBeNull();
    expect(completeFocusTarget({ kind: 'routine', id: 'r1' }, todayKey())).toBe(true);
    expect(useTasksStore.getState().tasks[0].completed).toBe(true);
    expect(isFocusTargetDone({ kind: 'class', id: 'c1' }, todayKey())).toBeNull();
  });
});
