/**
 * Resumen de la semana en Yo (fase 6), con datos reales de los stores:
 * minutos enfocados, pasos logrados y promedio de sueño.
 */
import type { AuditEntry } from '@/features/audit/types';
import type { Step } from '@/features/goals/goals.types';
import { addDaysToKey, diffDaysKeys, mondayOfKey, parseDateKey, type DateKey } from '@/shared/utils/date';

export interface WeekSummary {
  focusMinutes: number;
  stepsDone: number;
  /** Horas promedio de los últimos 7 días con registro; null sin registros */
  sleepAvgHours: number | null;
  sleepNights: number;
}

/** Semana de lunes a hoy */
export function weekSummary({
  today,
  entries,
  steps,
  sleepRecords,
}: {
  today: DateKey;
  entries: Pick<AuditEntry, 'type' | 'timestamp' | 'durationMinutes'>[];
  steps: Pick<Step, 'done' | 'doneAt'>[];
  sleepRecords: { date: string; duration: number }[];
}): WeekSummary {
  const monday = mondayOfKey(today);
  const weekStart = parseDateKey(monday).getTime();
  const inWeek = (ms: number | null | undefined) => typeof ms === 'number' && ms >= weekStart;

  const focusMinutes = Math.round(
    entries.filter((e) => e.type === 'focus' && inWeek(e.timestamp)).reduce((n, e) => n + (e.durationMinutes || 0), 0)
  );
  const stepsDone = steps.filter((s) => s.done && inWeek(s.doneAt)).length;

  // Sueño: últimas 7 noches (hoy incluido) con registro válido
  const from = addDaysToKey(today, -6);
  const nights = sleepRecords.filter((r) => {
    const key = r.date.slice(0, 10);
    return diffDaysKeys(from, key) >= 0 && diffDaysKeys(key, today) >= 0 && r.duration > 0 && r.duration < 24;
  });
  const sleepAvgHours = nights.length ? nights.reduce((n, r) => n + r.duration, 0) / nights.length : null;
  return { focusMinutes, stepsDone, sleepAvgHours, sleepNights: nights.length };
}

/** "7 h 30 min" desde 7.5 */
export function hoursLabel(h: number): string {
  const total = Math.round(h * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return mm ? `${hh} h ${mm} min` : `${hh} h`;
}

/** "1 h 5 min" / "45 min" */
export function focusLabel(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

