import { NativeModules, Platform } from 'react-native';
import { getAppCategory, getAppDisplayName } from './usageMapper';

export interface AppUsage {
  packageName: string;
  appName: string;
  totalTime: number;
  lastUsed: number;
  launchCount: number;
}

type NativeUsageEntry = {
  packageName: string;
  totalTime: number;
  lastUsed: number;
  launchCount?: number;
};

type NativeUsageStatsModule = {
  hasPermission?: () => Promise<boolean>;
  getUsageStats?: (startTime: number, endTime: number) => Promise<NativeUsageEntry[]>;
};

const getNativeUsageModule = (): NativeUsageStatsModule | null => {
  const candidate = NativeModules?.RNAndroidUsageStats as NativeUsageStatsModule | undefined;
  return candidate || null;
};

/**
 * ¿Hay módulo nativo de UsageStatsManager en este build?
 * Sin él no se muestran métricas de apps externas (nunca datos simulados).
 */
export function isUsageStatsAvailable(): boolean {
  return Platform.OS === 'android' && !!getNativeUsageModule()?.getUsageStats;
}

const isSystemPackage = (packageName: string): boolean => {
  return packageName.startsWith('com.android') || packageName.startsWith('com.google.android.providers');
};

const normalizeUsageEntry = (entry: NativeUsageEntry): AppUsage => ({
  packageName: entry.packageName,
  appName: getAppDisplayName(entry.packageName),
  totalTime: Math.max(0, entry.totalTime || 0),
  lastUsed: entry.lastUsed || Date.now(),
  launchCount: Math.max(0, entry.launchCount || 0),
});

export async function hasUsageStatsPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }

  try {
    const module = getNativeUsageModule();

    if (module?.hasPermission) {
      return !!(await module.hasPermission());
    }

    if (module?.getUsageStats) {
      const now = Date.now();
      const sample = await module.getUsageStats(now - 60 * 60 * 1000, now);
      return Array.isArray(sample);
    }

    // Sin módulo nativo no hay datos reales
    return false;
  } catch {
    return false;
  }
}

export function openUsageStatsSettings(): void {
  if (Platform.OS !== 'android') {
    return;
  }

  // Importación lazy para evitar errores en Expo Go
  import('expo-intent-launcher')
    .then(({ startActivityAsync }) => {
      startActivityAsync('android.settings.USAGE_ACCESS_SETTINGS').catch(() => {});
    })
    .catch(() => {});
}

export async function getUsageStats(startTime: number, endTime: number): Promise<AppUsage[]> {
  if (Platform.OS !== 'android') {
    return [];
  }

  try {
    const module = getNativeUsageModule();

    if (module?.getUsageStats) {
      const rawData = await module.getUsageStats(startTime, endTime);
      if (!Array.isArray(rawData)) {
        return [];
      }

      return rawData
        .map(normalizeUsageEntry)
        .filter((app) => !isSystemPackage(app.packageName))
        .sort((a, b) => b.totalTime - a.totalTime);
    }

    return [];
  } catch {
    return [];
  }
}

export async function getTotalScreenTime(startTime: number, endTime: number): Promise<number> {
  const usage = await getUsageStats(startTime, endTime);
  return usage.reduce((acc, app) => acc + app.totalTime, 0);
}

export function getUsageCategory(packageName: string) {
  return getAppCategory(packageName);
}
