/**
 * Modo Atención Plena — lógica pura de una sesión de enfoque.
 *
 * El tiempo se calcula siempre a partir de marcas de tiempo reales
 * (Date.now()), nunca contando ticks: si el teléfono bloquea la pantalla o la
 * app pasa a segundo plano, al volver el reloj muestra el tiempo correcto.
 */
import type { DateKey } from '@/shared/utils/date';
import type { AuditEntry } from '@/features/audit/types';
import type { FocusTarget } from './focus.types';

/** Opciones rápidas cuando la actividad no trae duración. null = Libre (sin límite) */
export const DURATION_CHOICES: (number | null)[] = [15, 25, 45, null];

/** Por debajo de 1 minuto la sesión no se guarda */
export const MIN_SAVE_MINUTES = 1;

/** Duración máxima que se acepta como "del plan" (más larga se trata como Libre) */
export const MAX_PLANNED_MINUTES = 240;

const MINUTE = 60_000;

export interface FocusSession {
  id: string;
  target: FocusTarget;
  /** Minutos planeados; null = Libre (cuenta hacia arriba sin límite) */
  plannedMin: number | null;
  /** Día de Hoy desde el que se abrió, para marcar la actividad como lista */
  dateKey: DateKey;
  /** Primera vez que arrancó (ms) */
  startedAt: number;
  /** Desde cuándo corre el tramo actual; null si está en pausa */
  runningSince: number | null;
  /** Tiempo acumulado en tramos anteriores (ms) */
  accumulatedMs: number;
}

export interface FocusClock {
  /** Tiempo enfocado (ms), sin pasar de lo planeado */
  elapsedMs: number;
  /** Lo que falta (ms) si hay duración planeada; null en Libre */
  remainingMs: number | null;
  /** Se cumplió el tiempo planeado */
  finished: boolean;
  paused: boolean;
}

/** Duración por defecto: la de la actividad si es razonable; si no, hay que elegir (undefined) */
export function defaultPlannedMin(target: Pick<FocusTarget, 'plannedMin'>): number | undefined {
  const p = target.plannedMin;
  if (typeof p !== 'number' || !Number.isFinite(p)) return undefined;
  const rounded = Math.round(p);
  return rounded >= 1 && rounded <= MAX_PLANNED_MINUTES ? rounded : undefined;
}

export function startSession(
  id: string,
  target: FocusTarget,
  plannedMin: number | null,
  dateKey: DateKey,
  now: number
): FocusSession {
  return { id, target, plannedMin, dateKey, startedAt: now, runningSince: now, accumulatedMs: 0 };
}

export function focusClock(s: FocusSession, now: number): FocusClock {
  const raw = s.accumulatedMs + (s.runningSince !== null ? Math.max(0, now - s.runningSince) : 0);
  if (s.plannedMin === null) {
    return { elapsedMs: raw, remainingMs: null, finished: false, paused: s.runningSince === null };
  }
  const planned = s.plannedMin * MINUTE;
  const elapsedMs = Math.min(raw, planned);
  const finished = raw >= planned;
  return {
    elapsedMs,
    remainingMs: planned - elapsedMs,
    finished,
    // Al cumplirse el tiempo ya no corre
    paused: s.runningSince === null || finished,
  };
}

export function pauseSession(s: FocusSession, now: number): FocusSession {
  if (s.runningSince === null) return s;
  return { ...s, accumulatedMs: focusClock(s, now).elapsedMs, runningSince: null };
}

export function resumeSession(s: FocusSession, now: number): FocusSession {
  if (s.runningSince !== null || focusClock(s, now).finished) return s;
  return { ...s, runningSince: now };
}

/** Cuándo se cumple el tiempo (para el aviso en segundo plano); null si está en pausa o es Libre */
export function sessionEndsAt(s: FocusSession): number | null {
  if (s.plannedMin === null || s.runningSince === null) return null;
  return s.runningSince + (s.plannedMin * MINUTE - s.accumulatedMs);
}

/** Minutos completos que se guardan */
export const minutesFocused = (elapsedMs: number): number => Math.floor(Math.max(0, elapsedMs) / MINUTE);

/** Categoría del historial de enfoque según la actividad */
export function focusCategory(target: Pick<FocusTarget, 'kind' | 'goalId'>): string {
  if (target.goalId) return 'Metas';
  if (target.kind === 'class' || target.kind === 'study') return 'Estudio';
  if (target.kind === 'routine') return 'Rutina';
  return 'Trabajo';
}

/** Registro para el historial real de enfoque, o null si no llega al mínimo */
export function focusEntryFor(s: FocusSession, now: number): Omit<AuditEntry, 'id'> | null {
  const minutes = minutesFocused(focusClock(s, now).elapsedMs);
  if (minutes < MIN_SAVE_MINUTES) return null;
  return {
    timestamp: now,
    type: 'focus',
    durationMinutes: minutes,
    category: focusCategory(s.target),
    note: s.target.title,
    goalId: s.target.goalId ?? null,
    stepId: s.target.kind === 'step' ? s.target.id : null,
  };
}

/** "24:59" o "1:05:00". En cuenta regresiva se redondea hacia arriba (empieza en 25:00) */
export function formatClock(ms: number, roundUp = false): string {
  const secs = Math.max(0, ms) / 1000;
  const total = roundUp ? Math.ceil(secs) : Math.floor(secs);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "25 min", "1 h", "1 h 30 min" */
export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
