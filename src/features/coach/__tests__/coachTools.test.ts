jest.mock('@/services/notifications/notificationService', () => ({
  scheduleTaskReminder: jest.fn(async () => null),
  cancelTaskReminder: jest.fn(async () => undefined),
}));

import { useGoalsStore } from '@/features/goals/goals.store';
import { useTasksStore } from '@/features/tasks/tasks.store';
import { useScheduleStore } from '@/store/schedule.store';
import { executeToolCall, futureDate, hoursToHHmm, parseToolCalls, undoAction, whenLabel } from '../coachTools';
import { buildCoachContext, freeSlots } from '../coachContext';
import type { DayItem } from '@/features/home/dayAgenda';

const THU = '2026-12-10';

beforeEach(() => {
  useGoalsStore.setState({ goals: [], steps: [] });
  useTasksStore.setState({ tasks: [] });
  useScheduleStore.setState({ blocks: [] });
});

describe('leer las acciones de la respuesta', () => {
  it('lee varios bloques y listas, y los quita del texto', () => {
    const raw =
      'Listo, te armé el plan.\n```json\n{"tool":"add_goal","args":{"title":"Correr 5K"}}\n```\nY además:\n```json\n[{"tool":"add_step","args":{"title":"A"}},{"tool":"x"}]\n```';
    const { text, toolCalls } = parseToolCalls(raw);
    expect(toolCalls.map((c) => c.name)).toEqual(['add_goal', 'add_step']);
    expect(text).toBe('Listo, te armé el plan.\n\nY además:');
  });

  it('un bloque roto se deja en el texto sin romper el resto', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { toolCalls } = parseToolCalls('```json\n{roto\n```');
    expect(toolCalls).toEqual([]);
  });
});

describe('herramientas del Coach', () => {
  it('add_goal crea la meta con sus pasos y el primero queda para hoy', () => {
    const r = executeToolCall(
      { name: 'add_goal', args: { title: 'Correr 5K', area: 'deporte', targetDate: '2027-03-01', steps: ['Comprar tenis', 'Caminar 20 min', { title: 'Trotar 10 min' }], firstStepTime: '07:00' } },
      THU
    );
    expect(r).toMatchObject({ success: true, entityType: 'meta', date: THU, time: '07:00', detail: '3 pasos · el primero, hoy a las 07:00' });
    const { goals, steps } = useGoalsStore.getState();
    expect(goals[0]).toMatchObject({ id: r.entityId, title: 'Correr 5K', area: 'deporte', targetDate: '2027-03-01' });
    expect(steps.map((s) => [s.title, s.scheduledDate ?? null, s.scheduledTime ?? null])).toEqual([
      ['Comprar tenis', THU, '07:00'],
      ['Caminar 20 min', null, null],
      ['Trotar 10 min', null, null],
    ]);
  });

  it('add_goal ignora una fecha objetivo pasada y un área inventada', () => {
    const r = executeToolCall({ name: 'add_goal', args: { title: 'Ahorrar', area: 'dinero', targetDate: '2025-01-01' } }, THU);
    expect(r.success).toBe(true);
    expect(useGoalsStore.getState().goals[0]).toMatchObject({ area: null, targetDate: null });
  });

  it('add_step con fecha pasada o inválida va a hoy; con meta inexistente queda suelto', () => {
    const r = executeToolCall({ name: 'add_step', args: { title: 'Llamar', date: '2026-12-01', time: '25:00', goalId: 'nope' } }, THU);
    expect(r).toMatchObject({ success: true, entityType: 'paso', date: THU, time: null });
    expect(useGoalsStore.getState().steps[0]).toMatchObject({ goalId: null, scheduledDate: THU });
  });

  it('schedule_step mueve un pendiente y Deshacer lo devuelve a donde estaba', () => {
    const id = useGoalsStore.getState().addStep({ title: 'Leer', scheduledDate: null })!;
    const r = executeToolCall({ name: 'schedule_step', args: { stepId: id, date: THU, time: '16:00' } }, THU);
    expect(r).toMatchObject({ success: true, previous: { date: null, time: null } });
    expect(useGoalsStore.getState().steps[0]).toMatchObject({ scheduledDate: THU, scheduledTime: '16:00' });
    expect(undoAction(r)).toBe(true);
    expect(useGoalsStore.getState().steps[0]).toMatchObject({ scheduledDate: null, scheduledTime: null });
  });

  it('schedule_step con un id inventado falla sin tocar nada', () => {
    expect(executeToolCall({ name: 'schedule_step', args: { stepId: 'inventado' } }, THU).success).toBe(false);
  });

  it('add_routine (y el nombre viejo add_habit) crea la rutina; "once" pasa a paso de hoy', () => {
    const r = executeToolCall({ name: 'add_routine', args: { title: 'Meditar', frequency: 'custom', days: [5, 1, 3, 9], reminderTime: '06:30' } }, THU);
    expect(r).toMatchObject({ entityType: 'rutina', detail: 'Lun, mié, vie', time: '06:30' });
    expect(useTasksStore.getState().tasks[0]).toMatchObject({ frequency: 'custom', repeatDays: [1, 3, 5], category: 'cuidado' });
    const old = executeToolCall({ name: 'add_habit', args: { title: 'Agua', category: 'hidratacion' } }, THU);
    expect(old).toMatchObject({ success: true, entityType: 'rutina', detail: 'Todos los días' });
    const once = executeToolCall({ name: 'add_habit', args: { title: 'Pagar luz', frequency: 'once' } }, THU);
    expect(once).toMatchObject({ entityType: 'paso', date: THU });
  });

  it('add_commitment usa la fecha exacta o el próximo día pedido', () => {
    const r = executeToolCall({ name: 'add_commitment', args: { title: 'Médico', date: '2026-12-14', time: '10:30', durationMin: 90 } }, THU);
    expect(r).toMatchObject({ entityType: 'compromiso', date: '2026-12-14', time: '10:30', detail: '1,5 horas' });
    expect(useScheduleStore.getState().blocks[0]).toMatchObject({ startHour: 10.5, duration: 1.5, repeatsWeekly: false, type: 'other' });
    // Formato anterior: dayIndex + startHour
    const old = executeToolCall({ name: 'add_schedule_block', args: { title: 'Cálculo', dayIndex: 1, startHour: 8, duration: 2, repeatsWeekly: true } }, THU);
    expect(old).toMatchObject({ date: '2026-12-14', time: '08:00', detail: '2 horas · cada semana' });
  });

  it('Deshacer borra lo creado (la meta con sus pasos) y no repite', () => {
    const r = executeToolCall({ name: 'add_goal', args: { title: 'Meta', steps: ['a', 'b'] } }, THU);
    expect(undoAction(r)).toBe(true);
    expect(useGoalsStore.getState()).toMatchObject({ goals: [], steps: [] });
    expect(undoAction({ ...r, undone: true })).toBe(false);
    const c = executeToolCall({ name: 'add_commitment', args: { title: 'Cita' } }, THU);
    expect(undoAction(c)).toBe(true);
    expect(useScheduleStore.getState().blocks).toEqual([]);
  });

  it('una herramienta desconocida o sin argumentos falla con un mensaje claro', () => {
    expect(executeToolCall({ name: 'borrar_todo', args: {} }, THU)).toMatchObject({ success: false });
    expect(executeToolCall({ name: 'add_goal', args: null }, THU)).toMatchObject({ success: false });
  });
});

describe('textos y utilidades', () => {
  it('whenLabel en lenguaje natural', () => {
    expect(whenLabel(THU, '10:00', THU)).toBe('Hoy · 10:00');
    expect(whenLabel('2026-12-11', null, THU)).toBe('Mañana');
    expect(whenLabel('2026-12-14', '08:00', THU)).toBe('Lunes 14 dic · 08:00');
    expect(whenLabel('2027-01-04', null, THU)).toBe('Lunes 4 ene 2027');
    expect(whenLabel(undefined, null, THU)).toBeNull();
  });

  it('futureDate y hoursToHHmm', () => {
    expect(futureDate('2026-12-09', THU)).toBe(THU);
    expect(futureDate('2026-12-12', THU)).toBe('2026-12-12');
    expect(futureDate('mañana', THU)).toBe(THU);
    expect(hoursToHHmm(9.5)).toBe('09:30');
    expect(hoursToHHmm(24)).toBeNull();
  });
});

describe('contexto del día para el Coach', () => {
  const item = (startMin: number | null, endMin: number | null, extra: Partial<DayItem> = {}): DayItem =>
    ({ key: `${startMin}`, kind: 'block', id: `${startMin}`, title: `B${startMin}`, startMin, endMin, done: false, completable: true, ...extra }) as DayItem;

  it('freeSlots descuenta lo ocupado y deja huecos de 30 min o más', () => {
    const slots = freeSlots([item(9 * 60, 10 * 60), item(10 * 60 + 15, 11 * 60), item(null, null), item(14 * 60, 15 * 60)], 8 * 60, 18 * 60);
    expect(slots).toEqual([
      { startMin: 480, endMin: 540 },
      { startMin: 660, endMin: 840 },
      { startMin: 900, endMin: 1080 },
    ]);
  });

  it('el contexto lista horas libres y pendientes con su id', () => {
    const g = useGoalsStore.getState().addGoal({ title: 'Inglés' })!;
    const s = useGoalsStore.getState().addStep({ title: 'Clase 1', goalId: g })!;
    useGoalsStore.getState().addStep({ title: 'Viejo', scheduledDate: '2026-12-01' });
    useGoalsStore.getState().addStep({ title: 'Futuro', scheduledDate: '2026-12-20' });
    const { goals, steps } = useGoalsStore.getState();
    const text = buildCoachContext({
      today: THU,
      nowMin: 14 * 60 + 10,
      agenda: [item(15 * 60, 16 * 60, { title: 'Reunión' })],
      goals,
      steps,
      wakeTime: '06:00',
      bedTime: '22:00',
    });
    expect(text).toContain('Hoy con hora: 15:00–16:00 Reunión.');
    expect(text).toContain('Horas libres que quedan hoy: 14:15–15:00, 16:00–22:00.');
    expect(text).toContain(`- ${s} | Clase 1 | sin fecha | Inglés`);
    expect(text).toContain('| Viejo | atrasado (2026-12-01) | suelto');
    expect(text).not.toContain('Futuro');
    expect(text).toContain(`"Inglés" (id ${g}, 0 de 1 pasos)`);
  });
});
