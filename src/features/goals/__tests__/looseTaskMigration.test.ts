const mockSchedule = jest.fn(async () => null);
const mockCancel = jest.fn(async () => undefined);
jest.mock('@/services/notifications/notificationService', () => ({
  scheduleTaskReminder: (...a: unknown[]) => (mockSchedule as jest.Mock)(...a),
  cancelTaskReminder: (...a: unknown[]) => (mockCancel as jest.Mock)(...a),
}));

import { useTasksStore, type Task } from '@/features/tasks/tasks.store';
import { useGoalsStore } from '../goals.store';
import { moveLooseTasksToSteps, startLooseTaskMigration } from '../looseTaskMigration';
import { stepReminderDate } from '../stepReminders';

const base = { priority: 'normal', tag: 'personal', category: 'carrera', completed: false, createdAt: Date.now() } as const;

beforeEach(() => {
  useGoalsStore.setState({ goals: [], steps: [] });
  useTasksStore.setState({ tasks: [] });
  mockSchedule.mockClear();
  mockCancel.mockClear();
});

describe('tareas sueltas → pasos', () => {
  it('mueve solo las de una vez, sin duplicar, y deja las rutinas', () => {
    useTasksStore.setState({
      tasks: [
        { ...base, id: 't1', title: 'Entregar informe', frequency: 'once' },
        { ...base, id: 'r1', title: 'Agua', frequency: 'daily' },
      ] as Task[],
    });
    expect(moveLooseTasksToSteps()).toBe(1);
    expect(useTasksStore.getState().tasks.map((t) => t.id)).toEqual(['r1']);
    expect(useGoalsStore.getState().steps).toHaveLength(1);
    expect(useGoalsStore.getState().steps[0]).toMatchObject({ title: 'Entregar informe', goalId: null, sourceTaskId: 't1' });
    expect(moveLooseTasksToSteps()).toBe(0);
    expect(mockCancel).toHaveBeenCalledWith('t1');
  });

  it('vigila: una tarea de una vez creada después también pasa a ser paso', () => {
    const stop = startLooseTaskMigration();
    useTasksStore.getState().addTask({ title: 'Comprar pan', frequency: 'once' });
    expect(useTasksStore.getState().tasks).toHaveLength(0);
    expect(useGoalsStore.getState().steps.map((s) => s.title)).toEqual(['Comprar pan']);
    stop();
  });
});

describe('recordatorios de pasos', () => {
  const now = new Date(2026, 11, 10, 9, 0);
  const step = { id: 's', goalId: null, title: 'x', order: 0, done: false, doneAt: null, createdAt: 0 };

  it('solo con fecha y hora futuras y sin hacer', () => {
    expect(stepReminderDate({ ...step, scheduledDate: '2026-12-10', scheduledTime: '18:30' }, now)).toEqual(new Date(2026, 11, 10, 18, 30));
    expect(stepReminderDate({ ...step, scheduledDate: '2026-12-10', scheduledTime: '08:00' }, now)).toBeNull();
    expect(stepReminderDate({ ...step, scheduledDate: '2026-12-10', scheduledTime: null }, now)).toBeNull();
    expect(stepReminderDate({ ...step, done: true, scheduledDate: '2026-12-11', scheduledTime: '08:00' }, now)).toBeNull();
  });
});
