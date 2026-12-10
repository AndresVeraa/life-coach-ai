import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dedupeIds, newId } from '@/shared/utils/id';
import { dayIndexOfKey, todayKey, type DateKey } from '@/shared/utils/date';
import { blocksForDate, lastDateForDayIndex, toggleDateIn } from '@/features/home/commitments';

// --- Notas interactivas (post-its) vinculadas a un bloque ---
export interface BlockNote {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
}

/**
 * Compromiso del usuario (clase, trabajo, cita) con hora fija.
 * - repeatsWeekly = false: ocurre solo en `date`.
 * - repeatsWeekly = true: ocurre cada semana en `dayIndex`, desde `date`
 *   (o siempre si `date` es null, como los bloques anteriores a la v2).
 */
export interface ScheduleBlock {
  id: string;
  dayIndex: number; // 0 = Domingo, 1 = Lunes, ... 6 = Sábado (derivado de date si existe)
  /** Fecha local YYYY-MM-DD: el día (una vez) o el inicio de la repetición */
  date: DateKey | null;
  /** "Se repite cada semana" */
  repeatsWeekly: boolean;
  startHour: number; // Ej: 9.5 para 09:30
  duration: number; // en horas (1, 1.5, 2, etc.)
  title: string;
  color: string;
  type: 'class' | 'work' | 'other';
  /** Fechas en que se cumplió (cada semana se cumple por separado) */
  completedDates: DateKey[];
  notes?: BlockNote[];  // Post-its / checklist del bloque
}

export interface NewBlockInput {
  title: string;
  /** Día del compromiso (o primer día si se repite) */
  date: DateKey;
  /** Por defecto false: los compromisos nuevos son de una sola vez */
  repeatsWeekly?: boolean;
  startHour: number;
  duration: number;
  color: string;
  type: ScheduleBlock['type'];
  notes?: BlockNote[];
}

type BlockPatch = Partial<Pick<ScheduleBlock, 'title' | 'startHour' | 'duration' | 'color' | 'type' | 'notes'>>;

interface ScheduleState {
  blocks: ScheduleBlock[];
  /** Crea el compromiso y devuelve su id */
  addBlock: (block: NewBlockInput) => string;
  updateBlock: (id: string, updates: BlockPatch) => void;
  /**
   * Activa o desactiva "Se repite cada semana".
   * Al desactivarlo queda solo en `onDate` (la ocurrencia que el usuario está viendo);
   * al activarlo se repite desde su fecha.
   */
  setRepeatsWeekly: (id: string, repeats: boolean, onDate: DateKey) => void;
  /** Mueve un compromiso a otra fecha (cambia también su día de la semana) */
  moveBlockToDate: (id: string, date: DateKey) => void;
  removeBlock: (id: string) => void;
  /** Marca o desmarca el compromiso como cumplido en esa fecha */
  toggleCompleted: (id: string, dateKey: DateKey) => void;
  getBlocksForDate: (dateKey: DateKey) => ScheduleBlock[];
  // --- Note actions ---
  addNote: (blockId: string, text: string) => void;
  toggleNote: (blockId: string, noteId: string) => void;
  removeNote: (blockId: string, noteId: string) => void;
}

// Colores pastel para las materias
export const SCHEDULE_COLORS = [
  '#c7d2fe', // indigo-200
  '#fecdd3', // rose-200
  '#a7f3d0', // emerald-200
  '#fde68a', // amber-200
  '#a5f3fc', // cyan-200
  '#f5d0fe', // fuchsia-200
  '#bfdbfe', // blue-200
  '#d9f99d', // lime-200
];

export const useScheduleStore = create<ScheduleState>()(
  persist(
    (set, get) => ({
      blocks: [],

      addBlock: (input) => {
        const id = newId();
        const block: ScheduleBlock = {
          id,
          title: input.title,
          date: input.date,
          dayIndex: dayIndexOfKey(input.date),
          repeatsWeekly: input.repeatsWeekly ?? false,
          startHour: input.startHour,
          duration: input.duration,
          color: input.color,
          type: input.type,
          completedDates: [],
          notes: input.notes,
        };
        set((state) => ({ blocks: [...state.blocks, block] }));
        return id;
      },

      updateBlock: (id, updates) =>
        set((state) => ({
          blocks: state.blocks.map((b) =>
            b.id === id ? { ...b, ...updates } : b
          ),
        })),

      setRepeatsWeekly: (id, repeats, onDate) =>
        set((state) => ({
          blocks: state.blocks.map((b) => {
            if (b.id !== id || b.repeatsWeekly === repeats) return b;
            if (repeats) {
              const date = b.date ?? onDate;
              return { ...b, repeatsWeekly: true, date, dayIndex: dayIndexOfKey(date) };
            }
            return {
              ...b,
              repeatsWeekly: false,
              date: onDate,
              dayIndex: dayIndexOfKey(onDate),
              completedDates: b.completedDates.filter((d) => d === onDate),
            };
          }),
        })),

      moveBlockToDate: (id, date) =>
        set((state) => ({
          blocks: state.blocks.map((b) =>
            b.id === id ? { ...b, date, dayIndex: dayIndexOfKey(date) } : b
          ),
        })),

      removeBlock: (id) =>
        set((state) => ({
          blocks: state.blocks.filter((b) => b.id !== id),
        })),

      toggleCompleted: (id, dateKey) =>
        set((state) => ({
          blocks: state.blocks.map((b) =>
            b.id === id ? { ...b, completedDates: toggleDateIn(b.completedDates, dateKey) } : b
          ),
        })),

      getBlocksForDate: (dateKey) => blocksForDate(get().blocks, dateKey),

      // --- Note actions ---
      addNote: (blockId, text) =>
        set((state) => ({
          blocks: state.blocks.map((b) => {
            if (b.id !== blockId) return b;
            const note: BlockNote = {
              id: newId(),
              text,
              done: false,
              createdAt: Date.now(),
            };
            return { ...b, notes: [...(b.notes || []), note] };
          }),
        })),

      toggleNote: (blockId, noteId) =>
        set((state) => ({
          blocks: state.blocks.map((b) => {
            if (b.id !== blockId) return b;
            return {
              ...b,
              notes: (b.notes || []).map((n) =>
                n.id === noteId ? { ...n, done: !n.done } : n
              ),
            };
          }),
        })),

      removeNote: (blockId, noteId) =>
        set((state) => ({
          blocks: state.blocks.map((b) => {
            if (b.id !== blockId) return b;
            return {
              ...b,
              notes: (b.notes || []).filter((n) => n.id !== noteId),
            };
          }),
        })),
    }),
    {
      name: 'schedule-storage',
      storage: createJSONStorage(() => AsyncStorage),
      version: 2,
      migrate: (persisted, version) => migrateScheduleState(persisted, version) as ScheduleState,
    }
  )
);

// ── Migraciones ─────────────────────────────────────────────

/** Forma guardada en v0/v1: sin fecha ni repetición, con un `completed` global */
type LegacyBlock = Omit<ScheduleBlock, 'date' | 'repeatsWeekly' | 'completedDates'> & {
  completed?: boolean;
  date?: DateKey | null;
  repeatsWeekly?: boolean;
  completedDates?: DateKey[];
};

/**
 * v1 → v2: los bloques existentes eran semanales → repeatsWeekly = true, sin fecha
 * de inicio. El `completed` global pasa a la última ocurrencia hasta hoy.
 */
export function migrateBlockToV2(b: LegacyBlock, today: DateKey = todayKey()): ScheduleBlock {
  const { completed, ...rest } = b;
  return {
    ...rest,
    date: b.date ?? null,
    repeatsWeekly: b.repeatsWeekly ?? true,
    completedDates: b.completedDates ?? (completed ? [lastDateForDayIndex(today, b.dayIndex)] : []),
  };
}

export function migrateScheduleState(persisted: unknown, version: number, today: DateKey = todayKey()) {
  const state = (persisted ?? {}) as { blocks?: LegacyBlock[] };
  if (!Array.isArray(state.blocks)) return state;
  let blocks = state.blocks;
  // v0 → v1: IDs con Date.now() podían repetirse; se reasignan los duplicados
  if (version < 1) {
    blocks = dedupeIds(blocks).items.map((b) => (b.notes ? { ...b, notes: dedupeIds(b.notes).items } : b));
  }
  if (version < 2) {
    return { ...state, blocks: blocks.map((b) => migrateBlockToV2(b, today)) };
  }
  return { ...state, blocks };
}
