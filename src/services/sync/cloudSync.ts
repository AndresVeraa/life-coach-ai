/**
 * cloudSync — Respaldo y sincronización de los datos del usuario en Supabase.
 *
 * Estrategia (P0, ver supabase/migrations/003_user_state_sync.sql):
 * cada store persistido se guarda como un "snapshot" JSON en la tabla `user_state`
 * (una fila por usuario y store). Es simple y robusto: no depende de mapear cada
 * campo local a columnas relacionales. Resolución de conflictos: última escritura
 * gana por store; si hay cambios locales sin subir, gana el teléfono.
 *
 * Reglas de propiedad (evitar que los datos de A terminen en la cuenta de B):
 *  - meta.ownerUserId registra de quién son los datos locales.
 *  - Solo se sube cuando ownerUserId === usuario autenticado.
 *  - Al cerrar sesión se sube lo pendiente, se limpia AsyncStorage y se reinician
 *    los stores en memoria.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSupabaseClient } from '@/services/db/supabaseClient';
import { useAuthStore, registerBeforeLogout, registerAfterLogout } from '@/features/auth/auth.store';
import { useTasksStore } from '@/features/tasks/tasks.store';
import { useHealthStore } from '@/features/health/health.store';
import { useUniversityStore } from '@/features/agenda/university.store';
import { useScheduleStore } from '@/store/schedule.store';
import { useCoachStore } from '@/features/coach/coach.store';
import { useAuditStore } from '@/features/audit/audit.store';
import { useGoalsStore } from '@/features/goals/goals.store';
import { usePreferencesStore } from '@/features/profile/preferences.store';
import { getConfig } from '@/constants/config';

const TABLE = 'user_state';
const META_KEY = 'cloud-sync-meta-v1';
const PUSH_DEBOUNCE_MS = 4000;

type PersistedStore = {
  persist: {
    getOptions: () => { name?: string };
    hasHydrated: () => boolean;
    onFinishHydration: (fn: () => void) => () => void;
    rehydrate: () => Promise<void> | void;
  };
  subscribe: (listener: () => void) => () => void;
};

/** Stores que se respaldan en la nube. La clave es el nombre de persist en AsyncStorage. */
const SYNCED_STORES: { key: string; store: PersistedStore }[] = [
  { key: 'tasks-v2-storage', store: useTasksStore as unknown as PersistedStore },
  { key: 'health-v3-storage', store: useHealthStore as unknown as PersistedStore },
  { key: 'university-storage', store: useUniversityStore as unknown as PersistedStore },
  { key: 'schedule-storage', store: useScheduleStore as unknown as PersistedStore },
  { key: 'coach-chat-v2-storage', store: useCoachStore as unknown as PersistedStore },
  { key: 'audit-analytics-v2-storage', store: useAuditStore as unknown as PersistedStore },
  { key: 'goals-storage', store: useGoalsStore as unknown as PersistedStore },
  { key: 'preferences-storage', store: usePreferencesStore as unknown as PersistedStore },
];

interface SyncMeta {
  ownerUserId: string | null;
  /** hash del contenido local que coincide con la nube, por store */
  syncedHash: Record<string, string>;
  /** updated_at (ms) de la versión de la nube que tenemos, por store */
  syncedAt: Record<string, number>;
}

const emptyMeta = (): SyncMeta => ({ ownerUserId: null, syncedHash: {}, syncedAt: {} });

// djb2: suficiente para detectar cambios de contenido, no es criptográfico
const hash = (s: string): string => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `${s.length}:${h >>> 0}`;
};

const log = (...args: unknown[]) => {
  if (getConfig().env.DEBUG_MODE) console.log('[CloudSync]', ...args);
};

const loadMeta = async (): Promise<SyncMeta> => {
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    return raw ? { ...emptyMeta(), ...JSON.parse(raw) } : emptyMeta();
  } catch {
    return emptyMeta();
  }
};

const saveMeta = (meta: SyncMeta) => AsyncStorage.setItem(META_KEY, JSON.stringify(meta));

const getClient = async () => {
  const { getAccessToken } = useAuthStore.getState();
  const token = await getAccessToken();
  if (!token) return null;
  return getSupabaseClient({ accessToken: token });
};

const waitForHydration = (store: PersistedStore) =>
  new Promise<void>((resolve) => {
    if (store.persist.hasHydrated()) return resolve();
    const unsub = store.persist.onFinishHydration(() => {
      unsub();
      resolve();
    });
  });

/** Contenido local "vacío" (store sin datos guardados) */
const isEmptyLocal = (raw: string | null) => !raw;

let unsubscribers: (() => void)[] = [];
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let applyingRemote = false;
let flushing: Promise<boolean> | null = null;

const schedulePush = () => {
  if (applyingRemote) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void cloudSync.flush();
  }, PUSH_DEBOUNCE_MS);
};

const applyRemote = async (key: string, store: PersistedStore, data: unknown) => {
  applyingRemote = true;
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
    await store.persist.rehydrate();
  } finally {
    applyingRemote = false;
  }
};

export const cloudSync = {
  /**
   * Llamar cuando hay un usuario autenticado (arranque o login).
   * Reconcilia local ↔ nube y empieza a escuchar cambios.
   */
  start: async (): Promise<void> => {
    cloudSync.stop();
    const userId = useAuthStore.getState().user?.id;
    if (!userId) return;

    await Promise.all(SYNCED_STORES.map(({ store }) => waitForHydration(store)));

    try {
      const supabase = await getClient();
      if (!supabase) throw new Error('NO_TOKEN');

      const { data: rows, error } = await supabase
        .from(TABLE)
        .select('store_key, data, updated_at')
        .eq('user_id', userId);
      if (error) throw error;

      const remote = new Map<string, { data: unknown; updated_at: number }>();
      (rows ?? []).forEach((r: { store_key: string; data: unknown; updated_at: number }) =>
        remote.set(r.store_key, { data: r.data, updated_at: Number(r.updated_at) })
      );

      const meta = await loadMeta();
      const sameOwner = meta.ownerUserId === userId;

      for (const { key, store } of SYNCED_STORES) {
        const localRaw = await AsyncStorage.getItem(key);
        const r = remote.get(key);
        const localChanged = !!localRaw && hash(localRaw) !== meta.syncedHash[key];

        if (sameOwner) {
          if (localChanged) continue; // se sube en el flush de abajo (gana el teléfono)
          if (r && r.updated_at > (meta.syncedAt[key] ?? 0)) {
            await applyRemote(key, store, r.data);
            meta.syncedHash[key] = hash((await AsyncStorage.getItem(key)) ?? '');
            meta.syncedAt[key] = r.updated_at;
          }
        } else if (r) {
          // Datos locales de nadie o de otro usuario: la nube de este usuario manda
          await applyRemote(key, store, r.data);
          meta.syncedHash[key] = hash((await AsyncStorage.getItem(key)) ?? '');
          meta.syncedAt[key] = r.updated_at;
        } else if (meta.ownerUserId && meta.ownerUserId !== userId && !isEmptyLocal(localRaw)) {
          // Restos de otra cuenta sin respaldo propio: no se adoptan
          await AsyncStorage.removeItem(key);
          delete meta.syncedHash[key];
          delete meta.syncedAt[key];
        }
        // ownerUserId === null y sin nube: datos creados antes de existir la sync → se suben
      }

      meta.ownerUserId = userId;
      await saveMeta(meta);
      log('Reconciliación completa');
    } catch (err) {
      // Sin red o sin tabla: se sigue trabajando local; se reintenta en el próximo cambio
      console.warn('[CloudSync] No se pudo reconciliar con la nube:', err);
      const meta = await loadMeta();
      if (!meta.ownerUserId) {
        meta.ownerUserId = userId;
        await saveMeta(meta);
      }
    }

    unsubscribers = SYNCED_STORES.map(({ store }) => store.subscribe(schedulePush));
    await cloudSync.flush();
  },

  /** Deja de escuchar cambios (no borra nada). */
  stop: () => {
    unsubscribers.forEach((u) => u());
    unsubscribers = [];
    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }
  },

  /**
   * Sube a la nube los stores cuyo contenido cambió desde la última sincronización.
   * Devuelve true si subió algo.
   */
  flush: async (): Promise<boolean> => {
    if (flushing) return flushing;
    flushing = (async () => {
      const userId = useAuthStore.getState().user?.id;
      if (!userId) return false;
      const meta = await loadMeta();
      if (meta.ownerUserId !== userId) return false; // nunca subir datos de otra cuenta

      const rows: { user_id: string; store_key: string; data: unknown; updated_at: number }[] = [];
      const hashes: Record<string, string> = {};
      for (const { key } of SYNCED_STORES) {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) continue;
        const h = hash(raw);
        if (h === meta.syncedHash[key]) continue;
        try {
          rows.push({ user_id: userId, store_key: key, data: JSON.parse(raw), updated_at: Date.now() });
          hashes[key] = h;
        } catch {
          // contenido corrupto: no se sube
        }
      }
      if (rows.length === 0) return false;

      try {
        const supabase = await getClient();
        if (!supabase) return false;
        const { error } = await supabase.from(TABLE).upsert(rows, { onConflict: 'user_id,store_key' });
        if (error) throw error;
        rows.forEach((r) => {
          meta.syncedHash[r.store_key] = hashes[r.store_key];
          meta.syncedAt[r.store_key] = r.updated_at;
        });
        await saveMeta(meta);
        log(`Subidos ${rows.length} stores`);
        return true;
      } catch (err) {
        console.warn('[CloudSync] Error subiendo cambios (se reintentará):', err);
        return false;
      }
    })();
    try {
      return await flushing;
    } finally {
      flushing = null;
    }
  },

  /** Stores con cambios locales que aún no están en la nube. */
  pendingKeys: async (): Promise<string[]> => {
    const meta = await loadMeta();
    const pending: string[] = [];
    for (const { key } of SYNCED_STORES) {
      const raw = await AsyncStorage.getItem(key);
      if (raw && hash(raw) !== meta.syncedHash[key]) pending.push(key);
    }
    return pending;
  },

  /** Reinicia en memoria los stores (tras cerrar sesión y limpiar AsyncStorage). */
  resetInMemory: async () => {
    cloudSync.stop();
    type ResettableStore = { setState: (state: unknown, replace: true) => void; getInitialState: () => unknown };
    const stores = [
      useTasksStore,
      useUniversityStore,
      useScheduleStore,
      useCoachStore,
      useAuditStore,
      useGoalsStore,
      usePreferencesStore,
    ] as unknown as ResettableStore[];
    stores.forEach((s) => s.setState(s.getInitialState(), true));
    // Salud: AsyncStorage ya quedó limpio con preferencias preservadas; recargarlo
    await useHealthStore.persist.rehydrate();
    await AsyncStorage.removeItem(META_KEY);
  },
};

// Antes de cerrar sesión: subir lo pendiente mientras el token sigue vigente
registerBeforeLogout(async () => {
  cloudSync.stop();
  await cloudSync.flush();
});
registerAfterLogout(() => cloudSync.resetInMemory());
