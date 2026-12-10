/**
 * Agenda de un día para Hoy: une compromisos (bloques y clases), bloques de
 * estudio de Universidad, pasos (de metas o sueltos) y rutinas en una sola
 * lista de DayItem. De aquí salen la vista Lista, "Ahora mismo", el progreso
 * de la cabecera y los pasos/rutinas del timeline.
 *
 * Lógica pura: recibe los datos ya leídos de los stores.
 */
import type { DateKey } from '@/shared/utils/date';
import type { ScheduleBlock } from '@/store/schedule.store';
import type { Category, Task } from '@/features/tasks/tasks.store';
import type { DayOfWeek, StudyBlock, Subject } from '@/types/university.types';
import type { AcademicCalendarConfig } from '@/features/agenda/academicCalendar';
import type { Goal, Step } from '@/features/goals/goals.types';
import { commitmentsForDate } from './commitments';
import { isRoutine, isRoutineDueOn } from '@/features/tasks/routines';
import { dayIndexOfKey } from '@/shared/utils/date';

export type DayItemKind = 'block' | 'class' | 'study' | 'step' | 'routine';

export interface DayItem {
  /** Único en el día */
  key: string;
  kind: DayItemKind;
  /** id de la entidad de origen (bloque, materia, bloque de estudio, paso, rutina) */
  id: string;
  title: string;
  /** Línea secundaria: código y aula, meta, área de vida… */
  subtitle?: string;
  /** Minutos desde medianoche; null si no tiene hora */
  startMin: number | null;
  endMin: number | null;
  done: boolean;
  /** Se puede marcar como hecho desde Hoy */
  completable: boolean;
  color?: string;
  goalId?: string | null;
  goalTitle?: string | null;
  category?: Category;
  /** Paso con fecha anterior a hoy, todavía pendiente */
  overdue?: boolean;
  repeatsWeekly?: boolean;
  /** Orden entre pendientes sin hora */
  order?: number;
  /**
   * Duración real que trae la actividad (min). En pasos y rutinas solo si el
   * usuario la indicó: los 30 min de dibujo por defecto no cuentan.
   * undefined = la de startMin–endMin.
   */
  durationMin?: number | null;
}

/** Duración por defecto de pasos y rutinas con hora (min) */
export const DEFAULT_ITEM_MINUTES = 30;

const hhmmToMin = (t: string | null | undefined): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec((t ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
};

const WEEKDAY_BY_INDEX: (DayOfWeek | null)[] = [null, 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

export interface DayAgendaInput {
  dateKey: DateKey;
  todayKey: DateKey;
  blocks: ScheduleBlock[];
  subjects?: Subject[];
  calendar?: Pick<AcademicCalendarConfig, 'semesterStart' | 'semesterEnd' | 'confirmedByUser'> | null;
  studyBlocks?: StudyBlock[];
  steps?: Step[];
  goals?: Goal[];
  tasks?: Task[];
  /** Para saber qué pasos sueltos sin fecha se hicieron hoy */
  isToday?: (ms: number) => boolean;
}

export function buildDayAgenda(input: DayAgendaInput): DayItem[] {
  const { dateKey, todayKey, blocks, subjects = [], calendar = null, studyBlocks = [], steps = [], goals = [], tasks = [] } = input;
  const isToday = dateKey === todayKey;
  const items: DayItem[] = [];

  // 1. Compromisos: bloques del usuario y clases
  commitmentsForDate(dateKey, blocks, subjects, calendar).forEach((c) => {
    items.push({
      key: c.key,
      kind: c.source === 'class' ? 'class' : 'block',
      id: c.sourceId,
      title: c.title,
      subtitle: c.subtitle,
      startMin: c.startMin,
      endMin: c.endMin,
      done: c.completed,
      completable: c.source === 'block',
      color: c.color,
      repeatsWeekly: c.repeatsWeekly,
    });
  });

  // 2. Bloques de estudio (con fecha concreta, o semanales por día)
  const weekday = WEEKDAY_BY_INDEX[dayIndexOfKey(dateKey)];
  studyBlocks.forEach((b) => {
    const matches = b.date ? b.date === dateKey : !!weekday && b.day === weekday;
    if (!matches) return;
    const subject = subjects.find((s) => s.id === b.subjectId);
    if (!subject) return;
    const startMin = hhmmToMin(b.startTime);
    const endMin = hhmmToMin(b.endTime);
    if (startMin === null || endMin === null || endMin <= startMin) return;
    items.push({
      key: `study:${b.id}`,
      kind: 'study',
      id: b.id,
      title: `${b.type === 'repaso' ? 'Repasar' : 'Estudiar'} ${subject.name}`,
      subtitle: subject.code,
      startMin,
      endMin,
      done: b.isCompleted,
      completable: true,
      color: subject.color,
    });
  });

  // 3. Pasos: los de ese día; si es hoy, también los atrasados y los sueltos sin fecha
  const goalTitle = new Map(goals.map((g) => [g.id, g.title]));
  const doneToday = (s: Step) => !!s.doneAt && !!input.isToday?.(s.doneAt);
  steps.forEach((s) => {
    const onDate = s.scheduledDate === dateKey;
    const overdue = isToday && !s.done && !!s.scheduledDate && s.scheduledDate < todayKey;
    const looseUndated = isToday && !s.scheduledDate && s.goalId === null && (!s.done || doneToday(s));
    if (!onDate && !overdue && !looseUndated) return;
    const startMin = onDate ? hhmmToMin(s.scheduledTime) : null;
    const gTitle = s.goalId ? goalTitle.get(s.goalId) ?? null : null;
    items.push({
      key: `step:${s.id}`,
      kind: 'step',
      id: s.id,
      title: s.title,
      subtitle: gTitle ? `Meta: ${gTitle}` : undefined,
      startMin,
      endMin: startMin === null ? null : startMin + (s.durationMin || DEFAULT_ITEM_MINUTES),
      durationMin: s.durationMin || null,
      done: s.done,
      completable: true,
      goalId: s.goalId,
      goalTitle: gTitle,
      overdue: overdue || undefined,
      order: s.order,
    });
  });

  // 4. Rutinas que tocan ese día (el "hecho" de hoy vive en task.completed)
  tasks.forEach((t) => {
    if (!isRoutine(t) || !isRoutineDueOn(t, dateKey)) return;
    const startMin = hhmmToMin(t.reminderTime);
    items.push({
      key: `routine:${t.id}`,
      kind: 'routine',
      id: t.id,
      title: t.title,
      startMin,
      endMin: startMin === null ? null : startMin + DEFAULT_ITEM_MINUTES,
      durationMin: null,
      done: isToday ? t.completed : (t.completions ?? []).includes(dateKey),
      // Las rutinas se marcan el mismo día
      completable: isToday,
      category: t.category,
    });
  });

  return sortDayItems(items);
}

/** Con hora primero (por hora); luego sin hora: atrasados, pasos por orden, rutinas */
export function sortDayItems(items: DayItem[]): DayItem[] {
  const rank = (i: DayItem) => (i.overdue ? 0 : i.kind === 'step' ? 1 : 2);
  return [...items].sort((a, b) => {
    if (a.startMin !== null && b.startMin !== null) return a.startMin - b.startMin || (a.endMin ?? 0) - (b.endMin ?? 0);
    if (a.startMin !== null) return -1;
    if (b.startMin !== null) return 1;
    return rank(a) - rank(b) || (a.order ?? 0) - (b.order ?? 0) || a.title.localeCompare(b.title);
  });
}

/** Progreso de la cabecera: solo lo que se puede marcar */
export function dayProgress(items: DayItem[]): { done: number; total: number } {
  const own = items.filter((i) => i.completable);
  return { done: own.filter((i) => i.done).length, total: own.length };
}

export type NowPick =
  | { mode: 'now'; item: DayItem; minutesLeft: number }
  | { mode: 'next'; item: DayItem; minutesUntil: number }
  | { mode: 'pending'; item: DayItem }
  | { mode: 'calm' };

/**
 * "Ahora mismo":
 *  1. lo que está en curso (sin hacer);
 *  2. si no, lo próximo con hora;
 *  3. si no, el primer paso pendiente sin hora (atrasados primero), y si no hay
 *     pasos, la primera rutina pendiente sin hora;
 *  4. si no queda nada pendiente: calma.
 */
export function pickNow(items: DayItem[], nowMin: number): NowPick {
  const pending = items.filter((i) => !i.done);
  const current = pending
    .filter((i) => i.startMin !== null && i.endMin !== null && i.startMin <= nowMin && nowMin < i.endMin)
    .sort((a, b) => b.startMin! - a.startMin!)[0];
  if (current) return { mode: 'now', item: current, minutesLeft: current.endMin! - nowMin };

  const next = pending
    .filter((i) => i.startMin !== null && i.startMin > nowMin)
    .sort((a, b) => a.startMin! - b.startMin!)[0];
  if (next) return { mode: 'next', item: next, minutesUntil: next.startMin! - nowMin };

  const untimed = sortDayItems(pending.filter((i) => i.startMin === null && i.completable));
  const firstStep = untimed.find((i) => i.kind === 'step');
  if (firstStep) return { mode: 'pending', item: firstStep };
  if (untimed[0]) return { mode: 'pending', item: untimed[0] };
  return { mode: 'calm' };
}

/** "25 min", "1 h", "1 h 20 min" */
export function formatMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

/** 545 → "09:05" */
export function minToHHmm(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
