import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sendMessageToGemini } from '@/services/api/geminiService';
import { useTasksStore } from '@/features/tasks/tasks.store';
import { useScheduleStore } from '@/store/schedule.store';
import { useGoalsStore } from '@/features/goals/goals.store';
import { useUniversityStore } from '@/features/agenda/university.store';
import { useHealthStore } from '@/features/health/health.store';
import { buildDayAgenda } from '@/features/home/dayAgenda';
import { newId } from '@/shared/utils/id';
import { isSameLocalDay, minutesSinceMidnight, todayKey } from '@/shared/utils/date';
import { executeToolCall, undoAction as undoToolAction, type ActionResult } from './coachTools';
import { buildCoachContext } from './coachContext';

export type { ActionResult, ActionEntityType } from './coachTools';

/** Resumen del día real para el prompt (agenda, horas libres, pendientes) */
const currentContext = (): string => {
  try {
    const today = todayKey();
    const { goals, steps } = useGoalsStore.getState();
    const uni = useUniversityStore.getState();
    const health = useHealthStore.getState();
    const agenda = buildDayAgenda({
      dateKey: today,
      todayKey: today,
      blocks: useScheduleStore.getState().blocks,
      subjects: uni.subjects,
      calendar: uni.academicCalendar,
      studyBlocks: uni.studyBlocks,
      steps,
      goals,
      tasks: useTasksStore.getState().tasks,
      isToday: (ms) => isSameLocalDay(ms, new Date()),
    });
    return buildCoachContext({
      today,
      nowMin: minutesSinceMidnight(),
      agenda,
      goals,
      steps,
      wakeTime: health.targetWakeTime,
      bedTime: health.targetBedTime,
    });
  } catch (e) {
    console.warn('No se pudo preparar el contexto del Coach:', e);
    return '';
  }
};

export interface CoachMessageItem {
  id: string;
  text: string;
  role: 'user' | 'system' | 'assistant';
  createdAt: number;
  actions?: ActionResult[];   // Acciones ejecutadas por la IA en este mensaje
  /** Respuesta fallida: se muestra como error con "Reintentar" y no entra al historial */
  isError?: boolean;
  /** Mensaje del usuario a reenviar al reintentar */
  retryText?: string;
}

export interface CoachStore {
  messages: CoachMessageItem[];
  isLoading: boolean;

  addMessage: (text: string, role: 'user' | 'system' | 'assistant', actions?: ActionResult[]) => void;
  askCoach: (userMessage: string) => Promise<void>;
  /** Quita el error y su pregunta, y vuelve a preguntar */
  retryMessage: (errorMessageId: string) => Promise<void>;
  clearChat: () => void;
  /** "Deshacer" en la tarjeta de una acción: borra lo creado y marca la tarjeta */
  undoAction: (messageId: string, actionIndex: number) => boolean;
  addErrorMessage: (text: string, retryText: string) => void;
  setLoading: (loading: boolean) => void;
}

// --- Store ---
export const useCoachStore = create<CoachStore>()(
  persist(
    (set, get) => ({
      messages: [],
      isLoading: false,

      addMessage: (text, role, actions) => {
        const message: CoachMessageItem = {
          id: newId(),
          text,
          role,
          createdAt: Date.now(),
          actions,
        };
        set((state) => ({
          messages: [...state.messages, message],
        }));
      },

      askCoach: async (userMessage: string) => {
        if (!userMessage.trim()) return;

        // 1. Agregar msg del usuario
        get().addMessage(userMessage, 'user');
        set({ isLoading: true });

        try {
          // 2. Preparar historial (excluir el msg recién agregado para evitar duplicar)
          const allMsgs = get().messages;
          const history = allMsgs
            .slice(-21, -1) // Últimos 20 ANTERIORES al que acabamos de agregar
            .filter((m) => m.role !== 'system' && !m.isError)
            .map((m) => ({ role: m.role as 'user' | 'assistant', text: m.text }));

          // 3. Llamar a Gemini con historial
          const response = await sendMessageToGemini(history, userMessage, currentContext());

          // 4. Ejecutar tool calls si los hay (secuencialmente para mantener estado actualizado)
          let actions: ActionResult[] | undefined;
          if (response.toolCalls && response.toolCalls.length > 0) {
            // Procesar los tool calls uno por uno para que cada uno vea el estado actualizado
            actions = [];
            for (const toolCall of response.toolCalls) {
              const action = executeToolCall(toolCall);
              actions.push(action);
            }
          }

          // 5. Agregar respuesta del coach
          if (response.isError) {
            get().addErrorMessage(response.text, userMessage);
          } else {
            get().addMessage(response.text, 'assistant', actions);
          }
        } catch (error) {
          console.error('Error en askCoach:', error);
          get().addErrorMessage('No pude responder ahora. Revisa tu conexión e inténtalo de nuevo.', userMessage);
        } finally {
          set({ isLoading: false });
        }
      },

      addErrorMessage: (text: string, retryText: string) => {
        const message: CoachMessageItem = {
          id: newId(),
          text,
          role: 'assistant',
          createdAt: Date.now(),
          isError: true,
          retryText,
        };
        set((state) => ({ messages: [...state.messages, message] }));
      },

      retryMessage: async (errorMessageId: string) => {
        const msgs = get().messages;
        const idx = msgs.findIndex((m) => m.id === errorMessageId);
        const errMsg = msgs[idx];
        if (idx < 0 || !errMsg?.retryText || get().isLoading) return;
        // Quitar el error y la pregunta original (askCoach la vuelve a agregar)
        const prev = msgs[idx - 1];
        const removeIds = new Set([errMsg.id, ...(prev?.role === 'user' && prev.text === errMsg.retryText ? [prev.id] : [])]);
        set({ messages: msgs.filter((m) => !removeIds.has(m.id)) });
        await get().askCoach(errMsg.retryText);
      },

      clearChat: () => set({ messages: [] }),

      undoAction: (messageId, actionIndex) => {
        const msg = get().messages.find((m) => m.id === messageId);
        const action = msg?.actions?.[actionIndex];
        if (!msg || !action || action.undone) return false;
        const done = undoToolAction(action);
        // Si ya no existía (lo borró a mano), la tarjeta igual queda como deshecha
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === messageId
              ? { ...m, actions: m.actions?.map((a, i) => (i === actionIndex ? { ...a, undone: true } : a)) }
              : m
          ),
        }));
        return done;
      },

      setLoading: (loading) => set({ isLoading: loading }),
    }),
    {
      name: 'coach-chat-v2-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
