/**
 * Textos y cálculos de la pestaña Metas (fase 4), sin store ni UI:
 * fecha objetivo en lenguaje natural, plazos rápidos, tiempo enfocado por
 * meta y etiquetas de frecuencia de las rutinas.
 */
import { diffDaysKeys, dayIndexOfKey, parseDateKey, toLocalDateKey, type DateKey } from '@/shared/utils/date';
import type { AuditEntry } from '@/features/audit/types';
import type { Goal } from './goals.types';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
/** Iniciales para los selectores de días (0 = domingo) */
export const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DAY_LONG = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

/** "15 mar" (y el año si no es el de hoy) */
export function shortDate(key: DateKey, todayKey: DateKey): string {
  const d = parseDateKey(key);
  const sameYear = d.getFullYear() === parseDateKey(todayKey).getFullYear();
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${sameYear ? '' : ` ${d.getFullYear()}`}`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface TargetDateText {
  /** "Para mañana", "En 3 semanas", "Venció hace 2 días" */
  relative: string;
  /** "15 mar 2027" */
  absolute: string;
  overdue: boolean;
}

/** Fecha objetivo en lenguaje natural; null si la meta no tiene fecha */
export function targetDateText(targetDate: DateKey | null | undefined, todayKey: DateKey): TargetDateText | null {
  if (!targetDate) return null;
  const days = diffDaysKeys(todayKey, targetDate);
  const absolute = shortDate(targetDate, todayKey);
  let relative: string;
  if (days < -1) relative = `Venció hace ${days * -1} días`;
  else if (days === -1) relative = 'Venció ayer';
  else if (days === 0) relative = 'Para hoy';
  else if (days === 1) relative = 'Para mañana';
  else if (days < 7) relative = `Para el ${WEEKDAYS[dayIndexOfKey(targetDate)]}`;
  else if (days < 14) relative = 'En 1 semana';
  else if (days < 60) relative = `En ${Math.floor(days / 7)} semanas`;
  else if (days < 365) relative = `En ${plural(Math.round(days / 30.44), 'mes', 'meses')}`;
  else relative = `En ${plural(Math.floor(days / 365), 'año', 'años')}`;
  return { relative, absolute, overdue: days < 0 };
}

/** Suma meses de calendario; si el día no existe (31 → feb) usa el último del mes */
export function addMonthsToKey(key: DateKey, months: number): DateKey {
  const d = parseDateKey(key);
  const day = d.getDate();
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return toLocalDateKey(target);
}

/** Plazos rápidos para la fecha objetivo */
export const TARGET_PRESETS: { label: string; months: number | null }[] = [
  { label: 'En 1 mes', months: 1 },
  { label: 'En 3 meses', months: 3 },
  { label: 'En 6 meses', months: 6 },
  { label: 'En 1 año', months: 12 },
  { label: 'Sin fecha', months: null },
];

export const presetDate = (months: number | null, todayKey: DateKey): DateKey | null =>
  months === null ? null : addMonthsToKey(todayKey, months);

export interface FocusTotal {
  minutes: number;
  sessions: number;
}

/** Tiempo enfocado en una meta (sesiones de Modo Atención Plena con su goalId) */
export function focusTotalForGoal(entries: AuditEntry[], goalId: string): FocusTotal {
  let minutes = 0;
  let sessions = 0;
  for (const e of entries) {
    if (e.type !== 'focus' || e.goalId !== goalId) continue;
    minutes += Math.max(0, e.durationMinutes || 0);
    sessions++;
  }
  return { minutes, sessions };
}

/** 0 → "0 min", 95 → "1 h 35 min", 120 → "2 h" */
export function minutesLabel(total: number): string {
  const m = Math.max(0, Math.round(total));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** "Todos los días", "Lun, Mié y Vie", "Fines de semana" */
export function frequencyLabel(frequency: 'once' | 'daily' | 'custom', repeatDays?: number[]): string {
  if (frequency === 'daily') return 'Todos los días';
  if (frequency === 'once') return 'Una vez';
  const days = Array.from(new Set(repeatDays ?? [])).sort((a, b) => a - b);
  if (!days.length) return 'Sin días elegidos';
  if (days.length === 7) return 'Todos los días';
  if (days.join() === '1,2,3,4,5') return 'De lunes a viernes';
  if (days.join() === '0,6') return 'Fines de semana';
  // Lunes primero, domingo al final
  const ordered = [...days.filter((d) => d !== 0), ...days.filter((d) => d === 0)];
  if (ordered.length === 1) return `Los ${DAY_LONG[ordered[0]]}`;
  const names = ordered.map((d) => DAY_SHORT[d]);
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** Metas activas primero por fecha objetivo (las sin fecha al final), luego por creación */
export function sortActiveGoals(goals: Goal[]): Goal[] {
  return goals
    .filter((g) => !g.archived && !g.completedAt)
    .sort((a, b) => {
      if (a.targetDate && b.targetDate) return a.targetDate < b.targetDate ? -1 : a.targetDate > b.targetDate ? 1 : 0;
      if (a.targetDate) return -1;
      if (b.targetDate) return 1;
      return a.createdAt - b.createdAt;
    });
}

/** Metas logradas, la más reciente primero */
export const completedGoals = (goals: Goal[]): Goal[] =>
  goals.filter((g) => !g.archived && !!g.completedAt).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
