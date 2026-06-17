import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

// --- Types ---
export interface TaskItem {
  id: string;
  title: string;
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  completed: boolean;
  createdAt: number;
}

interface TasksState {
  tasks: TaskItem[];
  lastTaskOfDayId?: string | null;

  createTask: (payload: Omit<TaskItem, 'id' | 'createdAt' | 'completed'>) => TaskItem;
  updateTask: (id: string, changes: Partial<Omit<TaskItem, 'id' | 'createdAt'>>) => void;
  removeTask: (id: string) => void;
  toggleComplete: (id: string) => void;
  getTasksForDate: (date: Date) => TaskItem[];
  markLastTaskOfDay: (id: string | null) => void;
  clearAll: () => void;
}

/**
 * Store de tareas (puro, sin efectos secundarios)
 * - Persistido en AsyncStorage
 * - No realiza scheduling ni llamadas externas
 */
export const useTasksStore = create<TasksState>()(
  persist(
    (set, get) => ({
      tasks: [],
      lastTaskOfDayId: null,

      createTask: (payload) => {
        const newTask: TaskItem = {
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
          title: payload.title,
          startTime: payload.startTime,
          endTime: payload.endTime,
          completed: false,
          createdAt: Date.now(),
        };

        set((state) => ({ tasks: [newTask, ...state.tasks] }));
        return newTask;
      },

      updateTask: (id, changes) => {
        set((state) => ({
          tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...changes } : t)),
        }));
      },

      removeTask: (id) => set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) })),

      toggleComplete: (id) =>
        set((state) => ({
          tasks: state.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
        })),

      getTasksForDate: (date) => {
        const iso = date.toISOString().slice(0, 10);
        return get().tasks.filter((t) => {
          // If createdAt falls on the date
          const createdIso = new Date(t.createdAt).toISOString().slice(0, 10);
          return createdIso === iso;
        });
      },

      markLastTaskOfDay: (id) => set(() => ({ lastTaskOfDayId: id })),

      clearAll: () => set({ tasks: [], lastTaskOfDayId: null }),
    }),
    {
      name: 'tasks-store', // key in AsyncStorage
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

export default useTasksStore;
