/**
 * Compromisos: todo lo que tiene hora fija en un día concreto.
 *
 *  - Bloques del usuario (schedule.store): con fecha (una sola vez) o
 *    "Se repite cada semana" (repeatsWeekly), opcionalmente a partir de `date`.
 *  - Clases de Universidad: se proyectan cada semana según el horario de la materia.
 *
 * Lógica pura (sin stores ni React) para poder probarla y reutilizarla en Hoy,
 * Universidad y el Coach.
 */
import { addDaysToKey, dayIndexOfKey, DateKey } from '@/shared/utils/date';
import type { ScheduleBlock } from '@/store/schedule.store';
import type { DayOfWeek, Subject } from '@/types/university.types';
import type { AcademicCalendarConfig } from '@/features/agenda/academicCalendar';

// ── Bloques ────────────────────────────────────────────────

/** ¿El bloque ocurre ese día? */
export function blockOccursOn(block: Pick<ScheduleBlock, 'dayIndex' | 'date' | 'repeatsWeekly'>, dateKey: DateKey): boolean {
  if (block.repeatsWeekly) {
    if (block.dayIndex !== dayIndexOfKey(dateKey)) return false;
    // Con fecha: se repite desde esa fecha. Sin fecha (bloques antiguos): siempre.
    return !block.date || dateKey >= block.date;
  }
  return block.date === dateKey;
}

/** ¿Está cumplido en esa fecha? (cada semana se cumple por separado) */
export function isBlockDoneOn(block: Pick<ScheduleBlock, 'completedDates'>, dateKey: DateKey): boolean {
  return (block.completedDates ?? []).includes(dateKey);
}

/** Marca o desmarca la fecha; mantiene la lista ordenada y sin repetidos. */
export function toggleDateIn(dates: DateKey[] | undefined, dateKey: DateKey): DateKey[] {
  const set = new Set(dates ?? []);
  if (set.has(dateKey)) set.delete(dateKey);
  else set.add(dateKey);
  return Array.from(set).sort();
}

/** Bloques de ese día ordenados por hora de inicio. */
export function blocksForDate<T extends ScheduleBlock>(blocks: T[], dateKey: DateKey): T[] {
  return blocks.filter((b) => blockOccursOn(b, dateKey)).sort((a, b) => a.startHour - b.startHour);
}

/**
 * Próxima fecha (desde `fromKey`, incluida) que cae en ese día de la semana.
 * Sirve al Coach: "el jueves" → la fecha del próximo jueves.
 */
export function nextDateForDayIndex(fromKey: DateKey, dayIndex: number): DateKey {
  const diff = (((dayIndex - dayIndexOfKey(fromKey)) % 7) + 7) % 7;
  return addDaysToKey(fromKey, diff);
}

/** Última fecha (hasta `fromKey`, incluida) que cae en ese día de la semana. */
export function lastDateForDayIndex(fromKey: DateKey, dayIndex: number): DateKey {
  const diff = (((dayIndexOfKey(fromKey) - dayIndex) % 7) + 7) % 7;
  return addDaysToKey(fromKey, -diff);
}

// ── Vista unificada para Hoy ──────────────────────────────

export interface Commitment {
  /** Único por día: 'block:<id>' o 'class:<subjectId>:<sessionId>' */
  key: string;
  source: 'block' | 'class';
  /** id del bloque o de la materia */
  sourceId: string;
  title: string;
  /** Código de materia, aula… */
  subtitle?: string;
  date: DateKey;
  startMin: number;
  endMin: number;
  color: string;
  type: 'class' | 'work' | 'other';
  repeatsWeekly: boolean;
  completed: boolean;
  location?: string;
}

const WEEKDAY_BY_INDEX: (DayOfWeek | null)[] = [null, 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

const hhmmToMin = (t: string): number => {
  const m = /^(\d{1,2}):(\d{2})$/.exec((t ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};

/**
 * Compromisos de un día: bloques del usuario + clases de Universidad.
 * Las clases solo se recortan al semestre cuando el usuario confirmó sus fechas
 * (con fechas estimadas, ocultar clases reales sería peor que mostrarlas).
 */
export function commitmentsForDate(
  dateKey: DateKey,
  blocks: ScheduleBlock[],
  subjects: Subject[] = [],
  calendar: Pick<AcademicCalendarConfig, 'semesterStart' | 'semesterEnd' | 'confirmedByUser'> | null = null
): Commitment[] {
  const out: Commitment[] = blocksForDate(blocks, dateKey).map((b) => ({
    key: `block:${b.id}`,
    source: 'block',
    sourceId: b.id,
    title: b.title,
    date: dateKey,
    startMin: Math.round(b.startHour * 60),
    endMin: Math.round((b.startHour + b.duration) * 60),
    color: b.color,
    type: b.type,
    repeatsWeekly: b.repeatsWeekly,
    completed: isBlockDoneOn(b, dateKey),
  }));

  const weekday = WEEKDAY_BY_INDEX[dayIndexOfKey(dateKey)];
  const inSemester =
    !calendar?.confirmedByUser || (dateKey >= calendar.semesterStart && dateKey <= calendar.semesterEnd);

  if (weekday && inSemester) {
    subjects.forEach((s) => {
      s.classSessions.forEach((session) => {
        if (session.day !== weekday) return;
        const startMin = hhmmToMin(session.startTime);
        const endMin = hhmmToMin(session.endTime);
        if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) return;
        const location = session.classroom || session.location || undefined;
        out.push({
          key: `class:${s.id}:${session.id}`,
          source: 'class',
          sourceId: s.id,
          title: s.name,
          subtitle: [s.code, location].filter(Boolean).join(' · ') || undefined,
          date: dateKey,
          startMin,
          endMin,
          color: s.color,
          type: 'class',
          repeatsWeekly: true,
          completed: false,
          location,
        });
      });
    });
  }

  return out.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
}
