/**
 * Iconos vectoriales (Ionicons) para los conceptos de la app.
 * Sustituyen a los emoji dispersos: el rediseño (fases 2–6) pinta con estos nombres.
 */
import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { Category } from '@/features/tasks/tasks.store';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Los 4 conceptos de la app */
export const CONCEPT_ICONS = {
  meta: 'flag-outline',
  paso: 'footsteps-outline',
  rutina: 'repeat-outline',
  compromiso: 'calendar-outline',
} as const satisfies Record<string, IconName>;

/** Áreas de vida (category de rutinas y metas) */
export const AREA_ICONS: Record<Category, IconName> = {
  cuerpo: 'body-outline',
  mente: 'book-outline',
  carrera: 'briefcase-outline',
  alma: 'heart-outline',
  deporte: 'football-outline',
  cuidado: 'sparkles-outline',
  hidratacion: 'water-outline',
};

/** Acciones y módulos recurrentes */
export const UI_ICONS = {
  add: 'add',
  close: 'close',
  done: 'checkmark',
  doneCircle: 'checkmark-circle',
  pending: 'ellipse-outline',
  next: 'chevron-forward',
  back: 'chevron-back',
  edit: 'create-outline',
  delete: 'trash-outline',
  focus: 'timer-outline',
  play: 'play',
  pause: 'pause',
  time: 'time-outline',
  list: 'list-outline',
  alert: 'alert-circle-outline',
  university: 'school-outline',
  sleep: 'moon-outline',
  profile: 'person-circle-outline',
} as const satisfies Record<string, IconName>;
