/**
 * Sesión de enfoque activa. Se guarda en el teléfono (no en la nube) para que,
 * si el sistema cierra la app en segundo plano, al volver la sesión siga ahí
 * con el tiempo correcto. Al terminar, los minutos van al historial real de
 * enfoque (useAuditStore), vinculados a la Meta y al Paso si corresponde.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { newId } from '@/shared/utils/id';
import type { DateKey } from '@/shared/utils/date';
import { useAuditStore } from '@/features/audit/audit.store';
import { cancelFocusEndNotice, scheduleFocusEndNotice } from '@/services/notifications/notificationService';
import type { FocusTarget } from './focus.types';
import {
  focusEntryFor,
  pauseSession,
  resumeSession,
  sessionEndsAt,
  startSession,
  type FocusSession,
} from './focusSession';

export interface FocusResult {
  target: FocusTarget;
  dateKey: DateKey;
  /** Minutos guardados en el historial (0 si no llegó al mínimo) */
  minutes: number;
  saved: boolean;
}

interface FocusSessionState {
  session: FocusSession | null;
  start: (target: FocusTarget, plannedMin: number | null, dateKey: DateKey) => void;
  pause: () => void;
  resume: () => void;
  /** Guarda los minutos (si llegan al mínimo) y cierra la sesión */
  finish: () => FocusResult | null;
  /** Cierra sin guardar */
  discard: () => void;
}

/** Programa o cancela el aviso de fin según el estado de la sesión */
function syncEndNotice(s: FocusSession | null): void {
  const at = s ? sessionEndsAt(s) : null;
  if (s && at !== null) void scheduleFocusEndNotice(new Date(at), s.target.title);
  else void cancelFocusEndNotice();
}

export const sameTarget = (a: FocusTarget, b: FocusTarget): boolean => a.kind === b.kind && a.id === b.id;

export const useFocusSessionStore = create<FocusSessionState>()(
  persist(
    (set, get) => ({
      session: null,

      start: (target, plannedMin, dateKey) => {
        // Una sesión abierta de otra actividad no se pierde: se guarda primero
        const prev = get().session;
        if (prev && !sameTarget(prev.target, target)) get().finish();
        const session = startSession(newId(), target, plannedMin, dateKey, Date.now());
        set({ session });
        syncEndNotice(session);
      },

      pause: () => {
        const s = get().session;
        if (!s) return;
        const session = pauseSession(s, Date.now());
        set({ session });
        syncEndNotice(session);
      },

      resume: () => {
        const s = get().session;
        if (!s) return;
        const session = resumeSession(s, Date.now());
        set({ session });
        syncEndNotice(session);
      },

      finish: () => {
        const s = get().session;
        if (!s) return null;
        const now = Date.now();
        const entry = focusEntryFor(s, now);
        if (entry) useAuditStore.getState().addEntry(entry);
        set({ session: null });
        syncEndNotice(null);
        return { target: s.target, dateKey: s.dateKey, minutes: entry?.durationMinutes ?? 0, saved: entry !== null };
      },

      discard: () => {
        set({ session: null });
        syncEndNotice(null);
      },
    }),
    {
      name: 'focus-session-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ session: state.session }),
    }
  )
);

