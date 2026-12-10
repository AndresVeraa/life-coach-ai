import { timeToDecimal } from '../tasks.store';

describe('timeToDecimal', () => {
  it('convierte horas válidas', () => {
    expect(timeToDecimal('07:30')).toBe(7.5);
    expect(timeToDecimal('7:15')).toBe(7.25);
    expect(timeToDecimal('24:00')).toBe(24);
  });

  it('devuelve NaN (detectable) ante entradas inválidas, sin lanzar', () => {
    for (const v of ['', '7', 'abc', '25:00', '10:75', undefined, null]) {
      expect(Number.isNaN(timeToDecimal(v as string))).toBe(true);
    }
  });
});
