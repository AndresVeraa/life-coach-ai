import type { DayItem, DayItemKind } from '@/features/home/dayAgenda';

/**
 * Lo que se va a enfocar. Lo envía el botón "Enfocarme" de Hoy a la pantalla
 * completa de Modo Atención Plena (ruta raíz 'Focus', fase 3).
 */
export interface FocusTarget {
  /** Tipo de actividad: compromiso, clase, estudio, paso o rutina */
  kind: DayItemKind;
  /** id de la entidad (bloque, materia, bloque de estudio, paso, rutina) */
  id: string;
  title: string;
  goalId?: string | null;
  goalTitle?: string | null;
  /** Minutos previstos (duración del compromiso o del paso), si se conocen */
  plannedMin?: number | null;
}

export const focusTargetFromItem = (item: DayItem): FocusTarget => ({
  kind: item.kind,
  id: item.id,
  title: item.title,
  goalId: item.goalId ?? null,
  goalTitle: item.goalTitle ?? null,
  plannedMin: item.startMin !== null && item.endMin !== null ? item.endMin - item.startMin : null,
});

/** Pantallas de la pila raíz con parámetros */
export type RootStackParamList = {
  Root: undefined;
  UniversitySchedule: undefined;
  Focus: FocusTarget;
};
