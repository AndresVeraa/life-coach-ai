/**
 * Motor de la línea de tiempo de "Hoy".
 *
 * Todo se posiciona con una sola escala: píxeles por minuto contados desde
 * las 00:00. Así un bloque puede empezar a las :15 o :30, y la línea de
 * "ahora" y los marcadores Despertar/Dormir quedan alineados con las horas.
 * Los elementos que se solapan se reparten en columnas (2 → 50 % / 50 %).
 */

export const HOUR_HEIGHT = 64;
export const PX_PER_MIN = HOUR_HEIGHT / 60;
/** Ventana por defecto: 05:00 → 24:00 */
export const DEFAULT_START_HOUR = 5;
export const DEFAULT_END_HOUR = 24;
/** Altura mínima de dibujo y de cálculo de solapes (un hábito "puntual" ocupa 30 min) */
export const MIN_ITEM_MINUTES = 30;

export interface TimeSpan {
  startMin: number;
  endMin: number;
}

export interface TimelineRange {
  startMin: number;
  endMin: number;
}

export interface Placed<T> {
  item: T;
  top: number;
  height: number;
  /** columna (0-based) dentro de su grupo de solapes */
  column: number;
  /** columnas del grupo */
  columns: number;
}

export const hoursToMinutes = (h: number) => Math.round(h * 60);

/** Y en píxeles de un minuto del día dentro del rango visible */
export function minuteToY(minute: number, range: TimelineRange): number {
  return (minute - range.startMin) * PX_PER_MIN;
}

export function rangeHeight(range: TimelineRange): number {
  return (range.endMin - range.startMin) * PX_PER_MIN;
}

/**
 * Rango visible: 05:00-24:00 ampliado a horas enteras para que quepan todos
 * los elementos y marcadores (p. ej. un hábito a las 04:30).
 */
export function computeRange(spans: TimeSpan[], markers: number[] = []): TimelineRange {
  let start = DEFAULT_START_HOUR * 60;
  let end = DEFAULT_END_HOUR * 60;
  for (const s of spans) {
    start = Math.min(start, s.startMin);
    end = Math.max(end, s.endMin);
  }
  for (const m of markers) {
    if (Number.isFinite(m)) {
      start = Math.min(start, m);
      end = Math.max(end, m);
    }
  }
  return {
    startMin: Math.max(0, Math.floor(start / 60) * 60),
    endMin: Math.min(24 * 60, Math.ceil(end / 60) * 60),
  };
}

/** Horas enteras de la cuadrícula (filas de fondo) */
export function gridHours(range: TimelineRange): number[] {
  const hours: number[] = [];
  for (let m = range.startMin; m < range.endMin; m += 60) hours.push(m / 60);
  return hours;
}

/**
 * Reparte en columnas los elementos que se solapan.
 * Grupo = cadena de elementos que se solapan entre sí (transitivamente);
 * todos los del grupo comparten el número de columnas.
 */
export function layoutTimeline<T extends TimeSpan>(items: T[], range: TimelineRange): Placed<T>[] {
  const sorted = items
    .map((item) => ({ item, start: item.startMin, end: Math.max(item.endMin, item.startMin + MIN_ITEM_MINUTES) }))
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const placed: Placed<T>[] = [];
  let group: { entry: (typeof sorted)[number]; column: number }[] = [];
  let columnEnds: number[] = [];
  let groupEnd = -Infinity;

  const flush = () => {
    const columns = Math.max(1, columnEnds.length);
    for (const g of group) {
      placed.push({
        item: g.entry.item,
        top: minuteToY(g.entry.start, range),
        height: (g.entry.end - g.entry.start) * PX_PER_MIN,
        column: g.column,
        columns,
      });
    }
    group = [];
    columnEnds = [];
    groupEnd = -Infinity;
  };

  for (const entry of sorted) {
    if (entry.start >= groupEnd) flush();
    let column = columnEnds.findIndex((end) => end <= entry.start);
    if (column === -1) {
      column = columnEnds.length;
      columnEnds.push(entry.end);
    } else {
      columnEnds[column] = entry.end;
    }
    group.push({ entry, column });
    groupEnd = Math.max(groupEnd, entry.end);
  }
  flush();
  return placed;
}

/** "08:30" desde minutos del día */
export function formatMinutes(min: number): string {
  const total = Math.round(min);
  if (total === 24 * 60) return '24:00';
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** "08:30" desde horas decimales (8.5) */
export function formatHourDecimal(h: number): string {
  return formatMinutes(h * 60);
}

/**
 * Huecos para "Preparar <clase>": la hora entera anterior a cada clase,
 * solo si está libre de cualquier otro elemento.
 */
export function findPrepSlots<T extends TimeSpan & { isClass: boolean }>(
  items: T[],
  minStartMin: number
): { item: T; startMin: number; endMin: number }[] {
  const result: { item: T; startMin: number; endMin: number }[] = [];
  for (const it of items) {
    if (!it.isClass) continue;
    const startMin = (Math.floor(it.startMin / 60) - 1) * 60;
    const endMin = startMin + 60;
    if (startMin < minStartMin) continue;
    const busy = items.some((o) => o.startMin < endMin && Math.max(o.endMin, o.startMin + MIN_ITEM_MINUTES) > startMin);
    const taken = result.some((r) => r.startMin === startMin);
    if (!busy && !taken) result.push({ item: it, startMin, endMin });
  }
  return result;
}
