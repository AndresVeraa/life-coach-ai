/**
 * Calendario académico configurable por el usuario.
 *
 * El usuario define el semestre (nombre, inicio y fin) y la semana de
 * evaluaciones de cada uno de los 3 cortes. Todo lo demás se deriva:
 *   corte 1 = inicio del semestre → fin de evaluaciones 1
 *   corte 2 = día siguiente → fin de evaluaciones 2
 *   corte 3 = día siguiente → fin del semestre
 *   semana previa a evaluaciones = los 7 días antes de cada semana de evaluaciones
 *
 * Mientras el usuario no lo configure se usa un semestre estimado
 * (confirmedByUser = false) y la pantalla de Universidad lo avisa.
 */
import type { AcademicEvent, CutPeriod } from '@/types/university.types';
import {
  addDaysToKey,
  dayIndexOfKey,
  isDateKey,
  mondayOfKey,
  parseDateKey,
  type DateKey,
} from '@/shared/utils/date';

export interface EvaluationWeek {
  start: DateKey;
  end: DateKey;
}

export interface AcademicCalendarConfig {
  /** Ej. "2027-1" */
  name: string;
  semesterStart: DateKey;
  semesterEnd: DateKey;
  /** Semana de evaluaciones de corte 1, 2 y 3 */
  evaluations: [EvaluationWeek, EvaluationWeek, EvaluationWeek];
  /** false mientras sea el semestre estimado por la app */
  confirmedByUser: boolean;
}

export type SemesterPhase = 'antes' | 'durante' | 'despues';

export const CUT_PERIODS: CutPeriod[] = ['corte1', 'corte2', 'corte3'];

export const CUT_LABELS: Record<CutPeriod, string> = {
  corte1: 'Primer corte',
  corte2: 'Segundo corte',
  corte3: 'Tercer corte',
};

/** Los eventos generados desde la configuración llevan este prefijo de ID. */
export const CALENDAR_EVENT_PREFIX = 'cal:';

const SEMESTER_WEEKS = 16;

/** Primer lunes en o después de la fecha. */
function firstMondayOnOrAfter(key: DateKey): DateKey {
  const idx = dayIndexOfKey(key);
  const add = idx === 1 ? 0 : (8 - idx) % 7;
  return addDaysToKey(key, add);
}

function buildSemester(year: number, half: 1 | 2): AcademicCalendarConfig {
  const start = firstMondayOnOrAfter(`${year}-${half === 1 ? '02' : '08'}-01`);
  const week = (n: number): EvaluationWeek => ({
    start: addDaysToKey(start, (n - 1) * 7),
    end: addDaysToKey(start, (n - 1) * 7 + 5), // lunes a sábado
  });
  return {
    name: `${year}-${half}`,
    semesterStart: start,
    semesterEnd: week(SEMESTER_WEEKS).end,
    evaluations: [week(6), week(11), week(SEMESTER_WEEKS)],
    confirmedByUser: false,
  };
}

/**
 * Semestre estimado: el que contiene `today` o, si estamos en vacaciones,
 * el siguiente (febrero o agosto, 16 semanas, evaluaciones en las semanas 6, 11 y 16).
 */
export function buildDefaultAcademicCalendar(today: DateKey): AcademicCalendarConfig {
  const year = parseDateKey(today).getFullYear();
  const candidates = [buildSemester(year, 1), buildSemester(year, 2), buildSemester(year + 1, 1)];
  return candidates.find((c) => today <= c.semesterEnd) ?? candidates[2];
}

export type CalendarField =
  | 'name'
  | 'semesterStart'
  | 'semesterEnd'
  | 'eval0Start'
  | 'eval0End'
  | 'eval1Start'
  | 'eval1End'
  | 'eval2Start'
  | 'eval2End';

/** Errores por campo; objeto vacío = configuración válida. */
export function validateAcademicCalendar(
  config: AcademicCalendarConfig
): Partial<Record<CalendarField, string>> {
  const errors: Partial<Record<CalendarField, string>> = {};
  if (!config.name.trim()) errors.name = 'Escribe un nombre, por ejemplo 2027-1.';

  if (!isDateKey(config.semesterStart)) errors.semesterStart = 'Fecha no válida.';
  if (!isDateKey(config.semesterEnd)) errors.semesterEnd = 'Fecha no válida.';
  if (!errors.semesterStart && !errors.semesterEnd && config.semesterEnd <= config.semesterStart) {
    errors.semesterEnd = 'El fin debe ser posterior al inicio.';
  }

  let previousEnd: DateKey | null = null;
  config.evaluations.forEach((ev, i) => {
    const startField = `eval${i}Start` as CalendarField;
    const endField = `eval${i}End` as CalendarField;
    if (!isDateKey(ev.start)) errors[startField] = 'Fecha no válida.';
    if (!isDateKey(ev.end)) errors[endField] = 'Fecha no válida.';
    if (errors[startField] || errors[endField]) return;

    if (ev.end < ev.start) {
      errors[endField] = 'El fin debe ser igual o posterior al inicio.';
    } else if (!errors.semesterStart && ev.start < config.semesterStart) {
      errors[startField] = 'Debe estar dentro del semestre.';
    } else if (!errors.semesterEnd && ev.end > config.semesterEnd) {
      errors[endField] = 'Debe estar dentro del semestre.';
    } else if (previousEnd && ev.start <= previousEnd) {
      errors[startField] = `Debe ser posterior a las evaluaciones del corte ${i}.`;
    }
    previousEnd = ev.end;
  });

  return errors;
}

/** Rango de fechas de cada corte. */
export function getCutRanges(config: AcademicCalendarConfig): Record<CutPeriod, { start: DateKey; end: DateKey }> {
  const [e1, e2] = config.evaluations;
  return {
    corte1: { start: config.semesterStart, end: e1.end },
    corte2: { start: addDaysToKey(e1.end, 1), end: e2.end },
    corte3: { start: addDaysToKey(e2.end, 1), end: config.semesterEnd },
  };
}

export function getSemesterPhase(config: AcademicCalendarConfig, date: DateKey): SemesterPhase {
  if (date < config.semesterStart) return 'antes';
  if (date > config.semesterEnd) return 'despues';
  return 'durante';
}

/** Corte de una fecha. Fuera del semestre devuelve el corte más cercano. */
export function getCutPeriod(config: AcademicCalendarConfig, date: DateKey): CutPeriod {
  const ranges = getCutRanges(config);
  if (date < ranges.corte2.start) return 'corte1';
  if (date < ranges.corte3.start) return 'corte2';
  return 'corte3';
}

const overlaps = (aStart: DateKey, aEnd: DateKey, bStart: DateKey, bEnd: DateKey) =>
  aStart <= bEnd && bStart <= aEnd;

/** ¿La semana (lunes-sábado) de `date` toca una semana de evaluaciones? */
export function isEvaluationWeekFor(config: AcademicCalendarConfig, date: DateKey): boolean {
  const monday = mondayOfKey(date);
  const saturday = addDaysToKey(monday, 5);
  return config.evaluations.some((ev) => overlaps(monday, saturday, ev.start, ev.end));
}

/** ¿La semana de `date` es la anterior a una semana de evaluaciones? */
export function isPreEvaluationWeekFor(config: AcademicCalendarConfig, date: DateKey): boolean {
  if (isEvaluationWeekFor(config, date)) return false;
  const monday = mondayOfKey(date);
  const saturday = addDaysToKey(monday, 5);
  return config.evaluations.some((ev) =>
    overlaps(monday, saturday, addDaysToKey(ev.start, -7), addDaysToKey(ev.start, -1))
  );
}

/** Eventos del calendario derivados de la configuración (IDs con prefijo `cal:`). */
export function buildAcademicEvents(config: AcademicCalendarConfig): AcademicEvent[] {
  const events: AcademicEvent[] = [
    {
      id: `${CALENDAR_EVENT_PREFIX}inicio`,
      title: `🎓 Inicio de clases ${config.name}`,
      startDate: config.semesterStart,
      endDate: config.semesterStart,
      type: 'corte',
      cutPeriod: 'corte1',
      color: '#4F46E5',
      isHighPriority: false,
      description: `Inicio del semestre ${config.name}`,
    },
  ];

  config.evaluations.forEach((ev, i) => {
    const cut = CUT_PERIODS[i];
    events.push({
      id: `${CALENDAR_EVENT_PREFIX}eval-${cut}`,
      title: `📝 Evaluaciones · ${CUT_LABELS[cut]}`,
      startDate: ev.start,
      endDate: ev.end,
      type: 'evaluacion',
      cutPeriod: cut,
      color: '#EF4444',
      isHighPriority: true,
      description: `Semana de evaluaciones del ${CUT_LABELS[cut].toLowerCase()}`,
    });
  });

  events.push({
    id: `${CALENDAR_EVENT_PREFIX}fin`,
    title: `🎉 Fin del semestre ${config.name}`,
    startDate: config.semesterEnd,
    endDate: config.semesterEnd,
    type: 'corte',
    cutPeriod: 'corte3',
    color: '#10B981',
    isHighPriority: false,
    description: 'Fin del semestre académico',
  });

  return events;
}

/** Títulos que generaba la versión anterior (calendario fijo 2026-1), para limpiarlos. */
export function isLegacyFixedCalendarEvent(event: AcademicEvent): boolean {
  return (
    event.title === '🎓 Inicio de Clases 2026-1' ||
    event.title === '🎉 Fin del Semestre 2026-1' ||
    event.title === '⚠️ Cancelación de Asignaturas/Semestre' ||
    event.title.startsWith('📝 Semana de Evaluaciones - ') ||
    event.title.startsWith('📊 Registro de Notas - ')
  );
}
