import type { Category } from '@/features/tasks/tasks.store';
import type { DateKey } from '@/shared/utils/date';

/** Lo que el usuario quiere lograr a mediano o largo plazo */
export interface Goal {
  id: string;
  title: string;
  /** Área de vida (mismas 7 que las rutinas); null si no aplica */
  area: Category | null;
  /** Fecha objetivo local YYYY-MM-DD */
  targetDate: DateKey | null;
  notes?: string;
  createdAt: number;
  /** Cuándo se dio por lograda */
  completedAt: number | null;
  archived: boolean;
}

/** Una acción concreta. Con goalId null es un paso suelto (antes "tarea"). */
export interface Step {
  id: string;
  goalId: string | null;
  title: string;
  /** Posición dentro de su meta (o de los pasos sueltos): 0, 1, 2… */
  order: number;
  done: boolean;
  doneAt: number | null;
  /** Día local YYYY-MM-DD en que aparece en Hoy; null = pendiente sin fecha */
  scheduledDate?: DateKey | null;
  /** Hora local HH:mm; solo tiene sentido con scheduledDate */
  scheduledTime?: string | null;
  /** Duración estimada en minutos (Modo Atención Plena) */
  durationMin?: number | null;
  notes?: string;
  createdAt: number;
  /** id de la tarea de la que se importó (evita importarla dos veces) */
  sourceTaskId?: string;
}

export interface NewGoalInput {
  title: string;
  area?: Category | null;
  targetDate?: DateKey | null;
  notes?: string;
}

export interface NewStepInput {
  title: string;
  goalId?: string | null;
  scheduledDate?: DateKey | null;
  scheduledTime?: string | null;
  durationMin?: number | null;
  notes?: string;
}

export type GoalPatch = Partial<Pick<Goal, 'title' | 'area' | 'targetDate' | 'notes' | 'archived'>>;
export type StepPatch = Partial<
  Pick<Step, 'title' | 'goalId' | 'scheduledDate' | 'scheduledTime' | 'durationMin' | 'notes'>
>;

export interface GoalProgress {
  done: number;
  total: number;
  /** 0–100, entero */
  percent: number;
}
