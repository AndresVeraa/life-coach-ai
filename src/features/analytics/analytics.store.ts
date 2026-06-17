import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PatternAnalysis } from '@/services/analytics/patternAnalyzer';
import { Prediction } from '@/services/analytics/predictor';
import { Insight } from '@/services/analytics/insights';
import {
  AppUsage,
  getUsageStats,
  hasUsageStatsPermission,
  openUsageStatsSettings,
} from '@/services/deviceUsage/DeviceUsageModule';
import { getTodayRange, getWeekRange } from '@/services/deviceUsage/usageMapper';

/**
 * Estado completo del análisis y predicciones
 */
export interface AnalyticsState {
  // Análisis actual
  analysis: PatternAnalysis | null;
  prediction: Prediction | null;
  insights: Insight[];

  // Metadatos
  lastAnalyzedAt: number | null;
  analysisFrequency: 'daily' | 'weekly' | 'manual'; // Cuándo hacer análisis

  // Histórico (para ver tendencias)
  previousPredictions: Prediction[];
  analysisHistory: { timestamp: number; analysis: PatternAnalysis }[];

  // Configuración
  targetMinutesLostPerWeek: number; // Meta (default 3 horas = 180 min)
  enableAutoAnalysis: boolean; // Automático vs manual

  // Uso del celular
  deviceUsageToday: AppUsage[];
  deviceUsageWeek: AppUsage[][];
  topApps: AppUsage[];
  totalScreenTimeToday: number;
  totalScreenTimeWeek: number;
  weeklyComparison: {
    thisWeek: number;
    lastWeek: number;
    changePercent: number;
    isImproving: boolean;
  };
  screenTimeLimit: number;
  limitExceeded: boolean;
  hasPermission: boolean;
  isLoadingUsage: boolean;
  usageError: string | null;
  lastFetched: number | null;

  // Acciones
  setAnalysis: (analysis: PatternAnalysis) => void;
  setPrediction: (prediction: Prediction) => void;
  setInsights: (insights: Insight[]) => void;
  updateAll: (analysis: PatternAnalysis, prediction: Prediction, insights: Insight[]) => void;

  // Histórico
  addToPredictionHistory: (prediction: Prediction) => void;
  getPredictionTrend: () => number; // % mejora o empeoramiento
  clearHistory: () => void;

  // Configuración
  setTarget: (minutes: number) => void;
  setAutoAnalysis: (enabled: boolean) => void;
  setAnalysisFrequency: (frequency: 'daily' | 'weekly' | 'manual') => void;

  // Uso del celular
  checkPermission: () => Promise<void>;
  requestPermission: () => void;
  fetchUsageData: () => Promise<void>;
  setScreenTimeLimit: (hours: number) => void;
  getTopApps: (limit?: number) => AppUsage[];
}

/**
 * Zustand store para Analytics
 */
export const useAnalyticsStore = create<AnalyticsState>()(
  persist(
    (set, get) => ({
      // Estado inicial
      analysis: null,
      prediction: null,
      insights: [],
      lastAnalyzedAt: null,
      analysisFrequency: 'weekly',
      previousPredictions: [],
      analysisHistory: [],
      targetMinutesLostPerWeek: 180, // 3 horas
      enableAutoAnalysis: true,
      deviceUsageToday: [],
      deviceUsageWeek: [],
      topApps: [],
      totalScreenTimeToday: 0,
      totalScreenTimeWeek: 0,
      weeklyComparison: {
        thisWeek: 0,
        lastWeek: 0,
        changePercent: 0,
        isImproving: true,
      },
      screenTimeLimit: 4 * 60 * 60 * 1000,
      limitExceeded: false,
      hasPermission: false,
      isLoadingUsage: false,
      usageError: null,
      lastFetched: null,

      // === SETTERS ===
      setAnalysis: (analysis) => {
        set({ analysis, lastAnalyzedAt: Date.now() });
      },

      setPrediction: (prediction) => {
        set((state) => ({
          prediction,
          previousPredictions: [prediction, ...state.previousPredictions.slice(0, 12)], // Guardar 12
        }));
      },

      setInsights: (insights) => {
        set({ insights });
      },

      updateAll: (analysis, prediction, insights) => {
        set({
          analysis,
          prediction,
          insights,
          lastAnalyzedAt: Date.now(),
          previousPredictions: [prediction, ...get().previousPredictions.slice(0, 12)],
        });
      },

      // === HISTÓRICO ===
      addToPredictionHistory: (prediction) => {
        const current = get().previousPredictions;
        set({
          previousPredictions: [prediction, ...current.slice(0, 11)],
        });
      },

      getPredictionTrend: () => {
        const { previousPredictions } = get();
        if (previousPredictions.length < 2) return 0;

        const latest = previousPredictions[0].minutesLostNextWeek;
        const previous = previousPredictions[1].minutesLostNextWeek;

        const change = ((latest - previous) / previous) * 100;
        return Math.round(change * 10) / 10;
      },

      clearHistory: () => {
        set({
          previousPredictions: [],
          analysisHistory: [],
        });
      },

      // === CONFIGURACIÓN ===
      setTarget: (minutes) => {
        set({ targetMinutesLostPerWeek: minutes });
      },

      setAutoAnalysis: (enabled) => {
        set({ enableAutoAnalysis: enabled });
      },

      setAnalysisFrequency: (frequency) => {
        set({ analysisFrequency: frequency });
      },

      checkPermission: async () => {
        try {
          const granted = await hasUsageStatsPermission();
          set({ hasPermission: granted });
        } catch {
          set({ hasPermission: false });
        }
      },

      requestPermission: () => {
        openUsageStatsSettings();
      },

      fetchUsageData: async () => {
        set({ isLoadingUsage: true, usageError: null });

        try {
          await get().checkPermission();

          if (!get().hasPermission) {
            set({
              deviceUsageToday: [],
              deviceUsageWeek: [],
              topApps: [],
              totalScreenTimeToday: 0,
              totalScreenTimeWeek: 0,
              limitExceeded: false,
              isLoadingUsage: false,
              lastFetched: Date.now(),
            });
            return;
          }

          const today = getTodayRange();
          const usageToday = await getUsageStats(today.start, today.end);

          const weekData: AppUsage[][] = [];
          for (let day = 6; day >= 0; day -= 1) {
            const dayStart = new Date();
            dayStart.setDate(dayStart.getDate() - day);
            dayStart.setHours(0, 0, 0, 0);

            const dayEnd = new Date(dayStart);
            dayEnd.setHours(23, 59, 59, 999);

            const usage = await getUsageStats(dayStart.getTime(), dayEnd.getTime());
            weekData.push(usage);
          }

          const totalToday = usageToday.reduce((sum, item) => sum + item.totalTime, 0);
          const totalWeek = weekData.flat().reduce((sum, item) => sum + item.totalTime, 0);
          const topApps = [...usageToday]
            .sort((a, b) => b.totalTime - a.totalTime)
            .slice(0, 5);

          const thisWeek = totalWeek;
          const lastWeekRange = getWeekRange(1);
          const lastWeekUsage = await getUsageStats(lastWeekRange.start, lastWeekRange.end);
          const lastWeek = lastWeekUsage.reduce((sum, item) => sum + item.totalTime, 0);

          const changePercent =
            lastWeek > 0 ? ((thisWeek - lastWeek) / lastWeek) * 100 : thisWeek > 0 ? 100 : 0;

          const limit = get().screenTimeLimit;

          set({
            deviceUsageToday: usageToday,
            deviceUsageWeek: weekData,
            topApps,
            totalScreenTimeToday: totalToday,
            totalScreenTimeWeek: totalWeek,
            weeklyComparison: {
              thisWeek,
              lastWeek,
              changePercent,
              isImproving: thisWeek <= lastWeek,
            },
            limitExceeded: totalToday > limit,
            isLoadingUsage: false,
            usageError: null,
            lastFetched: Date.now(),
          });
        } catch (error) {
          set({
            isLoadingUsage: false,
            usageError: error instanceof Error ? error.message : 'Error al cargar uso del dispositivo',
          });
        }
      },

      setScreenTimeLimit: (hours) => {
        const safeHours = Math.max(1, Math.min(10, Math.round(hours)));
        const newLimit = safeHours * 60 * 60 * 1000;
        set((state) => ({
          screenTimeLimit: newLimit,
          limitExceeded: state.totalScreenTimeToday > newLimit,
        }));
      },

      getTopApps: (limit = 5) => {
        return get().topApps.slice(0, Math.max(1, limit));
      },
    }),
    {
      name: 'analytics-store',
      storage: AsyncStorage as any,
    }
  )
);

// ============================================
// HOOKS PARA USAR EN COMPONENTES
// ============================================

/**
 * Hook para obtener estado de análisis
 */
export const useAnalytics = () => {
  const {
    analysis,
    prediction,
    insights,
    lastAnalyzedAt,
    targetMinutesLostPerWeek,
    getPredictionTrend,
    usageError,
  } = useAnalyticsStore();

  return {
    analysis,
    prediction,
    insights,
    lastAnalyzedAt,
    targetMinutesLostPerWeek,
    trend: getPredictionTrend(),
    usageError,
    isAnalysisStale: lastAnalyzedAt && Date.now() - lastAnalyzedAt > 24 * 60 * 60 * 1000,
  };
};

/**
 * Hook para actualizar análisis
 */
export const useAnalyticsUpdate = () => {
  const { setAnalysis, setPrediction, setInsights, updateAll } = useAnalyticsStore();

  return {
    setAnalysis,
    setPrediction,
    setInsights,
    updateAll,
  };
};

/**
 * Hook para histórico
 */
export const useAnalyticsHistory = () => {
  const {
    previousPredictions,
    addToPredictionHistory,
    clearHistory,
    getPredictionTrend,
    analysisHistory,
  } = useAnalyticsStore();

  return {
    previousPredictions,
    analysisHistory,
    addToPredictionHistory,
    clearHistory,
    trend: getPredictionTrend(),
  };
};

/**
 * Hook para configuración
 */
export const useAnalyticsSettings = () => {
  const {
    enableAutoAnalysis,
    analysisFrequency,
    targetMinutesLostPerWeek,
    setTarget,
    setAutoAnalysis,
    setAnalysisFrequency,
  } = useAnalyticsStore();

  return {
    enableAutoAnalysis,
    analysisFrequency,
    targetMinutesLostPerWeek,
    setTarget,
    setAutoAnalysis,
    setAnalysisFrequency,
  };
};

/**
 * EJEMPLO DE USO:
 *
 * // En un componente
 * import { useAnalytics, useAnalyticsUpdate } from '@/features/analytics/analytics.store';
 *
 * const MyComponent = () => {
 *   const { prediction, insights, trend } = useAnalytics();
 *   const { updateAll } = useAnalyticsUpdate();
 *
 *   // Analizando datos
 *   const analysis = patternAnalyzer.analyzeAll(sessions, metrics);
 *   const prediction = predictor.predictNextWeekMinutesLost(analysis);
 *   const insights = insightsGenerator.generateAllInsights(analysis, prediction);
 *
 *   // Guardar
 *   updateAll(analysis, prediction, insights);
 *
 *   return (
 *     <View>
 *       <Text>{prediction?.hoursLostNextWeek}h próxima semana</Text>
 *       <Text>Trend: {trend > 0 ? '📈 Empeorando' : '📉 Mejorando'}</Text>
 *       {insights.map((i) => (
 *         <Text key={i.id}>{i.title}</Text>
 *       ))}
 *     </View>
 *   );
 * };
 */
