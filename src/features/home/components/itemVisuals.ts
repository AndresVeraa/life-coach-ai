import type { DayItem, DayItemKind } from '../dayAgenda';
import { minToHHmm } from '../dayAgenda';
import { AREA_ICONS, CONCEPT_ICONS, UI_ICONS, type IconName } from '@/shared/ui/icons';

export const KIND_LABEL: Record<DayItemKind, string> = {
  block: 'Compromiso',
  class: 'Clase',
  study: 'Estudio',
  step: 'Paso',
  routine: 'Rutina',
};

export function itemIcon(item: DayItem): IconName {
  switch (item.kind) {
    case 'block':
      return CONCEPT_ICONS.compromiso;
    case 'class':
      return UI_ICONS.university;
    case 'study':
      return 'book-outline';
    case 'step':
      return item.goalId ? CONCEPT_ICONS.meta : CONCEPT_ICONS.paso;
    case 'routine':
      return item.category ? AREA_ICONS[item.category] : CONCEPT_ICONS.rutina;
  }
}

/** "09:00 – 10:30" o "Sin hora" */
export function timeRangeLabel(item: DayItem): string {
  if (item.startMin === null) return 'Sin hora';
  if (item.endMin === null) return minToHHmm(item.startMin);
  return `${minToHHmm(item.startMin)} – ${minToHHmm(item.endMin)}`;
}

/** Línea secundaria: hora · tipo · detalle */
export function metaLine(item: DayItem): string {
  return [timeRangeLabel(item), KIND_LABEL[item.kind], item.kind === 'step' ? null : item.subtitle]
    .filter(Boolean)
    .join(' · ');
}

/** Texto completo para lector de pantalla */
export function itemA11yLabel(item: DayItem): string {
  return [
    item.title,
    KIND_LABEL[item.kind],
    item.goalTitle ? `de la meta ${item.goalTitle}` : null,
    item.startMin === null ? 'sin hora' : `de ${timeRangeLabel(item).replace(' – ', ' a ')}`,
    item.overdue ? 'atrasado' : null,
    item.done ? 'hecho' : null,
  ]
    .filter(Boolean)
    .join(', ');
}
