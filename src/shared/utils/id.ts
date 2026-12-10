import * as Crypto from 'expo-crypto';

/**
 * ID único (UUID v4). Usar para hábitos, bloques, notas, materias y futuras
 * metas/hitos. No usar `Date.now()`: dos elementos creados en el mismo
 * milisegundo comparten ID y una acción sobre uno afecta a los demás.
 */
export function newId(): string {
  return Crypto.randomUUID();
}

/**
 * Reasigna IDs repetidos en una lista ya guardada (datos creados con el
 * esquema viejo de `Date.now()`). Conserva el primer elemento de cada ID.
 */
export function dedupeIds<T extends { id: string }>(items: T[]): { items: T[]; changed: boolean } {
  const seen = new Set<string>();
  let changed = false;
  const result = items.map((item) => {
    if (!item || typeof item.id !== 'string' || !item.id || seen.has(item.id)) {
      changed = true;
      const fresh = { ...item, id: newId() };
      seen.add(fresh.id);
      return fresh;
    }
    seen.add(item.id);
    return item;
  });
  return { items: result, changed };
}
