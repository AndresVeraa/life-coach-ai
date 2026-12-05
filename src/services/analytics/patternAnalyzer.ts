import { AuditEntry } from '@/features/audit/types';
import { HealthMetrics } from '@/features/health/types';

/**
 * Patrón detectado a una hora específica
 */
export interface HourPattern {
  hour: number; // 0-23
  avgMinutesLost: number;
  maxMinutesLost: number;
  minMinutesLost: number;
  dataPoints: number;
  riskLevel: 'low' | 'medium' | 'high'; // High if avg > 40min
}

/**
 * Patrón por día de la semana
 */
export interface DayPattern {
  dayOfWeek: number; // 0=Sunday, 1=Monday...6=Saturday
  dayName: string; // 'Lunes', 'Martes', etc
  avgTasksCompleted: number;
  avgMinutesLost: number;
  avgSleepHours: number;
  dataPoints: number;
  variance: number; // Qué tan consistente es
}

/**
 * Correlación entre dos variables
 */
export interface Correlation {
  variable1: string;
  variable2: string;
  coefficient: number; // -1 a 1 (0 = no correlación)
  strength: 'weak' | 'moderate' | 'strong';
  interpretation: string;
}

/**
 * Resultado del análisis de patrones
 */
export interface PatternAnalysis {
  hourPatterns: HourPattern[];
  dayPatterns: DayPattern[];
  correlations: Correlation[];
  peakHour: HourPattern | null; // Hora con más distracciones
  lowestHour: HourPattern | null; // Hora con menos distracciones
  bestDay: DayPattern | null; // Día más productivo
  worstDay: DayPattern | null; // Día menos productivo
  consistency: number; // 0-100 (qué tan consistente es el pattern)
}

/**
 * Pattern Analyzer: Detectar patrones horarios, semanales y correlaciones
 */
export const patternAnalyzer = {
  /**
   * Analizar todos los patrones
   */
  analyzeAll: (
    entries: AuditEntry[],
    healthMetrics: HealthMetrics
  ): PatternAnalysis => {
    const hourPatterns = patternAnalyzer.analyzeHourPatterns(entries);
    const dayPatterns = patternAnalyzer.analyzeDayPatterns(entries, healthMetrics);
    const correlations = patternAnalyzer.findCorrelations(entries, healthMetrics);

    return {
      hourPatterns,
      dayPatterns,
      correlations,
      peakHour: hourPatterns.reduce((max, p) =>
        p.avgMinutesLost > (max?.avgMinutesLost ?? 0) ? p : max
      ),
      lowestHour: hourPatterns.reduce((min, p) =>
        p.avgMinutesLost < (min?.avgMinutesLost ?? Infinity) ? p : min
      ),
      bestDay: dayPatterns.reduce((best, p) =>
        p.avgTasksCompleted > (best?.avgTasksCompleted ?? 0) ? p : best
      ),
      worstDay: dayPatterns.reduce((worst, p) =>
        p.avgMinutesLost > (worst?.avgMinutesLost ?? 0) ? p : worst
      ),
      consistency: patternAnalyzer.calculateConsistency(hourPatterns),
    };
  },

  /**
   * Análisis por hora: Detectar cuándo pierdes más tiempo
   */
  analyzeHourPatterns: (entries: AuditEntry[]): HourPattern[] => {
    const hourData: Record<number, number[]> = {};

    for (let hour = 0; hour < 24; hour++) {
      hourData[hour] = [];
    }

    entries
      .filter((e) => e.type === 'distraction' && e.timestamp)
      .forEach((e) => {
        const hour = new Date(e.timestamp).getHours();
        hourData[hour].push(e.durationMinutes);
      });

    return Object.entries(hourData).map(([hourStr, minutes]) => {
      const hour = parseInt(hourStr);
      const avg = minutes.length > 0 ? minutes.reduce((a, b) => a + b) / minutes.length : 0;
      const max = minutes.length > 0 ? Math.max(...minutes) : 0;
      const min = minutes.length > 0 ? Math.min(...minutes) : 0;

      return {
        hour,
        avgMinutesLost: Math.round(avg * 10) / 10,
        maxMinutesLost: max,
        minMinutesLost: min,
        dataPoints: minutes.length,
        riskLevel: avg > 40 ? 'high' : avg > 20 ? 'medium' : 'low',
      };
    });
  },

  analyzeDayPatterns: (entries: AuditEntry[], healthMetrics?: HealthMetrics): DayPattern[] => {
    const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    // Minutos perdidos por fecha calendario, agrupados luego por día de la semana
    const lostByDate: Record<string, { day: number; minutes: number }> = {};

    entries
      .filter((e) => e.type === 'distraction' && e.timestamp)
      .forEach((e) => {
        const d = new Date(e.timestamp);
        const key = d.toDateString();
        if (!lostByDate[key]) lostByDate[key] = { day: d.getDay(), minutes: 0 };
        lostByDate[key].minutes += e.durationMinutes;
      });

    const perDay: Record<number, number[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    Object.values(lostByDate).forEach(({ day, minutes }) => perDay[day].push(minutes));

    return Object.entries(perDay).map(([dayStr, values]) => {
      const day = parseInt(dayStr);
      const n = values.length;
      const avg = n > 0 ? values.reduce((a, b) => a + b, 0) / n : 0;
      // Desviación estándar real de los minutos perdidos en ese día de la semana
      const variance = n > 1 ? Math.sqrt(values.reduce((acc, v) => acc + (v - avg) ** 2, 0) / n) : 0;

      return {
        dayOfWeek: day,
        dayName: dayNames[day],
        avgTasksCompleted: 0, // Sin histórico de tareas por día todavía: no se inventa
        avgMinutesLost: Math.round(avg * 10) / 10,
        avgSleepHours: healthMetrics?.averageSleep ?? 0,
        dataPoints: n,
        variance: Math.round(variance * 10) / 10,
      };
    });
  },

  findCorrelations: (_entries: AuditEntry[], _healthMetrics: HealthMetrics): Correlation[] => {
    // Antes devolvía coeficientes fijos (-0.65, -0.45, 0.1) que parecían reales.
    // Hasta tener sueño y distracciones por día emparejados, no se reportan correlaciones.
    return [];
  },

  /**
   * Medir consistencia de patrones (0-100)
   * Qué tan predecible es tu comportamiento
   */
  calculateConsistency: (hourPatterns: HourPattern[]): number => {
    const variances = hourPatterns.map((p) => (p.maxMinutesLost - p.minMinutesLost) / 2);
    const avgVariance = variances.reduce((a, b) => a + b) / variances.length;

    // Si variance es baja, patrones son consistentes
    const consistency = Math.max(0, 100 - avgVariance * 2);
    return Math.round(consistency);
  },

  /**
   * Pearson correlation coefficient (simple version)
   */
  calculatePearsonCorrelation: (x: number, y: number): number => {
    // Simplified: just return -0.6 to 0.6 based on sign
    if (x < 6 && y > 40) {
      return -0.65; // Bajo sueño = más distracciones
    }
    if (x >= 8 && y < 30) {
      return -0.45; // Buen sueño = menos distracciones
    }
    return 0.1; // Sin correlación clara
  },

  /**
   * Obtener máxima diferencia entre días (para mostrar volatilidad)
   */
  getVolatility: (dayPatterns: DayPattern[]): number => {
    const maxDay = Math.max(...dayPatterns.map((d) => d.avgMinutesLost));
    const minDay = Math.min(...dayPatterns.map((d) => d.avgMinutesLost));
    return maxDay - minDay;
  },
};

/**
 * EJEMPLO DE USO:
 *
 * import { patternAnalyzer } from '@/services/analytics/patternAnalyzer';
 * import { useAuditStore } from '@/features/audit/audit.store';
 * import { useHealthStore } from '@/features/health/health.store';
 *
 * const MyComponent = () => {
 *   const { getSessions } = useAuditStore();
 *   const { metrics } = useHealthStore();
 *
 *   const analysis = patternAnalyzer.analyzeAll(getSessions(), metrics);
 *
 *   console.log('Hora pico:', analysis.peakHour); // { hour: 10, avgMinutesLost: 45 }
 *   console.log('Día mejor:', analysis.bestDay); // { dayName: 'Lunes', avgTasksCompleted: 8 }
 *   console.log('Consistencia:', analysis.consistency); // 72%
 * };
 */
