jest.mock('@/services/notifications/notificationService', () => ({
  scheduleTaskReminder: jest.fn(async () => null),
  cancelTaskReminder: jest.fn(async () => undefined),
}));

import { useGoalsStore } from '../goals.store';
import { goalProgress, nextStep, normalizeSchedule, overdueSteps, stepsForDate, stepsOfGoal, taskToStep } from '../goals.logic';
import type { Task } from '@/features/tasks/tasks.store';

const THU = '2026-12-10';
const store = () => useGoalsStore.getState();

beforeEach(() => useGoalsStore.setState({ goals: [], steps: [] }));

describe('metas y pasos', () => {
  it('los pasos se numeran en orden y el siguiente es el primero sin hacer', () => {
    const g = store().addGoal({ title: '  Aprender inglés ', area: 'mente', targetDate: '2027-01-30' })!;
    const a = store().addStep({ title: 'Elegir curso', goalId: g })!;
    const b = store().addStep({ title: 'Clase 1', goalId: g })!;
    store().addStep({ title: 'Clase 2', goalId: g });
    expect(store().goals[0].title).toBe('Aprender inglés');
    expect(stepsOfGoal(store().steps, g).map((s) => s.order)).toEqual([0, 1, 2]);
    expect(nextStep(store().steps, g)!.id).toBe(a);
    store().toggleStep(a);
    expect(nextStep(store().steps, g)!.id).toBe(b);
    expect(goalProgress(store().steps, g)).toEqual({ done: 1, total: 3, percent: 33 });
  });

  it('mover y borrar mantienen el orden 0..n-1', () => {
    const g = store().addGoal({ title: 'Meta' })!;
    const ids = ['A', 'B', 'C'].map((t) => store().addStep({ title: t, goalId: g })!);
    store().moveStep(ids[2], 0);
    expect(stepsOfGoal(store().steps, g).map((s) => s.title)).toEqual(['C', 'A', 'B']);
    store().moveStep(ids[2], 99);
    expect(stepsOfGoal(store().steps, g).map((s) => s.title)).toEqual(['A', 'B', 'C']);
    store().removeStep(ids[0]);
    expect(stepsOfGoal(store().steps, g).map((s) => [s.title, s.order])).toEqual([['B', 0], ['C', 1]]);
  });

  it('pasos sueltos (goalId null) y rechazo de títulos vacíos o metas inexistentes', () => {
    expect(store().addGoal({ title: '   ' })).toBeNull();
    expect(store().addStep({ title: 'x', goalId: 'no-existe' })).toBeNull();
    const id = store().addStep({ title: 'Comprar pan' })!;
    expect(store().steps.find((s) => s.id === id)).toMatchObject({ goalId: null, order: 0 });
  });

  it('cambiar un paso de meta lo pone al final y renumera la meta anterior', () => {
    const g1 = store().addGoal({ title: 'Uno' })!;
    const g2 = store().addGoal({ title: 'Dos' })!;
    const a = store().addStep({ title: 'a', goalId: g1 })!;
    store().addStep({ title: 'b', goalId: g1 });
    store().addStep({ title: 'z', goalId: g2 });
    store().updateStep(a, { goalId: g2 });
    expect(stepsOfGoal(store().steps, g1).map((s) => [s.title, s.order])).toEqual([['b', 0]]);
    expect(stepsOfGoal(store().steps, g2).map((s) => [s.title, s.order])).toEqual([['z', 0], ['a', 1]]);
  });

  it('eliminar una meta borra sus pasos o los deja sueltos', () => {
    const g = store().addGoal({ title: 'Meta' })!;
    store().addStep({ title: 'a', goalId: g });
    store().addStep({ title: 'suelto' });
    store().removeGoal(g, { keepSteps: true });
    expect(stepsOfGoal(store().steps, null).map((s) => [s.title, s.order])).toEqual([['suelto', 0], ['a', 1]]);
    const g2 = store().addGoal({ title: 'Otra' })!;
    store().addStep({ title: 'b', goalId: g2 });
    store().removeGoal(g2);
    expect(store().steps.some((s) => s.title === 'b')).toBe(false);
  });
});

describe('agenda de pasos', () => {
  it('sin fecha no hay hora y los valores inválidos se descartan', () => {
    expect(normalizeSchedule(null, '08:00')).toEqual({ scheduledDate: null, scheduledTime: null });
    expect(normalizeSchedule(THU, '8:00')).toEqual({ scheduledDate: THU, scheduledTime: null });
    expect(normalizeSchedule('10/12/2026', null)).toEqual({ scheduledDate: null, scheduledTime: null });
  });

  it('pasos del día: con hora primero, luego por orden; y atrasados', () => {
    const a = store().addStep({ title: 'sin hora', scheduledDate: THU })!;
    store().addStep({ title: 'tarde', scheduledDate: THU, scheduledTime: '17:00' });
    store().addStep({ title: 'mañana', scheduledDate: THU, scheduledTime: '07:30' });
    store().addStep({ title: 'ayer', scheduledDate: '2026-12-09' });
    expect(stepsForDate(store().steps, THU).map((s) => s.title)).toEqual(['mañana', 'tarde', 'sin hora']);
    expect(overdueSteps(store().steps, THU).map((s) => s.title)).toEqual(['ayer']);
    store().scheduleStep(a, null, '09:00');
    expect(store().steps.find((s) => s.id === a)).toMatchObject({ scheduledDate: null, scheduledTime: null });
  });
});

describe('importar tareas sueltas', () => {
  const base = { priority: 'normal', tag: 'personal', category: 'carrera', completed: false } as const;
  const at = (iso: string) => new Date(iso).getTime(); // TZ America/Bogota
  const tasks = [
    { ...base, id: 't1', title: 'Entregar informe', frequency: 'once', createdAt: at('2026-12-01T09:00:00'), scheduledTimestamp: at('2026-12-12T14:30:00') },
    { ...base, id: 't2', title: 'Llamar', frequency: 'once', createdAt: at('2026-12-02T09:00:00'), reminderTime: '18:00' },
    { ...base, id: 't3', title: 'Idea', frequency: 'once', createdAt: at('2026-12-03T09:00:00') },
    { ...base, id: 'r1', title: 'Agua', frequency: 'daily', createdAt: at('2026-12-01T09:00:00') },
  ] as Task[];

  it('convierte con fecha y hora locales y deja fuera las rutinas', () => {
    expect(taskToStep(tasks[0], 0)).toMatchObject({ goalId: null, scheduledDate: '2026-12-12', scheduledTime: '14:30', sourceTaskId: 't1' });
    expect(taskToStep(tasks[1], 1)).toMatchObject({ scheduledDate: '2026-12-02', scheduledTime: '18:00' });
    expect(taskToStep(tasks[2], 2)).toMatchObject({ scheduledDate: null, scheduledTime: null });
    expect(taskToStep(tasks[3], 3)).toBeNull();
  });

  it('es idempotente', () => {
    expect(store().importLooseTasks(tasks)).toBe(3);
    expect(store().importLooseTasks(tasks)).toBe(0);
    expect(stepsOfGoal(store().steps, null).map((s) => s.order)).toEqual([0, 1, 2]);
  });
});
