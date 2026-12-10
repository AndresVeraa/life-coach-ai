/**
 * Recordatorio de un paso con fecha y hora: se programa una sola vez a esa hora
 * y se cancela al hacerlo, borrarlo o quitarle la hora. Usa el id del paso.
 */
import { cancelTaskReminder, scheduleTaskReminder } from '@/services/notifications/notificationService';
import { parseDateKey } from '@/shared/utils/date';
import type { Step } from './goals.types';

/** Momento del recordatorio, o null si no corresponde (sin hora, hecho o ya pasado) */
export function stepReminderDate(step: Step | undefined, now: Date = new Date()): Date | null {
  if (!step || step.done || !step.scheduledDate || !step.scheduledTime) return null;
  const [h, m] = step.scheduledTime.split(':').map(Number);
  const at = parseDateKey(step.scheduledDate);
  at.setHours(h, m, 0, 0);
  return at > now ? at : null;
}

export async function syncStepReminder(id: string, step: Step | undefined): Promise<void> {
  try {
    const at = stepReminderDate(step);
    if (!at || !step) {
      await cancelTaskReminder(id);
      return;
    }
    // scheduleTaskReminder cancela el anterior con el mismo id
    await scheduleTaskReminder({
      id,
      title: step.title,
      reminderTime: step.scheduledTime,
      completed: false,
      frequency: 'once',
      triggerDate: at,
    });
  } catch {
    // Sin permisos o sin módulo nativo: el paso sigue funcionando sin aviso
  }
}
