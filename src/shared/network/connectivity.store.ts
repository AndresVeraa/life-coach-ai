import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { create } from 'zustand';

/**
 * Estado de conexión con histéresis (especificación 1.2, A7):
 * - Solo se pasa a "offline" si la red sigue caída 2 s (R29: cortes breves
 *   no hacen parpadear la banda) y siempre antes de 3 s (R27).
 * - Al volver, fase "reconnected" durante 2,5 s ("Conectado. Sincronizando…")
 *   y luego "online" (R28: desaparece en 4 s o menos).
 */
export type ConnectivityPhase = 'online' | 'offline' | 'reconnected';

const OFFLINE_DELAY_MS = 2000;
const RECONNECTED_MS = 2500;

interface ConnectivityState {
  phase: ConnectivityPhase;
}

export const useConnectivityStore = create<ConnectivityState>(() => ({ phase: 'online' }));

/** true mientras la banda muestra "Sin conexión". */
export const useIsOffline = () => useConnectivityStore((s) => s.phase === 'offline');

const isDown = (s: NetInfoState) => s.isConnected === false || s.isInternetReachable === false;

let refCount = 0;
let unsubscribe: (() => void) | null = null;
let offlineTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectedTimer: ReturnType<typeof setTimeout> | null = null;

const clearTimers = () => {
  if (offlineTimer) clearTimeout(offlineTimer);
  if (reconnectedTimer) clearTimeout(reconnectedTimer);
  offlineTimer = null;
  reconnectedTimer = null;
};

const handle = (state: NetInfoState) => {
  const { phase } = useConnectivityStore.getState();
  if (isDown(state)) {
    if (reconnectedTimer) {
      clearTimeout(reconnectedTimer);
      reconnectedTimer = null;
    }
    if (phase === 'offline' || offlineTimer) return;
    offlineTimer = setTimeout(() => {
      offlineTimer = null;
      useConnectivityStore.setState({ phase: 'offline' });
    }, OFFLINE_DELAY_MS);
    return;
  }
  // Hay red
  if (offlineTimer) {
    clearTimeout(offlineTimer); // corte breve: nunca se mostró
    offlineTimer = null;
  }
  if (phase === 'offline') {
    useConnectivityStore.setState({ phase: 'reconnected' });
    reconnectedTimer = setTimeout(() => {
      reconnectedTimer = null;
      useConnectivityStore.setState({ phase: 'online' });
    }, RECONNECTED_MS);
  }
};

/** Empieza a escuchar NetInfo; devuelve la función para dejar de hacerlo. */
export const watchConnectivity = (): (() => void) => {
  refCount += 1;
  if (!unsubscribe) unsubscribe = NetInfo.addEventListener(handle);
  return () => {
    refCount -= 1;
    if (refCount === 0 && unsubscribe) {
      unsubscribe();
      unsubscribe = null;
      clearTimers();
      useConnectivityStore.setState({ phase: 'online' });
    }
  };
};
