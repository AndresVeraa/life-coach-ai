import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { msUntilNextLocalMidnight, toLocalDateKey, type DateKey } from '@/shared/utils/date';

export interface TodayInfo {
  /** 'YYYY-MM-DD' local */
  key: DateKey;
  /** 0 = domingo … 6 = sábado */
  dayIndex: number;
}

const readToday = (): TodayInfo => {
  const now = new Date();
  return { key: toLocalDateKey(now), dayIndex: now.getDay() };
};

/**
 * Día local actual que se actualiza solo:
 * - con un temporizador a la próxima medianoche local, y
 * - al volver la app a primer plano (el temporizador no corre en segundo plano).
 */
export function useToday(): TodayInfo {
  const [today, setToday] = useState<TodayInfo>(readToday);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refresh = () => {
      setToday((prev) => {
        const next = readToday();
        return next.key === prev.key ? prev : next;
      });
    };

    const schedule = () => {
      if (timer) clearTimeout(timer);
      // +1 s de margen para caer ya en el día nuevo
      timer = setTimeout(() => {
        refresh();
        schedule();
      }, msUntilNextLocalMidnight() + 1000);
    };

    schedule();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
        schedule();
      }
    });

    return () => {
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return today;
}
