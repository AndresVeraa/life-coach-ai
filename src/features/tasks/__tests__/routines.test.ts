jest.mock('@/services/notifications/notificationService', () => ({
  scheduleTaskReminder: jest.fn(async () => null),
  cancelTaskReminder: jest.fn(async () => undefined),
}));

import { MAX_COMPLETIONS, routineStreak, setCompletion } from '../routines';
import { migrateTasksState, useTasksStore, type Task } from '../tasks.store';
import { addDaysToKey, parseDateKey, todayKey } from '@/shared/utils/date';

const THU = '2026-12-10';
const created = parseDateKey('2026-11-01').getTime();

describe('routineStreak', () => {
  it('cuenta días seguidos; hoy sin hacer no corta la racha', () => {
    const r = { frequency: 'daily' as const, createdAt: created, completions: ['2026-12-07', '2026-12-08', '2026-12-09'] };
    expect(routineStreak(r, THU)).toBe(3);
    expect(routineStreak({ ...r, completions: [...r.completions, THU] }, THU)).toBe(4);
  });

  it('un día sin hacer corta la racha', () => {
    const r = { frequency: 'daily' as const, createdAt: created, completions: ['2026-12-06', '2026-12-08', '2026-12-09'] };
    expect(routineStreak(r, THU)).toBe(2);
  });

  it('personalizada: los días que no le tocan no cortan', () => {
    // lunes (1) y jueves (4)
    const r = { frequency: 'custom' as const, repeatDays: [1, 4], createdAt: created, completions: ['2026-12-03', '2026-12-07', THU] };
    expect(routineStreak(r, THU)).toBe(3);
  });

  it('no cuenta antes de crearse ni para tareas de una vez', () => {
    const r = { frequency: 'daily' as const, createdAt: parseDateKey('2026-12-09').getTime(), completions: ['2026-12-09'] };
    expect(routineStreak(r, THU)).toBe(1);
    expect(routineStreak({ frequency: 'once', createdAt: created, completions: [THU] }, THU)).toBe(0);
  });
});

describe('setCompletion', () => {
  it('añade y quita sin repetidos y acota el historial', () => {
    expect(setCompletion(['2026-12-09'], THU, true)).toEqual(['2026-12-09', THU]);
    expect(setCompletion([THU], THU, true)).toEqual([THU]);
    expect(setCompletion([THU], THU, false)).toEqual([]);
    const many = Array.from({ length: MAX_COMPLETIONS + 5 }, (_, i) => addDaysToKey('2025-01-01', i));
    const out = setCompletion(many, THU, true);
    expect(out).toHaveLength(MAX_COMPLETIONS);
    expect(out[out.length - 1]).toBe(THU);
  });
});

describe('migración de tareas v1 → v2', () => {
  it('las rutinas arrancan su historial con el último día cumplido', () => {
    const base = { priority: 'normal', tag: 'personal', category: 'mente', createdAt: created } as const;
    const tasks = [
      { ...base, id: 'r', title: 'Leer', completed: true, frequency: 'daily', lastCompletedDate: parseDateKey('2026-12-09').getTime() + 3600_000 },
      { ...base, id: 't', title: 'Pagar', completed: true, frequency: 'once', lastCompletedDate: Date.now() },
      { ...base, id: 'n', title: 'Agua', completed: false, frequency: 'daily' },
    ] as Task[];
    const out = migrateTasksState({ tasks }, 1) as { tasks: Task[] };
    expect(out.tasks[0].completions).toEqual(['2026-12-09']);
    expect(out.tasks[1].completions).toBeUndefined();
    expect(out.tasks[2].completions).toBeUndefined();
  });
});

describe('setRoutineDone', () => {
  beforeEach(() => useTasksStore.setState({ tasks: [] }));

  it('marca hoy aunque `completed` haya quedado en true de ayer, y desmarca', () => {
    const id = useTasksStore.getState().addTask({ title: 'Leer', frequency: 'daily' });
    // Estado viejo: completed de ayer sin reinicio diario
    useTasksStore.setState((s) => ({ tasks: s.tasks.map((t) => ({ ...t, completed: true })) }));
    useTasksStore.getState().setRoutineDone(id, true);
    const t = useTasksStore.getState().tasks[0];
    expect(t.completions).toEqual([todayKey()]);
    expect(t.completed).toBe(true);
    useTasksStore.getState().setRoutineDone(id, false);
    expect(useTasksStore.getState().tasks[0].completions).toEqual([]);
    expect(useTasksStore.getState().tasks[0].completed).toBe(false);
  });

  it('un día pasado solo toca el historial', () => {
    const id = useTasksStore.getState().addTask({ title: 'Leer', frequency: 'daily' });
    const ayer = addDaysToKey(todayKey(), -1);
    useTasksStore.getState().setRoutineDone(id, true, ayer);
    expect(useTasksStore.getState().tasks[0].completions).toEqual([ayer]);
    expect(useTasksStore.getState().tasks[0].completed).toBe(false);
  });

  it('no hace nada con tareas de una sola vez', () => {
    const id = useTasksStore.getState().addTask({ title: 'Banco', frequency: 'once' });
    useTasksStore.getState().setRoutineDone(id, true);
    expect(useTasksStore.getState().tasks[0].completions).toBeUndefined();
  });
});
