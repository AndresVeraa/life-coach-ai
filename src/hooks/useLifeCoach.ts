import { useCallback, useMemo, useState } from 'react';
import useTasksStore from '@/store/useTasksStore';
import {
  generateDailyFeedback,
  DailyFeedbackSections,
  DailyFeedbackResult,
} from '@/services/aiService';

export interface UseLifeCoachInput {
  sleepHours: number;
  mainFocus: string;
}

export interface UseLifeCoachReturn {
  isLoading: boolean;
  error: string | null;
  feedbackText: string;
  feedbackSections: DailyFeedbackSections | null;
  generateFeedback: (input: UseLifeCoachInput) => Promise<void>;
  clearFeedback: () => void;
}

const DEFAULT_ERROR = 'No fue posible obtener feedback del Life Coach IA.';

const formatFeedbackText = (result: DailyFeedbackResult): string => {
  const { diagnostico, reto24h, libro } = result.sections;

  return [
    `Diagnóstico del día:\n${diagnostico}`,
    `Reto de 24 horas:\n${reto24h}`,
    `Libro recomendado: ${libro.titulo} — ${libro.autor}\n${libro.porQue}`,
  ].join('\n\n');
};

export const useLifeCoach = (): UseLifeCoachReturn => {
  const tasks = useTasksStore((state) => state.tasks);
  const getTasksForDate = useTasksStore((state) => state.getTasksForDate);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSections, setFeedbackSections] = useState<DailyFeedbackSections | null>(null);

  const todayTasks = useMemo(() => getTasksForDate(new Date()), [tasks, getTasksForDate]);

  const clearFeedback = useCallback(() => {
    setError(null);
    setFeedbackText('');
    setFeedbackSections(null);
  }, []);

  const generateFeedback = useCallback(
    async ({ sleepHours, mainFocus }: UseLifeCoachInput) => {
      setIsLoading(true);
      setError(null);

      try {
        const completed = todayTasks.filter((task) => task.completed);
        const failed = todayTasks.filter((task) => !task.completed);

        const result = await generateDailyFeedback({
          completedTasks: completed.length,
          failedTasks: failed.length,
          sleepHours,
          mainFocus,
          completedTaskTitles: completed.map((t) => t.title),
          failedTaskTitles: failed.map((t) => t.title),
        });

        setFeedbackSections(result.sections);
        setFeedbackText(formatFeedbackText(result));
      } catch (err: any) {
        setError(err?.message || DEFAULT_ERROR);
      } finally {
        setIsLoading(false);
      }
    },
    [todayTasks]
  );

  return {
    isLoading,
    error,
    feedbackText,
    feedbackSections,
    generateFeedback,
    clearFeedback,
  };
};

export default useLifeCoach;
