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

const seededRandomGenerator = (seed: number) => {
  return () => {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  };
};

const simulateUsageStats = (startTime: number, endTime: number): AppUsage[] => {
  const packages = [
    'com.whatsapp',
    'com.instagram.android',
    'com.google.android.youtube',
    'com.spotify.music',
    'com.google.android.chrome',
    'com.google.android.gm',
    'com.zhiliaoapp.musically',
    'com.telegram.messenger',
    'com.netflix.mediaclient',
    'com.discord',
  ];

  const daySeed = Math.floor(startTime / (24 * 60 * 60 * 1000));
  const random = seededRandomGenerator(daySeed);

  const targetTotal = (4 + random() * 2) * 60 * 60 * 1000;
  const weights = packages.map(() => 0.5 + random() * 1.5);
  const weightsSum = weights.reduce((acc, value) => acc + value, 0);

  return packages
    .map((packageName, index) => {
      const ratio = weights[index] / weightsSum;
      const appTotal = Math.max(2 * 60 * 1000, Math.round(targetTotal * ratio * (0.85 + random() * 0.3)));
      const lastUsed = endTime - Math.floor(random() * Math.max(1, endTime - startTime));
      const launchCount = Math.max(1, Math.round(appTotal / ((5 + random() * 18) * 60 * 1000)));

      return normalizeUsageEntry({
        packageName,
        totalTime: appTotal,
        lastUsed,
        launchCount,
      });
    })
    .filter((app) => !isSystemPackage(app.packageName))
    .sort((a, b) => b.totalTime - a.totalTime);
};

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

    // En dev (Expo Go / Metro) siempre retornar true para mostrar datos simulados
    return __DEV__;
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

    return simulateUsageStats(startTime, endTime);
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
