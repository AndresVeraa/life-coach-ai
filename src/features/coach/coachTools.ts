/**
 * Herramientas del Coach (fase 5): lo único con lo que el Coach cambia la app.
 *
 * Cada herramienta crea o mueve algo real en los stores y devuelve un
 * ActionResult con el id de lo que tocó. Con ese id el chat pinta una tarjeta
 * con "Ver en Hoy" / "Ver en Metas" y "Deshacer".
 *
 * Si cambias una herramienta, cambia también su descripción en el prompt de
 * geminiService.ts (getSystemPrompt).
 */
import { useTasksStore, type Category } from '@/features/tasks/tasks.store';
import { useScheduleStore, SCHEDULE_COLORS } from '@/store/schedule.store';
import { useGoalsStore } from '@/features/goals/goals.store';
import { isTimeHHmm } from '@/features/goals/goals.logic';
import { nextDateForDayIndex } from '@/features/home/commitments';
import { addDaysToKey, dayIndexOfKey, diffDaysKeys, isDateKey, todayKey, type DateKey } from '@/shared/utils/date';

export type ActionEntityType = 'rutina' | 'compromiso' | 'meta' | 'paso';

export interface ActionResult {
  tool: string;
  /** Resumen en texto (también para mensajes guardados antes de la fase 5) */
  label: string;
  success: boolean;
  entityType?: ActionEntityType;
  entityId?: string;
  /** Día local en que aparece en Hoy, si aplica */
  date?: DateKey;
  /** Nombre de lo creado o movido */
  title?: string;
  /** Hora HH:mm, si tiene */
  time?: string | null;
  /** Línea extra de la tarjeta: "3 pasos", "Todos los días" */
  detail?: string;
  /** "Mover paso": dónde estaba, para deshacer */
  previous?: { date: DateKey | null; time: string | null };
  /** El usuario tocó "Deshacer" */
  undone?: boolean;
}

export interface ToolCall {
  name: string;
  args: any;
}

const AREAS: Category[] = ['cuerpo', 'mente', 'carrera', 'alma', 'deporte', 'cuidado', 'hidratacion'];
const asArea = (v: unknown): Category | null => (AREAS.includes(v as Category) ? (v as Category) : null);
const asText = (v: unknown, max = 120): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const asTime = (v: unknown): string | null => (isTimeHHmm(v) ? v : null);

const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MAX_STEPS = 7;

/** Fecha válida desde hoy; las pasadas o inválidas pasan a hoy */
export function futureDate(v: unknown, today: DateKey): DateKey {
  return isDateKey(v) && diffDaysKeys(today, v) >= 0 ? v : today;
}

/** "08:30" desde 8.5; null si no es una hora del día */
export function hoursToHHmm(h: unknown): string | null {
  if (typeof h !== 'number' || !Number.isFinite(h) || h < 0 || h >= 24) return null;
  const total = Math.round(h * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

const hhmmToHours = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h + m / 60;
};

const fail = (tool: string, label: string): ActionResult => ({ tool, label, success: false });

/** Todas las acciones de los bloques ```json de la respuesta, y el texto sin ellos */
export function parseToolCalls(rawText: string): { text: string; toolCalls: ToolCall[] } {
  const toolCalls: ToolCall[] = [];
  const re = /```json\s*\n?([\s\S]*?)\n?\s*```/g;
  let text = rawText;
  for (const match of rawText.matchAll(re)) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const list = Array.isArray(parsed) ? parsed : [parsed];
      list.forEach((c) => {
        if (c && typeof c.tool === 'string' && c.args && typeof c.args === 'object') {
          toolCalls.push({ name: c.tool, args: c.args });
        }
      });
      text = text.replace(match[0], '');
    } catch (e) {
      console.warn('No se pudo leer una acción del Coach:', e);
    }
  }
  return { text: text.replace(/\n{3,}/g, '\n\n').trim(), toolCalls };
}

// ── Herramientas ───────────────────────────────────────────

function addGoal(args: any, today: DateKey): ActionResult {
  const title = asText(args.title);
  if (!title) return fail('add_goal', 'No pude crear la meta: le faltó el nombre.');
  const goals = useGoalsStore.getState();
  const targetDate = isDateKey(args.targetDate) && diffDaysKeys(today, args.targetDate) >= 0 ? args.targetDate : null;
  const goalId = goals.addGoal({ title, area: asArea(args.area ?? args.category), targetDate });
  if (!goalId) return fail('add_goal', 'No pude crear la meta.');

  const stepTitles: string[] = (Array.isArray(args.steps) ? args.steps : [])
    .map((s: unknown) => asText(typeof s === 'object' && s ? (s as { title?: unknown }).title : s))
    .filter(Boolean)
    .slice(0, MAX_STEPS);
  const firstTime = asTime(args.firstStepTime);
  stepTitles.forEach((stepTitle, i) =>
    goals.addStep({
      title: stepTitle,
      goalId,
      // El primer paso va a Hoy: la meta empieza hoy mismo
      scheduledDate: i === 0 ? today : null,
      scheduledTime: i === 0 ? firstTime : null,
    })
  );
  const n = stepTitles.length;
  return {
    tool: 'add_goal',
    label: `Meta "${title}" creada${n ? ` con ${n} ${n === 1 ? 'paso' : 'pasos'}` : ''}`,
    success: true,
    entityType: 'meta',
    entityId: goalId,
    title,
    date: n ? today : undefined,
    time: n ? firstTime : null,
    detail: n
      ? `${n} ${n === 1 ? 'paso' : 'pasos'} · el primero, hoy${firstTime ? ` a las ${firstTime}` : ''}`
      : 'Sin pasos todavía',
  };
}

function addStep(args: any, today: DateKey): ActionResult {
  const title = asText(args.title);
  if (!title) return fail('add_step', 'No pude crear el paso: le faltó el nombre.');
  const goals = useGoalsStore.getState();
  const goalId = typeof args.goalId === 'string' && goals.goals.some((g) => g.id === args.goalId) ? args.goalId : null;
  const date = futureDate(args.date, today);
  const time = asTime(args.time ?? args.reminderTime);
  const stepId = goals.addStep({ title, goalId, scheduledDate: date, scheduledTime: time });
  if (!stepId) return fail('add_step', 'No pude crear el paso.');
  const goalTitle = goalId ? goals.goals.find((g) => g.id === goalId)?.title : null;
  return {
    tool: 'add_step',
    label: `Paso "${title}" agregado`,
    success: true,
    entityType: 'paso',
    entityId: stepId,
    title,
    date,
    time,
    detail: goalTitle ? `De la meta "${goalTitle}"` : undefined,
  };
}

function scheduleStep(args: any, today: DateKey): ActionResult {
  const goals = useGoalsStore.getState();
  const step = goals.steps.find((s) => s.id === args.stepId);
  if (!step) return fail('schedule_step', 'No encontré ese paso para moverlo.');
  if (step.done) return fail('schedule_step', `"${step.title}" ya está hecho.`);
  const date = futureDate(args.date, today);
  const time = asTime(args.time);
  const previous = { date: step.scheduledDate ?? null, time: step.scheduledTime ?? null };
  goals.scheduleStep(step.id, date, time);
  return {
    tool: 'schedule_step',
    label: `"${step.title}" acomodado`,
    success: true,
    entityType: 'paso',
    entityId: step.id,
    title: step.title,
    date,
    time,
    previous,
  };
}

function addRoutine(args: any, today: DateKey): ActionResult {
  // "Una sola vez" no es una rutina: es un paso para hoy
  if (args.frequency === 'once') return { ...addStep({ ...args, date: today }, today), tool: 'add_routine' };
  const title = asText(args.title);
  if (!title) return fail('add_routine', 'No pude crear la rutina: le faltó el nombre.');
  const days: number[] = Array.isArray(args.days ?? args.repeatDays)
    ? Array.from(new Set<number>((args.days ?? args.repeatDays).filter((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))).sort()
    : [];
  const custom = args.frequency === 'custom' && days.length > 0 && days.length < 7;
  const reminderTime = asTime(args.reminderTime ?? args.time) ?? undefined;
  const entityId = useTasksStore.getState().addTask({
    title,
    category: asArea(args.area ?? args.category) ?? 'cuidado',
    frequency: custom ? 'custom' : 'daily',
    ...(custom ? { repeatDays: days } : {}),
    reminderTime,
    priority: 'normal',
    tag: 'personal',
  });
  const freq = custom ? days.map((d) => DAY_NAMES[d].slice(0, 3)).join(', ') : 'Todos los días';
  return {
    tool: 'add_routine',
    label: `Rutina "${title}" creada`,
    success: true,
    entityType: 'rutina',
    entityId,
    title,
    time: reminderTime ?? null,
    detail: freq.charAt(0).toUpperCase() + freq.slice(1),
  };
}

function addCommitment(args: any, today: DateKey): ActionResult {
  const title = asText(args.title);
  if (!title) return fail('add_commitment', 'No pude agendar: le faltó el nombre.');
  const dayIndex = Number.isInteger(args.dayIndex) && args.dayIndex >= 0 && args.dayIndex <= 6 ? args.dayIndex : null;
  // Fecha exacta si llega; si no, el próximo día de la semana pedido (hoy incluido)
  const date = isDateKey(args.date) ? futureDate(args.date, today) : dayIndex !== null ? nextDateForDayIndex(today, dayIndex) : today;
  const time = asTime(args.time) ?? hoursToHHmm(args.startHour) ?? '09:00';
  const startHour = Math.min(23.5, Math.max(0, Math.round(hhmmToHours(time) * 2) / 2));
  const durationH =
    typeof args.durationMin === 'number' ? args.durationMin / 60 : typeof args.duration === 'number' ? args.duration : 1;
  const duration = Math.min(8, Math.max(0.5, Math.round(durationH * 2) / 2));
  const schedule = useScheduleStore.getState();
  const entityId = schedule.addBlock({
    title,
    date,
    repeatsWeekly: args.repeatsWeekly === true,
    startHour,
    duration,
    color: SCHEDULE_COLORS[schedule.blocks.length % SCHEDULE_COLORS.length],
    type: args.type === 'class' ? 'class' : 'other',
  });
  const shownTime = hoursToHHmm(startHour);
  return {
    tool: 'add_commitment',
    label: `"${title}" agendado`,
    success: true,
    entityType: 'compromiso',
    entityId,
    title,
    date,
    time: shownTime,
    detail: `${duration === 1 ? '1 hora' : `${String(duration).replace('.', ',')} horas`}${args.repeatsWeekly === true ? ' · cada semana' : ''}`,
  };
}

/** Ejecuta una herramienta del Coach contra los stores reales */
export function executeToolCall(call: ToolCall, today: DateKey = todayKey()): ActionResult {
  const args = call.args && typeof call.args === 'object' ? call.args : null;
  if (!args) return fail(call.name, 'La acción llegó incompleta.');
  try {
    switch (call.name) {
      case 'add_goal':
        return addGoal(args, today);
      case 'add_step':
        return addStep(args, today);
      case 'schedule_step':
        return scheduleStep(args, today);
      case 'add_routine':
      case 'add_habit': // nombre anterior a la fase 5
        return addRoutine(args, today);
      case 'add_commitment':
      case 'add_schedule_block': // nombre anterior a la fase 5
        return addCommitment(args, today);
      default:
        return fail(call.name, 'El Coach pidió una acción que la app no conoce.');
    }
  } catch (e) {
    console.error('Error ejecutando herramienta del Coach:', e);
    return fail(call.name, 'Algo salió mal al hacer el cambio.');
  }
}

/** ¿Sigue existiendo lo que creó o movió la acción? */
export function actionTargetExists(action: ActionResult): boolean {
  const id = action.entityId;
  if (!id) return false;
  switch (action.entityType) {
    case 'meta':
      return useGoalsStore.getState().goals.some((g) => g.id === id);
    case 'paso':
      return useGoalsStore.getState().steps.some((s) => s.id === id);
    case 'rutina':
      return useTasksStore.getState().tasks.some((t) => t.id === id);
    case 'compromiso':
      return useScheduleStore.getState().blocks.some((b) => b.id === id);
    default:
      return false;
  }
}

/**
 * Deshace la acción: borra lo creado (una meta se lleva sus pasos) o devuelve
 * el paso movido a donde estaba. Devuelve false si no había nada que deshacer.
 */
export function undoAction(action: ActionResult): boolean {
  if (!action.success || action.undone || !action.entityId) return false;
  const id = action.entityId;
  if (!actionTargetExists(action)) return false;
  switch (action.entityType) {
    case 'meta':
      useGoalsStore.getState().removeGoal(id);
      return true;
    case 'paso':
      if (action.previous) useGoalsStore.getState().scheduleStep(id, action.previous.date, action.previous.time);
      else useGoalsStore.getState().removeStep(id);
      return true;
    case 'rutina':
      useTasksStore.getState().removeTask(id);
      return true;
    case 'compromiso':
      useScheduleStore.getState().removeBlock(id);
      return true;
    default:
      return false;
  }
}

/** "Hoy · 10:00", "Mañana", "jueves 17 dic" */
export function whenLabel(date: DateKey | undefined | null, time: string | null | undefined, today: DateKey): string | null {
  if (!date) return time ? `A las ${time}` : null;
  const diff = diffDaysKeys(today, date);
  const [y, m, d] = date.split('-').map(Number);
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const day =
    diff === 0
      ? 'Hoy'
      : diff === 1
        ? 'Mañana'
        : `${DAY_NAMES[dayIndexOfKey(date)]} ${d} ${months[m - 1]}${date.slice(0, 4) === today.slice(0, 4) ? '' : ` ${y}`}`;
  const cap = day.charAt(0).toUpperCase() + day.slice(1);
  return time ? `${cap} · ${time}` : cap;
}

/** Para el prompt: hoy, mañana y el resto de la semana con su fecha */
export const upcomingDays = (today: DateKey, n = 7): { key: DateKey; name: string }[] =>
  Array.from({ length: n }, (_, i) => {
    const key = addDaysToKey(today, i);
    return { key, name: DAY_NAMES[dayIndexOfKey(key)] };
  });
