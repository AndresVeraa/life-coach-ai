/**
 * Preferencias de la persona (fase 6): Modo Estudiante y si ya vio la
 * bienvenida de 3 preguntas. Se respaldan en la nube con el resto de stores.
 * (El tamaño de letra y la apariencia viven en ThemeContext.)
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface PreferencesState {
  /** Muestra Universidad en Yo y los avisos académicos en Hoy */
  studentMode: boolean;
  /** Ya respondió (o saltó) la bienvenida de 3 preguntas */
  onboardingDone: boolean;
  setStudentMode: (on: boolean) => void;
  completeOnboarding: () => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      // Encendido por defecto: quien ya usaba la app conserva Universidad
      studentMode: true,
      onboardingDone: false,
      setStudentMode: (studentMode) => set({ studentMode }),
      completeOnboarding: () => set({ onboardingDone: true }),
    }),
    {
      name: 'preferences-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ studentMode: s.studentMode, onboardingDone: s.onboardingDone }),
    }
  )
);

/** Días en que una cuenta cuenta como "nueva" para mostrar la bienvenida */
export const NEW_ACCOUNT_DAYS = 7;

/**
 * La bienvenida aparece solo en una cuenta recién creada, sin datos y que aún
 * no la respondió. Quien ya usaba la app (o entra en otro teléfono con una
 * cuenta vieja) no la ve.
 */
export function shouldShowOnboarding({
  onboardingDone,
  accountCreatedAt,
  hasData,
  now = Date.now(),
}: {
  onboardingDone: boolean;
  accountCreatedAt: string | null | undefined;
  hasData: boolean;
  now?: number;
}): boolean {
  if (onboardingDone || hasData || !accountCreatedAt) return false;
  const created = Date.parse(accountCreatedAt);
  if (!Number.isFinite(created)) return false;
  return now - created < NEW_ACCOUNT_DAYS * 86_400_000;
}
