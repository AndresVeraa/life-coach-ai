import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sendMessageToGemini, ToolCall } from '@/services/api/geminiService';
import { useTasksStore } from '@/features/tasks/tasks.store';
import { useScheduleStore, SCHEDULE_COLORS } from '@/store/schedule.store';
import { newId } from '@/shared/utils/id';
import { todayKey, type DateKey } from '@/shared/utils/date';
import { nextDateForDayIndex } from '@/features/home/commitments';
import { useGoalsStore } from '@/features/goals/goals.store';

// --- Types ---
/** Qué creó la acción, para "Ver en Hoy" y "Deshacer" (fase 5) */
export type ActionEntityType = 'rutina' | 'compromiso' | 'meta' | 'paso';

export interface ActionResult {
  tool: string;
  label: string;
  success: boolean;
  entityType?: ActionEntityType;
  entityId?: string;
  /** Día local en que aparece en Hoy, si aplica */
  date?: DateKey;
}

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
  addErrorMessage: (text: string, retryText: string) => void;
  setLoading: (loading: boolean) => void;
}

// --- Ejecutor de herramientas ---
const executeToolCall = (toolCall: ToolCall): ActionResult => {
  try {
    // Safety check for toolCall.args
    if (!toolCall.args) {
      return { tool: toolCall.name, label: `Error: argumentos de herramienta faltantes`, success: false };
    }

    switch (toolCall.name) {
      case 'add_habit': {
        const { title, category, frequency, reminderTime } = toolCall.args;
        // "Una sola vez" ya no es una rutina: es un paso suelto para hoy
        if (frequency === 'once') {
          const date = todayKey();
          const stepId = useGoalsStore.getState().addStep({
            title: title || 'Nuevo paso',
            scheduledDate: date,
            scheduledTime: typeof reminderTime === 'string' ? reminderTime : null,
          });
          return stepId
            ? { tool: 'add_habit', label: `Paso "${title}" agregado a hoy`, success: true, entityType: 'paso', entityId: stepId, date }
            : { tool: 'add_habit', label: 'Error: el paso necesita un título', success: false };
        }
        const entityId = useTasksStore.getState().addTask({
          title: title || 'Nuevo hábito',
          category: category || 'carrera',
          frequency: frequency || 'daily',
          reminderTime: reminderTime,
          priority: 'normal',
          tag: 'personal',
        });
        return {
          tool: 'add_habit',
          label: `Hábito "${title}" añadido`,
          success: true,
          entityType: 'rutina',
          entityId,
        };
      }

      case 'add_schedule_block': {
        const { title, dayIndex, startHour, duration, repeatsWeekly } = toolCall.args;
        const colorIdx = useScheduleStore.getState().blocks.length % SCHEDULE_COLORS.length;
        // "el jueves" → la fecha del próximo jueves (hoy incluido). Compromiso de una
        // sola vez salvo que el usuario pida que se repita.
        const date = nextDateForDayIndex(todayKey(), dayIndex ?? new Date().getDay());
        const entityId = useScheduleStore.getState().addBlock({
          title: title || 'Nuevo bloque',
          date,
          repeatsWeekly: repeatsWeekly === true,
          startHour: startHour ?? 9,
          duration: duration ?? 1,
          color: SCHEDULE_COLORS[colorIdx],
          type: 'class',
        });
        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        return {
          tool: 'add_schedule_block',
          label: `"${title}" agendado el ${dias[dayIndex ?? 0]} a las ${Math.floor(startHour)}:${String(Math.round((startHour % 1) * 60)).padStart(2, '0')}`,
          success: true,
          entityType: 'compromiso',
          entityId,
          date,
        };
      }

      default:
        return { tool: toolCall.name, label: `Herramienta desconocida: ${toolCall.name}`, success: false };
    }
  } catch (e: any) {
    console.error('Error ejecutando tool:', e);
    return { tool: toolCall.name, label: `Error: ${e.message}`, success: false };
  }
};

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
          const response = await sendMessageToGemini(history, userMessage);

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

      setLoading: (loading) => set({ isLoading: loading }),
    }),
    {
      name: 'coach-chat-v2-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
