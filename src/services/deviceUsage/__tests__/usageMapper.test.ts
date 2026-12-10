import { formatDuration, getWeekRange } from '../usageMapper';

describe('usageMapper', () => {
  it('formatDuration', () => {
    expect(formatDuration(0)).toBe('0min');
    expect(formatDuration(-5)).toBe('0min');
    expect(formatDuration(59 * 60000)).toBe('59min');
    expect(formatDuration(61 * 60000)).toBe('1h 01min');
  });

  it('getWeekRange cubre 7 días que terminan ahora', () => {
    const r = getWeekRange(0);
    expect(r.end - r.start).toBeLessThanOrEqual(7 * 864e5);
    expect(r.end - r.start).toBeGreaterThan(6 * 864e5);
  });
});
