import {
  addDaysToKey,
  dayIndexOfKey,
  diffDaysKeys,
  isDateKey,
  mondayOfKey,
  msUntilNextLocalMidnight,
  parseDateKey,
  toLocalDateKey,
} from '../date';

describe('fechas locales (America/Bogota)', () => {
  it('la zona de las pruebas es UTC-5', () => {
    expect(new Date(2026, 11, 9, 12).getTimezoneOffset()).toBe(300);
  });

  it('a las 20:00 del 9 de diciembre la clave sigue siendo 2026-12-09 (no el día UTC)', () => {
    expect(toLocalDateKey(new Date(2026, 11, 9, 20, 0))).toBe('2026-12-09');
    expect(toLocalDateKey(new Date(2026, 11, 9, 23, 59))).toBe('2026-12-09');
  });

  it('parseDateKey da la medianoche local del mismo día', () => {
    const d = parseDateKey('2026-12-09');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 9, 0]);
  });

  it('día de la semana, lunes de la semana y sumas cruzando mes y año', () => {
    expect(dayIndexOfKey('2026-12-09')).toBe(3); // miércoles
    expect(mondayOfKey('2026-12-09')).toBe('2026-12-07');
    expect(mondayOfKey('2026-12-13')).toBe('2026-12-07'); // domingo → lunes anterior
    expect(addDaysToKey('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysToKey('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('diferencia en días', () => {
    expect(diffDaysKeys('2026-12-09', '2026-12-09')).toBe(0);
    expect(diffDaysKeys('2026-12-09', '2026-12-10')).toBe(1);
    expect(diffDaysKeys('2026-12-10', '2026-12-09')).toBe(-1);
    expect(diffDaysKeys('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('valida claves', () => {
    expect(isDateKey('2026-12-09')).toBe(true);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('9/12/2026')).toBe(false);
  });

  it('ms hasta la medianoche local', () => {
    expect(msUntilNextLocalMidnight(new Date(2026, 11, 9, 23, 0, 0))).toBe(60 * 60 * 1000);
  });
});
