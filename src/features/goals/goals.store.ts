/**
 * Metas y Pasos (rediseño UX, fase 1).
 *
 * - Meta: lo que el usuario quiere lograr; su progreso sale de sus pasos.
 * - Paso: acción concreta con `order` dentro de su meta. Con goalId null es un
 *   paso suelto (las antiguas tareas de una sola vez).
 *
 * Persistido en AsyncStorage ('goals-storage') y respaldado por cloudSync.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dedupeIds, newId } from '@/shared/utils/id';
import { isDateKey } from '@/shared/utils/date';
import type { Task } from '@/features/tasks/tasks.store';
import type { Goal, GoalPatch, NewGoalInput, NewStepInput, Step, StepPatch } from './goals.types';
import { moveStepTo, nextOrder, normalizeSchedule, renumberGroup, taskToStep } from './goals.logic';
import { syncStepReminder } from './stepReminders';

export interface GoalsState {
  goals: Goal[];
  steps: Step[];

  /** Crea la meta y devuelve su id; null si el título está vacío */
  addGoal: (input: NewGoalInput) => string | null;
  updateGoal: (id: string, patch: GoalPatch) => void;
  /** Marca (o desmarca) la meta como lograda */
  setGoalCompleted: (id: string, completed: boolean) => void;
  /**
   * Elimina la meta. Por defecto elimina también sus pasos;
   * con keepSteps los deja como pasos sueltos.
   */
  removeGoal: (id: string, options?: { keepSteps?: boolean }) => void;

  /** Crea el paso al final de su grupo y devuelve su id; null si el título está vacío */
  addStep: (input: NewStepInput) => string | null;
  updateStep: (id: string, patch: StepPatch) => void;
  toggleStep: (id: string) => void;
  removeStep: (id: string) => void;
  /** Mueve el paso a otra posición dentro de su meta */
  moveStep: (id: string, toIndex: number) => void;
  /** Agenda el paso en un día (y hora opcional); null lo deja sin fecha */
  scheduleStep: (id: string, date: string | null, time?: string | null) => void;

  /**
   * Convierte tareas de una sola vez en pasos sueltos (goalId null).
   * Idempotente por sourceTaskId; devuelve cuántas importó.
   * Se ejecuta cuando Hoy y Metas pasen a leer pasos (fases 2 y 4).
   */
  importLooseTasks: (tasks: Task[]) => number;
}

export const useGoalsStore = create<GoalsState>()(
  persist(
    (set, get) => {
      /** Reprograma o cancela el recordatorio tras cambiar un paso */
      const remind = (...ids: string[]) =>
        ids.forEach((id) => void syncStepReminder(id, get().steps.find((st) => st.id === id)));

      return {
      goals: [],
      steps: [],

      addGoal: (input) => {
        const title = input.title.trim();
        if (!title) return null;
        const goal: Goal = {
          id: newId(),
          title,
          area: input.area ?? null,
          targetDate: isDateKey(input.targetDate) ? input.targetDate : null,
          notes: input.notes?.trim() || undefined,
          createdAt: Date.now(),
          completedAt: null,
          archived: false,
        };
        set((s) => ({ goals: [...s.goals, goal] }));
        return goal.id;
      },

      updateGoal: (id, patch) =>
        set((s) => ({
          goals: s.goals.map((g) => {
            if (g.id !== id) return g;
            const next = { ...g, ...patch };
            if (patch.title !== undefined) next.title = patch.title.trim() || g.title;
            if (patch.targetDate !== undefined) next.targetDate = isDateKey(patch.targetDate) ? patch.targetDate : null;
            return next;
          }),
        })),

      setGoalCompleted: (id, completed) =>
        set((s) => ({
          goals: s.goals.map((g) => (g.id === id ? { ...g, completedAt: completed ? Date.now() : null } : g)),
        })),

      removeGoal: (id, options) => {
        const removed = options?.keepSteps ? [] : get().steps.filter((st) => st.goalId === id).map((st) => st.id);
        set((s) => {
          const goals = s.goals.filter((g) => g.id !== id);
          if (!options?.keepSteps) return { goals, steps: s.steps.filter((st) => st.goalId !== id) };
          // Los pasos pasan al final de los pasos sueltos, en su orden
          let order = nextOrder(s.steps, null);
          const own = new Set(
            s.steps
              .filter((st) => st.goalId === id)
              .sort((a, b) => a.order - b.order)
              .map((st) => st.id)
          );
          const reorder = new Map(Array.from(own).map((sid) => [sid, order++]));
          return {
            goals,
            steps: s.steps.map((st) => (own.has(st.id) ? { ...st, goalId: null, order: reorder.get(st.id)! } : st)),
          };
        });
        remind(...removed);
      },

      addStep: (input) => {
        const title = input.title.trim();
        if (!title) return null;
        const goalId = input.goalId ?? null;
        if (goalId && !get().goals.some((g) => g.id === goalId)) return null;
        const step: Step = {
          id: newId(),
          goalId,
          title,
          order: nextOrder(get().steps, goalId),
          done: false,
          doneAt: null,
          ...normalizeSchedule(input.scheduledDate, input.scheduledTime),
          durationMin: input.durationMin ?? null,
          notes: input.notes?.trim() || undefined,
          createdAt: Date.now(),
        };
        set((s) => ({ steps: [...s.steps, step] }));
        remind(step.id);
        return step.id;
      },

      updateStep: (id, patch) => {
        set((s) => {
          const current = s.steps.find((st) => st.id === id);
          if (!current) return s;
          const next: Step = { ...current, ...patch };
          if (patch.title !== undefined) next.title = patch.title.trim() || current.title;
          if (patch.scheduledDate !== undefined || patch.scheduledTime !== undefined) {
            Object.assign(
              next,
              normalizeSchedule(
                patch.scheduledDate !== undefined ? patch.scheduledDate : current.scheduledDate,
                patch.scheduledTime !== undefined ? patch.scheduledTime : current.scheduledTime
              )
            );
          }
          const movedGroup = patch.goalId !== undefined && patch.goalId !== current.goalId;
          if (movedGroup) next.order = nextOrder(s.steps, next.goalId);
          let steps = s.steps.map((st) => (st.id === id ? next : st));
          if (movedGroup) steps = renumberGroup(steps, current.goalId);
          return { steps };
        });
        remind(id);
      },

      toggleStep: (id) => {
        set((s) => ({
          steps: s.steps.map((st) =>
            st.id === id ? { ...st, done: !st.done, doneAt: st.done ? null : Date.now() } : st
          ),
        }));
        remind(id);
      },

      removeStep: (id) => {
        set((s) => {
          const step = s.steps.find((st) => st.id === id);
          if (!step) return s;
          return { steps: renumberGroup(s.steps.filter((st) => st.id !== id), step.goalId) };
        });
        remind(id);
      },

      moveStep: (id, toIndex) => set((s) => ({ steps: moveStepTo(s.steps, id, toIndex) })),

      scheduleStep: (id, date, time = null) => {
        set((s) => ({
          steps: s.steps.map((st) => (st.id === id ? { ...st, ...normalizeSchedule(date, time) } : st)),
        }));
        remind(id);
      },

      importLooseTasks: (tasks) => {
        const imported = new Set(get().steps.map((st) => st.sourceTaskId).filter(Boolean));
        let order = nextOrder(get().steps, null);
        const fresh: Step[] = [];
        [...tasks]
          .sort((a, b) => a.createdAt - b.createdAt)
          .forEach((t) => {
            if (imported.has(t.id)) return;
            const step = taskToStep(t, order);
            if (!step) return;
            fresh.push({ ...step, id: newId() });
            order++;
          });
        if (fresh.length) set((s) => ({ steps: [...s.steps, ...fresh] }));
        remind(...fresh.map((st) => st.id));
        return fresh.length;
      },
    };
    },
    {
      name: 'goals-storage',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: (s) => ({ goals: s.goals, steps: s.steps }),
      migrate: (persisted) => {
        const state = (persisted ?? {}) as Partial<Pick<GoalsState, 'goals' | 'steps'>>;
        return {
          goals: Array.isArray(state.goals) ? dedupeIds(state.goals).items : [],
          steps: Array.isArray(state.steps) ? dedupeIds(state.steps).items : [],
        } as GoalsState;
      },
    }
  )
);

// ── Selectores reutilizables ────────────────────────────────
export { goalProgress, nextStep, overdueSteps, stepsForDate, stepsOfGoal } from './goals.logic';
