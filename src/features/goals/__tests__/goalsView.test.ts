import {
  addMonthsToKey,
  focusTotalForGoal,
  frequencyLabel,
  minutesLabel,
  presetDate,
  sortActiveGoals,
  targetDateText,
} from '../goalsView';
import type { AuditEntry } from '@/features/audit/types';
import type { Goal } from '../goals.types';

const THU = '2026-12-10';

describe('fecha objetivo en lenguaje natural', () => {
  it.each([
    [null, null],
    ['2026-12-10', 'Para hoy'],
    ['2026-12-11', 'Para mañana'],
    ['2026-12-14', 'Para el lunes'],
    ['2026-12-17', 'En 1 semana'],
    ['2027-01-07', 'En 4 semanas'],
    ['2027-03-15', 'En 3 meses'],
    ['2027-12-10', 'En 1 año'],
    ['2026-12-09', 'Venció ayer'],
    ['2026-12-05', 'Venció hace 5 días'],
  ])('%s → %s', (target, expected) => {
    expect(targetDateText(target, THU)?.relative ?? null).toBe(expected);
  });

  it('muestra el año solo si no es el actual y marca las vencidas', () => {
    expect(targetDateText('2026-12-24', THU)?.absolute).toBe('24 dic');
    expect(targetDateText('2027-03-15', THU)?.absolute).toBe('15 mar 2027');
    expect(targetDateText('2026-12-01', THU)?.overdue).toBe(true);
  });
});

describe('plazos', () => {
  it('suma meses sin saltarse al mes siguiente', () => {
    expect(addMonthsToKey('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonthsToKey('2026-12-10', 3)).toBe('2027-03-10');
    expect(presetDate(12, THU)).toBe('2027-12-10');
    expect(presetDate(null, THU)).toBeNull();
  });
});

describe('tiempo enfocado por meta', () => {
  const e = (goalId: string | null, min: number, type: 'focus' | 'distraction' = 'focus'): AuditEntry => ({
    id: Math.random().toString(),
    timestamp: 0,
    type,
    durationMinutes: min,
    category: 'Metas',
    goalId,
  });

  it('suma solo las sesiones de enfoque de esa meta', () => {
    const total = focusTotalForGoal([e('g1', 25), e('g1', 7), e('g2', 40), e('g1', 10, 'distraction')], 'g1');
    expect(total).toEqual({ minutes: 32, sessions: 2 });
  });

  it.each([
    [0, '0 min'],
    [45, '45 min'],
    [60, '1 h'],
    [95, '1 h 35 min'],
  ])('%i → %s', (m, label) => expect(minutesLabel(m)).toBe(label));
});

describe('frecuencia de rutinas', () => {
  it.each([
    ['daily', undefined, 'Todos los días'],
    ['custom', [1, 3, 5], 'Lun, Mié y Vie'],
    ['custom', [1, 2, 3, 4, 5], 'De lunes a viernes'],
    ['custom', [6, 0], 'Fines de semana'],
    ['custom', [0, 2], 'Mar y Dom'],
    ['custom', [4], 'Los jueves'],
    ['custom', [], 'Sin días elegidos'],
  ] as const)('%s %j → %s', (freq, days, label) => {
    expect(frequencyLabel(freq, days ? [...days] : undefined)).toBe(label);
  });
});

describe('orden de metas', () => {
  const g = (id: string, targetDate: string | null, createdAt: number, completedAt: number | null = null): Goal => ({
    id,
    title: id,
    area: null,
    targetDate,
    createdAt,
    completedAt,
    archived: false,
  });

  it('activas por fecha objetivo y las sin fecha al final; excluye logradas', () => {
    const ids = sortActiveGoals([
      g('sin-fecha', null, 1),
      g('lejos', '2027-06-01', 2),
      g('cerca', '2027-01-01', 3),
      g('lograda', '2026-12-20', 4, 99),
    ]).map((x) => x.id);
    expect(ids).toEqual(['cerca', 'lejos', 'sin-fecha']);
  });
});
