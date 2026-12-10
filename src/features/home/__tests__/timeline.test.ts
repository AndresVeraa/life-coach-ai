import {
  HOUR_HEIGHT,
  computeRange,
  findPrepSlots,
  formatHourDecimal,
  formatMinutes,
  gridHours,
  layoutTimeline,
  minuteToY,
} from '../timeline';

const range = { startMin: 5 * 60, endMin: 24 * 60 };
const span = (id: string, start: number, end: number) => ({ id, startMin: start, endMin: end });

describe('motor de la línea de tiempo', () => {
  it('posición proporcional por minuto: 08:15 y 08:30', () => {
    expect(minuteToY(8 * 60, range)).toBe(3 * HOUR_HEIGHT);
    expect(minuteToY(8 * 60 + 15, range)).toBeCloseTo(3.25 * HOUR_HEIGHT);
    expect(minuteToY(8 * 60 + 30, range)).toBeCloseTo(3.5 * HOUR_HEIGHT);
  });

  it('un bloque de 08:30 a 10:00 se dibuja (antes desaparecía)', () => {
    const [p] = layoutTimeline([span('a', 510, 600)], range);
    expect(p.top).toBeCloseTo(3.5 * HOUR_HEIGHT);
    expect(p.height).toBeCloseTo(1.5 * HOUR_HEIGHT);
    expect(p.columns).toBe(1);
  });

  it('dos bloques que se solapan van 50 % / 50 %', () => {
    const placed = layoutTimeline([span('a', 480, 600), span('b', 540, 660)], range);
    expect(placed.map((p) => [p.item.id, p.column, p.columns])).toEqual([
      ['a', 0, 2],
      ['b', 1, 2],
    ]);
  });

  it('bloques seguidos (uno termina cuando empieza el otro) no se solapan', () => {
    const placed = layoutTimeline([span('a', 480, 540), span('b', 540, 600)], range);
    expect(placed.every((p) => p.columns === 1 && p.column === 0)).toBe(true);
  });

  it('cadena A-B-C: A y C reutilizan la columna 0 y el grupo tiene 2 columnas', () => {
    const placed = layoutTimeline([span('a', 480, 600), span('b', 540, 660), span('c', 600, 720)], range);
    const byId = Object.fromEntries(placed.map((p) => [p.item.id, p]));
    expect(byId.a.column).toBe(0);
    expect(byId.b.column).toBe(1);
    expect(byId.c.column).toBe(0);
    expect(placed.every((p) => p.columns === 2)).toBe(true);
  });

  it('un elemento puntual ocupa al menos 30 min al calcular solapes', () => {
    const placed = layoutTimeline([span('habito', 480, 480), span('b', 495, 540)], range);
    expect(placed.every((p) => p.columns === 2)).toBe(true);
  });

  it('el rango se amplía a horas enteras para incluir elementos y marcadores', () => {
    expect(computeRange([span('a', 270, 300)])).toEqual({ startMin: 240, endMin: 1440 });
    expect(computeRange([], [6 * 60 + 30])).toEqual(range);
    expect(gridHours({ startMin: 300, endMin: 480 })).toEqual([5, 6, 7]);
  });

  it('sugerencia de preparar clase solo en la hora anterior libre', () => {
    const items = [{ id: 'c', startMin: 600, endMin: 720, isClass: true }];
    expect(findPrepSlots(items, 300).map((s) => [s.startMin, s.endMin])).toEqual([[540, 600]]);
    const busy = [...items, { id: 'x', startMin: 570, endMin: 600, isClass: false }];
    expect(findPrepSlots(busy, 300)).toEqual([]);
  });

  it('formato de horas con cuartos', () => {
    expect(formatHourDecimal(9.25)).toBe('09:15');
    expect(formatHourDecimal(13.75)).toBe('13:45');
    expect(formatMinutes(24 * 60)).toBe('24:00');
  });
});
