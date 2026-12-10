/**
 * Lo que el Coach sabe del día del usuario (fase 5): agenda de hoy, horas
 * libres, pasos pendientes con su id (para "schedule_step"), metas activas y
 * rutinas. Va como texto corto dentro del prompt; no incluye datos de cuenta.
 */
import type { DayItem } from '@/features/home/dayAgenda';
import type { Goal, Step } from '@/features/goals/goals.types';
import { goalProgress } from '@/features/goals/goals.logic';
import { diffDaysKeys, type DateKey } from '@/shared/utils/date';

const MAX_PENDING = 12;
const MAX_GOALS = 6;

export const minToHHmm = (min: number): string =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export const hhmmToMin = (t: string | null | undefined, fallback: number): number => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
};

/**
 * Huecos libres de al menos minLen minutos entre from y to, descontando lo que
 * tiene hora (compromisos, clases, estudio, pasos y rutinas con hora).
 */
export function freeSlots(
  items: Pick<DayItem, 'startMin' | 'endMin' | 'done'>[],
  fromMin: number,
  toMin: number,
  minLen = 30
): { startMin: number; endMin: number }[] {
  const busy = items
    .filter((i) => i.startMin !== null)
    .map((i) => ({ s: i.startMin as number, e: Math.max(i.endMin ?? (i.startMin as number) + 30, (i.startMin as number) + 1) }))
    .sort((a, b) => a.s - b.s);
  const slots: { startMin: number; endMin: number }[] = [];
  let cursor = fromMin;
  for (const b of busy) {
    if (b.e <= cursor) continue;
    if (b.s - cursor >= minLen) slots.push({ startMin: cursor, endMin: Math.min(b.s, toMin) });
    cursor = Math.max(cursor, b.e);
    if (cursor >= toMin) break;
  }
  if (toMin - cursor >= minLen) slots.push({ startMin: cursor, endMin: toMin });
  return slots.filter((s) => s.endMin - s.startMin >= minLen);
}

export interface CoachContextInput {
  today: DateKey;
  nowMin: number;
  /** Agenda de hoy (buildDayAgenda) */
  agenda: DayItem[];
  goals: Goal[];
  steps: Step[];
  wakeTime?: string | null;
  bedTime?: string | null;
}

/** Texto del contexto para el prompt */
export function buildCoachContext({ today, nowMin, agenda, goals, steps, wakeTime, bedTime }: CoachContextInput): string {
  const lines: string[] = [];
  const wake = hhmmToMin(wakeTime, 6 * 60);
  const bed = hhmmToMin(bedTime, 22 * 60);
  lines.push(`Ahora son las ${minToHHmm(nowMin)}. Su día normal: despierta ${minToHHmm(wake)} y duerme ${minToHHmm(bed)}.`);

  const timed = agenda.filter((i) => i.startMin !== null).sort((a, b) => (a.startMin as number) - (b.startMin as number));
  lines.push(
    timed.length
      ? `Hoy con hora: ${timed
          .map((i) => `${minToHHmm(i.startMin as number)}${i.endMin !== null ? `–${minToHHmm(i.endMin)}` : ''} ${i.title}${i.done ? ' (hecho)' : ''}`)
          .join('; ')}.`
      : 'Hoy no tiene nada con hora.'
  );

  const end = bed > wake ? bed : 24 * 60;
  const from = Math.max(wake, Math.ceil(nowMin / 15) * 15);
  const free = from < end ? freeSlots(timed, from, end) : [];
  lines.push(
    free.length
      ? `Horas libres que quedan hoy: ${free.map((s) => `${minToHHmm(s.startMin)}–${minToHHmm(s.endMin)}`).join(', ')}.`
      : 'Ya no le quedan horas libres hoy.'
  );

  const routines = agenda.filter((i) => i.kind === 'routine');
  if (routines.length) {
    lines.push(`Rutinas de hoy: ${routines.map((r) => `${r.title}${r.done ? ' (hecha)' : ''}`).join(', ')}.`);
  }

  // Pendientes: sin fecha, de hoy o atrasados (los que se pueden acomodar)
  const goalTitle = new Map(goals.map((g) => [g.id, g.title]));
  const pending = steps
    .filter((s) => !s.done && (!s.scheduledDate || diffDaysKeys(s.scheduledDate, today) >= 0))
    .sort((a, b) => (a.scheduledDate ?? '9999').localeCompare(b.scheduledDate ?? '9999') || a.order - b.order)
    .slice(0, MAX_PENDING);
  if (pending.length) {
    lines.push('Pasos pendientes (id | nombre | cuándo | meta):');
    pending.forEach((s) => {
      const when = !s.scheduledDate
        ? 'sin fecha'
        : s.scheduledDate === today
          ? `hoy${s.scheduledTime ? ` ${s.scheduledTime}` : ' sin hora'}`
          : `atrasado (${s.scheduledDate})`;
      const goal = s.goalId ? goalTitle.get(s.goalId) : null;
      lines.push(`- ${s.id} | ${s.title} | ${when} | ${goal ?? 'suelto'}`);
    });
  } else {
    lines.push('No tiene pasos pendientes.');
  }

  const active = goals.filter((g) => !g.completedAt && !g.archived).slice(0, MAX_GOALS);
  if (active.length) {
    lines.push(
      `Metas activas: ${active
        .map((g) => {
          const p = goalProgress(steps, g.id);
          return `"${g.title}" (id ${g.id}, ${p.done} de ${p.total} pasos)`;
        })
        .join('; ')}.`
    );
  }
  return lines.join('\n');
}
