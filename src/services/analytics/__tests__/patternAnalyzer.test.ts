import { patternAnalyzer } from '../patternAnalyzer';
import { predictor } from '../predictor';

describe('patternAnalyzer', () => {
  it('con 0 registros no revienta ni da NaN', () => {
    const res = patternAnalyzer.analyzeAll([], {
      averageSleep: 0,
      consecutiveDays: 0,
      bestDay: 0,
      worstDay: 0,
      goalMet: false,
      lastRecordDate: null,
      totalRecordsMonth: 0,
    } as never);
    expect(Number.isNaN(res.consistency)).toBe(false);
    const p = predictor.predictNextWeekMinutesLost(res);
    for (const v of Object.values(p)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
  });

  it('una distracción a las 23:30 locales cae en la hora 23', () => {
    const ts = new Date(2026, 11, 9, 23, 30).toISOString();
    const hp = patternAnalyzer.analyzeHourPatterns([
      { id: '1', type: 'distraction', category: 'social', durationMinutes: 30, timestamp: ts },
    ] as never);
    expect(hp.find((h) => h.hour === 23)?.avgMinutesLost).toBe(30);
  });
});
