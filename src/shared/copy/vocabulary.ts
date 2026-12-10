/**
 * Vocabulario único de la app (rediseño UX). Solo 4 conceptos:
 *
 *  - Meta:       lo que quieres lograr a mediano o largo plazo.
 *  - Paso:       una acción concreta; puede pertenecer a una Meta o ser suelto (goalId null).
 *  - Rutina:     algo que repites con frecuencia (antes "hábito").
 *  - Compromiso: una clase, reunión o cita con hora fija (antes "bloque").
 *
 * Toda etiqueta visible de estos conceptos sale de aquí, para que ninguna
 * pantalla vuelva a mezclar plan, hábito, tarea y acción.
 */
export type ConceptKey = 'meta' | 'paso' | 'rutina' | 'compromiso';

export const CONCEPTS: Record<
  ConceptKey,
  { singular: string; plural: string; article: 'la' | 'el'; description: string; newLabel: string }
> = {
  meta: {
    singular: 'Meta',
    plural: 'Metas',
    article: 'la',
    description: 'Lo que quieres lograr a mediano o largo plazo',
    newLabel: 'Nueva meta',
  },
  paso: {
    singular: 'Paso',
    plural: 'Pasos',
    article: 'el',
    description: 'Una acción concreta que te acerca a una meta',
    newLabel: 'Nuevo paso',
  },
  rutina: {
    singular: 'Rutina',
    plural: 'Rutinas',
    article: 'la',
    description: 'Algo que repites con frecuencia',
    newLabel: 'Nueva rutina',
  },
  compromiso: {
    singular: 'Compromiso',
    plural: 'Compromisos',
    article: 'el',
    description: 'Una clase, reunión o cita con hora fija',
    newLabel: 'Nuevo compromiso',
  },
};

/** "1 paso" / "3 pasos" */
export const countLabel = (n: number, concept: ConceptKey): string =>
  `${n} ${(n === 1 ? CONCEPTS[concept].singular : CONCEPTS[concept].plural).toLowerCase()}`;

/** Textos comunes de acciones */
export const ACTIONS = {
  save: 'Guardar',
  cancel: 'Cancelar',
  delete: 'Eliminar',
  edit: 'Editar',
  next: 'Siguiente',
  back: 'Atrás',
  close: 'Cerrar',
  markDone: 'Marcar listo',
  focus: 'Concentrarme',
  addToToday: 'Poner en Hoy',
  repeatsWeekly: 'Se repite cada semana',
} as const;
