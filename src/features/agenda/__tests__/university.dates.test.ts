import { daysBetween, getDayOfWeek, getWeekDates, getWeekStart } from '../university.store';

describe('fechas del store de Universidad', () => {
  it('2026-12-09 es miércoles y su semana empieza el lunes 7', () => {
    expect(getDayOfWeek('2026-12-09')).toBe('miercoles');
    expect(getWeekStart('2026-12-09')).toBe('2026-12-07');
  });

  it('el domingo no tiene día de clase', () => {
    expect(getDayOfWeek('2026-12-13')).toBeNull();
  });

  it('semana de lunes a sábado', () => {
    expect(getWeekDates('2026-12-07')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ]);
  });

  it('días entre fechas', () => {
    expect(daysBetween('2026-12-09', '2026-12-09')).toBe(0);
    expect(daysBetween('2026-12-09', '2026-12-10')).toBe(1);
  });
});
