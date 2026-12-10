import { buildDayAgenda, dayProgress, formatMinutes, pickNow, type DayItem } from '../dayAgenda';
import type { ScheduleBlock } from '@/store/schedule.store';
import type { Task } from '@/features/tasks/tasks.store';
import type { Goal, Step } from '@/features/goals/goals.types';
import type { StudyBlock, Subject } from '@/types/university.types';
import { parseDateKey } from '@/shared/utils/date';

const THU = '2026-12-10';
const created = parseDateKey('2026-11-01').getTime();

const block: ScheduleBlock = {
  id: 'b1', title: 'Gym', dayIndex: 4, date: THU, repeatsWeekly: false,
  startHour: 7, duration: 1, color: '#c7d2fe', type: 'other', completedDates: [],
};
const subject = {
  id: 's1', code: 'MAT301', name: 'Cálculo', color: '#a7f3d0',
  classSessions: [{ id: 'c1', day: 'jueves', startTime: '10:00', endTime: '12:00' }],
} as unknown as Subject;
const study = {
  id: 'sb1', subjectId: 's1', day: 'jueves', date: THU, startTime: '15:00', endTime: '16:00',
  type: 'estudio', isAISuggested: true, isCompleted: false,
} as unknown as StudyBlock;
const goal: Goal = { id: 'g1', title: 'Aprender inglés', area: 'mente', targetDate: null, createdAt: created, completedAt: null, archived: false };
const step = (over: Partial<Step>): Step => ({
  id: 'st', goalId: null, title: 'Paso', order: 0, done: false, doneAt: null,
  scheduledDate: null, scheduledTime: null, createdAt: created, ...over,
});
const steps: Step[] = [
  step({ id: 'p1', goalId: 'g1', title: 'Clase de inglés', scheduledDate: THU, scheduledTime: '18:00', durationMin: 45 }),
  step({ id: 'p2', title: 'Llamar al banco', scheduledDate: THU }),
  step({ id: 'p3', title: 'Pagar luz', scheduledDate: '2026-12-08' }),
  step({ id: 'p4', title: 'Idea suelta', order: 1 }),
  step({ id: 'p5', goalId: 'g1', title: 'Paso de meta sin fecha' }),
  step({ id: 'p6', title: 'Hecho ayer sin fecha', done: true, doneAt: parseDateKey('2026-12-09').getTime() }),
];
const routine = {
  id: 'r1', title: 'Beber agua', completed: false, priority: 'normal', tag: 'personal', category: 'hidratacion',
  createdAt: created, frequency: 'daily', reminderTime: '08:00', completions: ['2026-12-09'],
} as Task;
const routineUntimed = { ...routine, id: 'r2', title: 'Estirar', reminderTime: undefined, category: 'cuerpo' } as Task;

const build = (dateKey = THU, todayKey = THU) =>
  buildDayAgenda({
    dateKey, todayKey, blocks: [block], subjects: [subject], studyBlocks: [study], steps, goals: [goal],
    tasks: [routine, routineUntimed], isToday: (ms) => ms >= parseDateKey(todayKey).getTime(),
  });

describe('buildDayAgenda', () => {
  it('une compromisos, clases, estudio, pasos y rutinas del día, ordenados', () => {
    const keys = build().map((i) => i.key);
    expect(keys).toEqual([
      'block:b1', // 07:00
      'routine:r1', // 08:00
      'class:s1:c1', // 10:00
      'study:sb1', // 15:00
      'step:p1', // 18:00
      'step:p3', // atrasado
      'step:p2', // sin hora (orden 0)
      'step:p4', // suelto sin fecha (orden 1)
      'routine:r2',
    ]);
  });

  it('marca la meta, lo atrasado y qué se puede marcar', () => {
    const byKey = Object.fromEntries(build().map((i) => [i.key, i]));
    expect(byKey['step:p1']).toMatchObject({ goalTitle: 'Aprender inglés', startMin: 1080, endMin: 1125 });
    expect(byKey['step:p3'].overdue).toBe(true);
    expect(byKey['class:s1:c1'].completable).toBe(false);
    expect(byKey['step:p5']).toBeUndefined(); // pasos de meta sin fecha viven en Metas
    expect(byKey['step:p6']).toBeUndefined(); // hecho otro día
  });

  it('otro día: sin atrasados ni sueltos, y rutinas de solo lectura con su historial', () => {
    const items = build('2026-12-09', THU);
    expect(items.some((i) => i.key === 'step:p4' || i.key === 'step:p3')).toBe(false);
    const r = items.find((i) => i.key === 'routine:r1')!;
    expect(r).toMatchObject({ done: true, completable: false });
  });

  it('progreso cuenta solo lo que se puede marcar', () => {
    expect(dayProgress(build())).toEqual({ done: 0, total: 8 });
  });
});

describe('pickNow', () => {
  const items = build();

  it('lo que está en curso', () => {
    const p = pickNow(items, 10 * 60 + 30);
    expect(p).toMatchObject({ mode: 'now', minutesLeft: 90 });
    expect(p.mode !== 'calm' && p.item.key).toBe('class:s1:c1');
  });

  it('si no hay nada en curso, lo próximo con hora', () => {
    const p = pickNow(items, 12 * 60 + 30);
    expect(p).toMatchObject({ mode: 'next', minutesUntil: 150 });
    expect(p.mode !== 'calm' && p.item.key).toBe('study:sb1');
  });

  it('sin nada más con hora, el primer paso pendiente sin hora (atrasados primero)', () => {
    const p = pickNow(items, 22 * 60);
    expect(p.mode).toBe('pending');
    expect(p.mode !== 'calm' && p.item.key).toBe('step:p3');
  });

  it('si no quedan pasos, la primera rutina sin hora; y si todo está hecho, calma', () => {
    const onlyRoutine = items.filter((i) => i.kind === 'routine');
    expect(pickNow(onlyRoutine, 22 * 60)).toMatchObject({ mode: 'pending', item: { key: 'routine:r2' } });
    const allDone: DayItem[] = items.map((i) => ({ ...i, done: true }));
    expect(pickNow(allDone, 9 * 60)).toEqual({ mode: 'calm' });
  });

  it('una clase que ya pasó no deja el día pendiente', () => {
    const cls = items.filter((i) => i.kind === 'class');
    expect(pickNow(cls, 13 * 60)).toEqual({ mode: 'calm' });
  });
});

describe('formatMinutes', () => {
  it('minutos y horas', () => {
    expect(formatMinutes(25)).toBe('25 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(80)).toBe('1 h 20 min');
  });
});
