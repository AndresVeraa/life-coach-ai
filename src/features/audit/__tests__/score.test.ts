import { computeProductivityScore } from '../audit.store';

describe('puntuación de productividad', () => {
  it('sin registros no hay puntuación (antes mostraba 100 "¡Imparable!")', () => {
    expect(computeProductivityScore(0, 0)).toBeNull();
  });

  it('porcentaje de enfoque sobre el tiempo registrado', () => {
    expect(computeProductivityScore(90, 30)).toBe(75);
    expect(computeProductivityScore(0, 20)).toBe(0);
    expect(computeProductivityScore(45, 0)).toBe(100);
  });
});
