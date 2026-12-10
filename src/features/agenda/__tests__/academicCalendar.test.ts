import {
  AcademicCalendarConfig,
  buildAcademicEvents,
  buildDefaultAcademicCalendar,
  getCutPeriod,
  getSemesterPhase,
  isEvaluationWeekFor,
  isLegacyFixedCalendarEvent,
  isPreEvaluationWeekFor,
  validateAcademicCalendar,
} from '../academicCalendar';

const cal: AcademicCalendarConfig = {
  name: '2027-1',
  semesterStart: '2027-02-01',
  semesterEnd: '2027-05-22',
  evaluations: [
    { start: '2027-03-08', end: '2027-03-13' },
    { start: '2027-04-12', end: '2027-04-17' },
    { start: '2027-05-17', end: '2027-05-22' },
  ],
  confirmedByUser: true,
};

describe('calendario académico configurable', () => {
  it('el semestre estimado del 10-dic-2026 es el siguiente (2027-1), no el 2026-1 vencido', () => {
    const d = buildDefaultAcademicCalendar('2026-12-10');
    expect(d.name).toBe('2027-1');
    expect(d.semesterStart).toBe('2027-02-01');
    expect(d.semesterEnd).toBe('2027-05-22');
    expect(d.evaluations).toEqual(cal.evaluations);
    expect(d.confirmedByUser).toBe(false);
    expect(validateAcademicCalendar(d)).toEqual({});
  });

  it('durante el semestre estima el semestre en curso', () => {
    expect(buildDefaultAcademicCalendar('2026-09-15').name).toBe('2026-2');
  });

  it('fases y cortes', () => {
    expect(getSemesterPhase(cal, '2027-01-20')).toBe('antes');
    expect(getSemesterPhase(cal, '2027-03-01')).toBe('durante');
    expect(getSemesterPhase(cal, '2027-06-01')).toBe('despues');
    expect(getCutPeriod(cal, '2027-03-13')).toBe('corte1');
    expect(getCutPeriod(cal, '2027-03-14')).toBe('corte2');
    expect(getCutPeriod(cal, '2027-04-18')).toBe('corte3');
  });

  it('semana de evaluaciones y la anterior', () => {
    expect(isEvaluationWeekFor(cal, '2027-03-10')).toBe(true);
    expect(isEvaluationWeekFor(cal, '2027-03-03')).toBe(false);
    expect(isPreEvaluationWeekFor(cal, '2027-03-03')).toBe(true);
    expect(isPreEvaluationWeekFor(cal, '2027-03-10')).toBe(false);
  });

  it('valida fechas fuera de orden o fuera del semestre', () => {
    expect(validateAcademicCalendar({ ...cal, name: ' ' }).name).toBeDefined();
    expect(validateAcademicCalendar({ ...cal, semesterEnd: '2027-01-01' }).semesterEnd).toBeDefined();
    const outside = validateAcademicCalendar({
      ...cal,
      evaluations: [{ start: '2027-01-10', end: '2027-01-15' }, cal.evaluations[1], cal.evaluations[2]],
    });
    expect(outside.eval0Start).toBeDefined();
    const unordered = validateAcademicCalendar({
      ...cal,
      evaluations: [cal.evaluations[1], cal.evaluations[0], cal.evaluations[2]],
    });
    expect(unordered.eval1Start).toBeDefined();
  });

  it('genera eventos con prefijo cal: y reconoce los del calendario fijo anterior', () => {
    const events = buildAcademicEvents(cal);
    expect(events.map((e) => e.id)).toEqual([
      'cal:inicio',
      'cal:eval-corte1',
      'cal:eval-corte2',
      'cal:eval-corte3',
      'cal:fin',
    ]);
    expect(isLegacyFixedCalendarEvent({ ...events[0], title: '🎓 Inicio de Clases 2026-1' })).toBe(true);
    expect(isLegacyFixedCalendarEvent(events[0])).toBe(false);
  });
});
