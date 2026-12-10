/**
 * Tareas de una sola vez → Pasos sueltos (goalId null).
 *
 * Se ejecuta al entrar a la app y cada vez que aparece una tarea de una sola vez
 * (creada desde Hábitos, llegada de la nube o de una versión anterior). Primero
 * importa (idempotente por sourceTaskId) y solo después quita las tareas ya
 * importadas, así nunca se pierde una. Quitar la tarea cancela su recordatorio;
 * el paso programa el suyo.
 */
import { useTasksStore } from '@/features/tasks/tasks.store';
import { useGoalsStore } from './goals.store';

export function moveLooseTasksToSteps(): number {
  const loose = useTasksStore.getState().tasks.filter((t) => t.frequency === 'once');
  if (!loose.length) return 0;
  useGoalsStore.getState().importLooseTasks(loose);
  const imported = new Set(useGoalsStore.getState().steps.map((s) => s.sourceTaskId).filter(Boolean));
  const moved = loose.filter((t) => imported.has(t.id));
  moved.forEach((t) => useTasksStore.getState().removeTask(t.id));
  return moved.length;
}

/** Arranca la migración y la vigilancia; devuelve la función para detenerla */
export function startLooseTaskMigration(): () => void {
  let running = false;
  const run = () => {
    if (running) return;
    if (!useTasksStore.persist.hasHydrated() || !useGoalsStore.persist.hasHydrated()) return;
    running = true;
    try {
      moveLooseTasksToSteps();
    } finally {
      running = false;
    }
  };
  const unsubs = [
    useTasksStore.persist.onFinishHydration(run),
    useGoalsStore.persist.onFinishHydration(run),
    useTasksStore.subscribe((state, prev) => {
      if (state.tasks !== prev.tasks) run();
    }),
  ];
  run();
  return () => unsubs.forEach((u) => u());
}
