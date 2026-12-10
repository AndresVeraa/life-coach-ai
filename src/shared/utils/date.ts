/**
 * Fechas en la zona horaria del teléfono.
 *
 * Regla del proyecto: una fecha de calendario ("qué día es") se guarda como
 * clave local `YYYY-MM-DD`. Nunca usar `toISOString()` para eso: devuelve la
 * fecha en UTC, y en Colombia (UTC-5) desde las 19:00 ya es "mañana".
 * Tampoco `new Date('YYYY-MM-DD')`: JavaScript la lee como medianoche UTC,
 * que en Colombia es el día anterior a las 19:00.
 */

export type DateKey = string; // 'YYYY-MM-DD'

const pad = (n: number) => String(n).padStart(2, '0');

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Clave local `YYYY-MM-DD` de un instante (por defecto, ahora). */
export function toLocalDateKey(date: Date = new Date()): DateKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Clave de hoy en la zona horaria del teléfono. */
export function todayKey(): DateKey {
  return toLocalDateKey(new Date());
}

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== 'string') return false;
  const m = DATE_KEY_RE.exec(value);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

/**
 * Medianoche local del día indicado. Acepta también un ISO completo
 * (`2026-12-09T10:00:00.000Z`): en ese caso se usa su instante real.
 */
export function parseDateKey(key: DateKey): Date {
  const m = DATE_KEY_RE.exec(key);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(key);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Suma (o resta) días de calendario a una clave. */
export function addDaysToKey(key: DateKey, days: number): DateKey {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return toLocalDateKey(d);
}

/** Días de calendario entre dos claves (b - a). Inmune al cambio de horario de verano. */
export function diffDaysKeys(a: DateKey, b: DateKey): number {
  const da = parseDateKey(a);
  const db = parseDateKey(b);
  const utcA = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate());
  const utcB = Date.UTC(db.getFullYear(), db.getMonth(), db.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

/** 0 = domingo … 6 = sábado, del día de la clave. */
export function dayIndexOfKey(key: DateKey): number {
  return parseDateKey(key).getDay();
}

/** Lunes de la semana de la clave (la semana va de lunes a domingo). */
export function mondayOfKey(key: DateKey): DateKey {
  const idx = dayIndexOfKey(key);
  return addDaysToKey(key, idx === 0 ? -6 : 1 - idx);
}

export function isSameLocalDay(a: Date | number, b: Date | number): boolean {
  return toLocalDateKey(new Date(a)) === toLocalDateKey(new Date(b));
}

/** Milisegundos que faltan para la próxima medianoche local. */
export function msUntilNextLocalMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return next.getTime() - now.getTime();
}

/** Minutos desde las 00:00 locales de un instante. */
export function minutesSinceMidnight(date: Date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}
