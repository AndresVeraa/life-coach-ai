/**
 * Lógica pura de Metas y Pasos (sin store): orden, siguiente paso, progreso,
 * pasos de un día e importación de tareas sueltas.
 */
import { isDateKey, toLocalDateKey, type DateKey } from '@/shared/utils/date';
import type { Task } from '@/features/tasks/tasks.store';
import type { GoalProgress, Step } from './goals.types';

/** HH:mm válido (00:00–23:59) */
export const isTimeHHmm = (v: unknown): v is string => {
  if (typeof v !== 'string') return false;
  const m = /^(\d{2}):(\d{2})$/.exec(v);
  return !!m && Number(m[1]) < 24 && Number(m[2]) < 60;
};

/** Normaliza fecha y hora: sin fecha no hay hora; valores inválidos → null */
export function normalizeSchedule(
  date: DateKey | null | undefined,
  time: string | null | undefined
): { scheduledDate: DateKey | null; scheduledTime: string | null } {
  const scheduledDate = isDateKey(date) ? date : null;
  const scheduledTime = scheduledDate && isTimeHHmm(time) ? time : null;
  return { scheduledDate, scheduledTime };
}

/** Pasos de una meta (o sueltos con null), ordenados */
export function stepsOfGoal(steps: Step[], goalId: string | null): Step[] {
  return steps.filter((s) => s.goalId === goalId).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

/** Siguiente paso pendiente de una meta, según su orden */
export function nextStep(steps: Step[], goalId: string): Step | null {
  return stepsOfGoal(steps, goalId).find((s) => !s.done) ?? null;
}

export function goalProgress(steps: Step[], goalId: string): GoalProgress {
  const own = steps.filter((s) => s.goalId === goalId);
  const done = own.filter((s) => s.done).length;
  return { done, total: own.length, percent: own.length ? Math.round((done / own.length) * 100) : 0 };
}

/** Orden para un paso nuevo al final de su grupo */
export function nextOrder(steps: Step[], goalId: string | null): number {
  const own = steps.filter((s) => s.goalId === goalId);
  return own.length ? Math.max(...own.map((s) => s.order)) + 1 : 0;
}

/** Reasigna 0..n-1 dentro de un grupo, respetando el orden actual */
export function renumberGroup(steps: Step[], goalId: string | null): Step[] {
  const ordered = stepsOfGoal(steps, goalId);
  const pos = new Map(ordered.map((s, i) => [s.id, i]));
  return steps.map((s) => (pos.has(s.id) && s.order !== pos.get(s.id) ? { ...s, order: pos.get(s.id)! } : s));
}

/** Mueve un paso a la posición `toIndex` de su grupo (acotada) y renumera */
export function moveStepTo(steps: Step[], stepId: string, toIndex: number): Step[] {
  const step = steps.find((s) => s.id === stepId);
  if (!step) return steps;
  const group = stepsOfGoal(steps, step.goalId).filter((s) => s.id !== stepId);
  const idx = Math.max(0, Math.min(Math.trunc(toIndex), group.length));
  group.splice(idx, 0, step);
  const pos = new Map(group.map((s, i) => [s.id, i]));
  return steps.map((s) => (pos.has(s.id) && s.order !== pos.get(s.id) ? { ...s, order: pos.get(s.id)! } : s));
}

/** Pasos agendados ese día: primero los que tienen hora (por hora), luego el resto por orden */
export function stepsForDate(steps: Step[], dateKey: DateKey): Step[] {
  return steps
    .filter((s) => s.scheduledDate === dateKey)
    .sort((a, b) => {
      const ta = a.scheduledTime ?? '99:99';
      const tb = b.scheduledTime ?? '99:99';
      return ta < tb ? -1 : ta > tb ? 1 : a.order - b.order || a.createdAt - b.createdAt;
    });
}

/** Pasos pendientes con fecha anterior a hoy */
export function overdueSteps(steps: Step[], todayKey: DateKey): Step[] {
  return steps.filter((s) => !s.done && !!s.scheduledDate && s.scheduledDate < todayKey);
}

/**
 * Tarea de una sola vez → paso suelto (goalId null). Conserva fecha y hora:
 * - con scheduledTimestamp: ese día y esa hora;
 * - con reminderTime: el día en que se creó (así la mostraba Hoy) a esa hora;
 * - sin nada: pendiente sin fecha.
 * Devuelve null si la tarea es una rutina (esas se quedan como rutinas).
 */
export function taskToStep(task: Task, order: number): Omit<Step, 'id'> | null {
  if (task.frequency !== 'once') return null;
  let date: DateKey | null = null;
  let time: string | null = null;
  if (task.scheduledTimestamp) {
    const d = new Date(task.scheduledTimestamp);
    date = toLocalDateKey(d);
    time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } else if (task.reminderTime) {
    date = toLocalDateKey(new Date(task.createdAt));
    time = task.reminderTime.length === 4 ? `0${task.reminderTime}` : task.reminderTime;
  }
  const sched = normalizeSchedule(date, time);
  return {
    goalId: null,
    title: task.title,
    order,
    done: task.completed,
    doneAt: task.completed ? task.lastCompletedDate ?? null : null,
    ...sched,
    durationMin: null,
    createdAt: task.createdAt,
    sourceTaskId: task.id,
  };
}
