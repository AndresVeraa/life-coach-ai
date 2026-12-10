/**
 * Rutinas (antes "hábitos"): tareas con frecuencia diaria o personalizada.
 * El historial `completions` guarda los días locales (YYYY-MM-DD) en que se
 * cumplió, para calcular rachas honestas sin inventar datos.
 */
import { addDaysToKey, dayIndexOfKey, toLocalDateKey, type DateKey } from '@/shared/utils/date';

/** Se guardan como mucho ~13 meses de historial por rutina */
export const MAX_COMPLETIONS = 400;

export interface RoutineLike {
  frequency: 'once' | 'daily' | 'custom';
  repeatDays?: number[];
  completions?: DateKey[];
  createdAt: number;
}

export const isRoutine = (t: Pick<RoutineLike, 'frequency'>): boolean => t.frequency !== 'once';

/** ¿Le toca ese día? (0 = domingo … 6 = sábado, como repeatDays) */
export function isRoutineDueOn(t: Pick<RoutineLike, 'frequency' | 'repeatDays'>, dateKey: DateKey): boolean {
  if (t.frequency === 'daily') return true;
  if (t.frequency === 'custom') return (t.repeatDays ?? []).includes(dayIndexOfKey(dateKey));
  return false;
}

/** Añade o quita un día del historial; ordenado, sin repetidos y acotado. */
export function setCompletion(completions: DateKey[] | undefined, dateKey: DateKey, done: boolean): DateKey[] {
  const set = new Set(completions ?? []);
  if (done) set.add(dateKey);
  else set.delete(dateKey);
  const sorted = Array.from(set).sort();
  return sorted.length > MAX_COMPLETIONS ? sorted.slice(sorted.length - MAX_COMPLETIONS) : sorted;
}

/**
 * Racha actual: días seguidos que le tocaban y se cumplieron, contando hacia atrás
 * desde hoy. Si hoy le toca y aún no se hizo, la racha sigue viva (el día no ha
 * terminado). Los días que no le tocan no cortan ni suman. No cuenta antes de
 * la fecha de creación.
 */
export function routineStreak(t: RoutineLike, todayKey: DateKey): number {
  if (!isRoutine(t)) return 0;
  if (t.frequency === 'custom' && !(t.repeatDays ?? []).length) return 0;
  const done = new Set(t.completions ?? []);
  const createdKey = toLocalDateKey(new Date(t.createdAt));
  let streak = 0;
  for (let i = 0; i < 366; i++) {
    const key = addDaysToKey(todayKey, -i);
    if (key < createdKey && !done.has(key)) break;
    if (!isRoutineDueOn(t, key)) continue;
    if (done.has(key)) streak++;
    else if (i === 0) continue; // hoy todavía está en curso
    else break;
  }
  return streak;
}
