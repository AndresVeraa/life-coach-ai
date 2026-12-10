/**
 * Cierre conectado de Modo Atención Plena: saber si la actividad de Hoy ya está
 * lista y marcarla como completada desde la pantalla de enfoque.
 */
import { useGoalsStore } from '@/features/goals/goals.store';
import { useScheduleStore } from '@/store/schedule.store';
import { useUniversityStore } from '@/features/agenda/university.store';
import { useTasksStore } from '@/features/tasks/tasks.store';
import { isBlockDoneOn } from '@/features/home/commitments';
import { todayKey, type DateKey } from '@/shared/utils/date';
import type { FocusTarget } from './focus.types';

/**
 * null: no se puede marcar desde aquí (clases, rutinas de otro día o actividad borrada).
 * true/false: si ya está lista.
 */
export function isFocusTargetDone(target: Pick<FocusTarget, 'kind' | 'id'>, dateKey: DateKey): boolean | null {
  switch (target.kind) {
    case 'step': {
      const step = useGoalsStore.getState().steps.find((s) => s.id === target.id);
      return step ? step.done : null;
    }
    case 'block': {
      const block = useScheduleStore.getState().blocks.find((b) => b.id === target.id);
      return block ? isBlockDoneOn(block, dateKey) : null;
    }
    case 'study': {
      const block = useUniversityStore.getState().studyBlocks.find((b) => b.id === target.id);
      return block ? !!block.isCompleted : null;
    }
    case 'routine': {
      // Las rutinas solo se marcan en el día de hoy
      if (dateKey !== todayKey()) return null;
      const task = useTasksStore.getState().tasks.find((t) => t.id === target.id);
      return task ? task.completed : null;
    }
    default:
      return null;
  }
}

/** Marca la actividad como lista (no la desmarca si ya lo estaba). Devuelve si cambió. */
export function completeFocusTarget(target: Pick<FocusTarget, 'kind' | 'id'>, dateKey: DateKey): boolean {
  if (isFocusTargetDone(target, dateKey) !== false) return false;
  switch (target.kind) {
    case 'step':
      useGoalsStore.getState().toggleStep(target.id);
      return true;
    case 'block':
      useScheduleStore.getState().toggleCompleted(target.id, dateKey);
      return true;
    case 'study':
      useUniversityStore.getState().setStudyBlockCompleted(target.id, true);
      return true;
    case 'routine':
      useTasksStore.getState().toggleTask(target.id);
      return true;
    default:
      return false;
  }
}
