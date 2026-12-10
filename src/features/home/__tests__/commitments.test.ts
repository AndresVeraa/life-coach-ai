import {
  blockOccursOn,
  commitmentsForDate,
  isBlockDoneOn,
  lastDateForDayIndex,
  nextDateForDayIndex,
  toggleDateIn,
} from '../commitments';
import type { ScheduleBlock } from '@/store/schedule.store';
import type { Subject } from '@/types/university.types';

// 2026-12-10 es jueves (dayIndex 4)
const THU = '2026-12-10';

const block = (over: Partial<ScheduleBlock> = {}): ScheduleBlock => ({
  id: 'b1',
  title: 'Gym',
  dayIndex: 4,
  date: THU,
  repeatsWeekly: false,
  startHour: 7,
  duration: 1,
  color: '#c7d2fe',
  type: 'other',
  completedDates: [],
  ...over,
});

describe('blockOccursOn', () => {
  it('uno de una sola vez solo ocurre en su fecha', () => {
    const b = block();
    expect(blockOccursOn(b, THU)).toBe(true);
    expect(blockOccursOn(b, '2026-12-17')).toBe(false);
  });

  it('uno semanal ocurre cada semana desde su fecha, no antes', () => {
    const b = block({ repeatsWeekly: true });
    expect(blockOccursOn(b, '2026-12-17')).toBe(true);
    expect(blockOccursOn(b, '2026-12-03')).toBe(false);
    expect(blockOccursOn(b, '2026-12-11')).toBe(false);
  });

  it('uno semanal sin fecha (bloques antiguos) ocurre siempre en su día', () => {
    const b = block({ repeatsWeekly: true, date: null });
    expect(blockOccursOn(b, '2025-01-02')).toBe(true); // jueves
  });
});

describe('cumplido por fecha', () => {
  it('cada semana se cumple por separado', () => {
    const dates = toggleDateIn([], THU);
    const b = block({ repeatsWeekly: true, completedDates: dates });
    expect(isBlockDoneOn(b, THU)).toBe(true);
    expect(isBlockDoneOn(b, '2026-12-17')).toBe(false);
    expect(toggleDateIn(dates, THU)).toEqual([]);
  });
});

describe('fechas por día de la semana', () => {
  it('próxima fecha incluye hoy', () => {
    expect(nextDateForDayIndex(THU, 4)).toBe(THU);
    expect(nextDateForDayIndex(THU, 5)).toBe('2026-12-11');
    expect(nextDateForDayIndex(THU, 1)).toBe('2026-12-14');
  });

  it('última fecha hasta hoy', () => {
    expect(lastDateForDayIndex(THU, 4)).toBe(THU);
    expect(lastDateForDayIndex(THU, 1)).toBe('2026-12-07');
    expect(lastDateForDayIndex(THU, 5)).toBe('2026-12-04');
  });
});

describe('commitmentsForDate', () => {
  const subject = {
    id: 's1',
    code: 'MAT301',
    name: 'Cálculo',
    color: '#a7f3d0',
    classSessions: [
      { id: 'c1', day: 'jueves', startTime: '08:00', endTime: '10:00', classroom: 'A-301' },
      { id: 'c2', day: 'lunes', startTime: '08:00', endTime: '10:00' },
    ],
  } as unknown as Subject;

  it('une bloques y clases del día, ordenados por hora', () => {
    const list = commitmentsForDate(THU, [block({ startHour: 9 })], [subject]);
    expect(list.map((c) => c.key)).toEqual(['class:s1:c1', 'block:b1']);
    expect(list[0]).toMatchObject({ startMin: 480, endMin: 600, subtitle: 'MAT301 · A-301', repeatsWeekly: true });
    expect(list[1]).toMatchObject({ startMin: 540, endMin: 600, completed: false });
  });

  it('el domingo no hay clases', () => {
    expect(commitmentsForDate('2026-12-13', [], [subject])).toEqual([]);
  });

  it('recorta clases al semestre solo si el usuario confirmó las fechas', () => {
    const cal = { semesterStart: '2026-07-01', semesterEnd: '2026-11-30', confirmedByUser: true };
    expect(commitmentsForDate(THU, [], [subject], cal)).toHaveLength(0);
    expect(commitmentsForDate(THU, [], [subject], { ...cal, confirmedByUser: false })).toHaveLength(1);
  });
});
