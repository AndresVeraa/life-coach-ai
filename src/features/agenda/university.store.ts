/**
 * University Store - Gestión del Calendario Académico
 * Las fechas del semestre las configura el usuario (academicCalendar.ts).
 * Todas las fechas son claves locales 'YYYY-MM-DD' (src/shared/utils/date.ts).
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Subject,
  SubjectFormData,
  StudyBlock,
  AcademicEvent,
  WeeklyStudySummary,
  SubjectWeeklySummary,
  CutPeriod,
  DayOfWeek,
  BlockType,
  AlertLevel,
  SUBJECT_TYPE_COLORS,
  DAYS_OF_WEEK,
  calculateWeeklyStudyHours,
  adjustHoursForEvaluationWeek,
  generateId,
  timeToMinutes,
  minutesToTime,
  calculateDurationHours,
} from '@/types/university.types';
import { useScheduleStore, ScheduleBlock } from '@/store/schedule.store';
import { blocksForDate } from '@/features/home/commitments';
import { useTasksStore, Task } from '@/features/tasks/tasks.store';
import {
  addDaysToKey,
  dayIndexOfKey,
  diffDaysKeys,
  mondayOfKey,
  toLocalDateKey,
  todayKey,
} from '@/shared/utils/date';
import { dedupeIds } from '@/shared/utils/id';
import {
  AcademicCalendarConfig,
  CALENDAR_EVENT_PREFIX,
  buildAcademicEvents,
  buildDefaultAcademicCalendar,
  getCutPeriod,
  getSemesterPhase,
  isEvaluationWeekFor,
  isLegacyFixedCalendarEvent,
  isPreEvaluationWeekFor,
  validateAcademicCalendar,
} from './academicCalendar';

// ============================================
// TIPOS DEL STORE
// ============================================

interface UniversityState {
  // Data
  subjects: Subject[];
  studyBlocks: StudyBlock[];
  academicEvents: AcademicEvent[];
  /** Semestre configurado por el usuario (o estimado si confirmedByUser = false) */
  academicCalendar: AcademicCalendarConfig | null;
  isInitialized: boolean;
  
  // Actions - Initialization
  /** Crea un semestre estimado si aún no hay ninguno */
  ensureAcademicCalendar: () => void;
  /** Guarda el semestre del usuario y regenera sus eventos. Devuelve false si no es válido. */
  setAcademicCalendar: (config: AcademicCalendarConfig) => boolean;
  
  // Actions - Subjects
  addSubject: (data: SubjectFormData) => Subject;
  updateSubject: (id: string, data: Partial<SubjectFormData>) => void;
  deleteSubject: (id: string) => void;
  getSubjectById: (id: string) => Subject | undefined;
  
  // Actions - Study Blocks
  generateSmartStudyPlan: (weekStart: string) => StudyBlock[];
  addStudyBlock: (block: Omit<StudyBlock, 'id' | 'createdAt'>) => StudyBlock;
  updateStudyBlock: (id: string, data: Partial<StudyBlock>) => void;
  deleteStudyBlock: (id: string) => void;
  markBlockCompleted: (blockId: string) => void;
  /** Marca o desmarca un bloque de estudio (desde Hoy) */
  setStudyBlockCompleted: (blockId: string, completed: boolean) => void;
  getBlocksForDate: (date: string) => StudyBlock[];
  getBlocksForWeek: (weekStart: string) => StudyBlock[];
  
  // Actions - Academic Calendar
  addAcademicEvent: (event: Omit<AcademicEvent, 'id'>) => AcademicEvent;
  getUpcomingAcademicEvents: (days: number) => AcademicEvent[];
  getDaysUntilNextEvaluation: () => number;
  getCutPeriodForDate: (date: string) => CutPeriod;
  isEvaluationWeek: (date: string) => boolean;
  isPreEvaluationWeek: (date: string) => boolean;
  
  // Actions - Summaries
  getWeeklySummary: (weekStart: string) => WeeklyStudySummary;
  getTodaySchedule: () => { classes: StudyBlock[]; studyBlocks: StudyBlock[] };
  
  // Utility
  reset: () => void;
}

// ============================================
// HELPER FUNCTIONS
// ============================================

// Fechas: claves locales 'YYYY-MM-DD'. Exportadas para las pruebas.

/** Lunes de la semana de la fecha */
export function getWeekStart(dateStr: string): string {
  return mondayOfKey(dateStr);
}

/** Lunes a sábado de la semana que empieza en weekStart */
export function getWeekDates(weekStart: string): string[] {
  return Array.from({ length: 6 }, (_, i) => addDaysToKey(weekStart, i));
}

const WEEKDAYS: DayOfWeek[] = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

/** Día de la semana de la fecha; null el domingo (no hay clases) */
export function getDayOfWeek(dateStr: string): DayOfWeek | null {
  const dayIndex = dayIndexOfKey(dateStr);
  return dayIndex === 0 ? null : WEEKDAYS[dayIndex - 1];
}

/** Días de calendario de date1 a date2 */
export function daysBetween(date1: string, date2: string): number {
  return diffDaysKeys(date1, date2);
}

function getToday(): string {
  return todayKey();
}

// ============================================
// INITIAL STATE
// ============================================

const initialState = {
  subjects: [] as Subject[],
  studyBlocks: [] as StudyBlock[],
  academicEvents: [] as AcademicEvent[],
  academicCalendar: null as AcademicCalendarConfig | null,
  isInitialized: false,
};

/** Calendario vigente; si aún no hay, el estimado para hoy (sin guardarlo) */
const calendarOf = (state: { academicCalendar: AcademicCalendarConfig | null }) =>
  state.academicCalendar ?? buildDefaultAcademicCalendar(todayKey());

/** Sustituye los eventos generados por el calendario y conserva los del usuario */
const mergeCalendarEvents = (events: AcademicEvent[], config: AcademicCalendarConfig) => [
  ...events.filter(e => !e.id.startsWith(CALENDAR_EVENT_PREFIX) && !isLegacyFixedCalendarEvent(e)),
  ...buildAcademicEvents(config),
];

// ============================================
// STORE
// ============================================

export const useUniversityStore = create<UniversityState>()(
  persist(
    (set, get) => ({
      ...initialState,

      // ========================================
      // INITIALIZATION
      // ========================================
      
      ensureAcademicCalendar: () => {
        const { academicCalendar, academicEvents } = get();
        if (academicCalendar) {
          if (!get().isInitialized) set({ isInitialized: true });
          return;
        }
        const config = buildDefaultAcademicCalendar(getToday());
        set({
          academicCalendar: config,
          academicEvents: mergeCalendarEvents(academicEvents, config),
          isInitialized: true,
        });
      },

      setAcademicCalendar: (config) => {
        if (Object.keys(validateAcademicCalendar(config)).length > 0) return false;
        const saved = { ...config, name: config.name.trim(), confirmedByUser: true };
        set(state => ({
          academicCalendar: saved,
          academicEvents: mergeCalendarEvents(state.academicEvents, saved),
          isInitialized: true,
        }));
        return true;
      },

      // ========================================
      // SUBJECTS
      // ========================================

      addSubject: (data: SubjectFormData) => {
        const weeklyStudyHoursNeeded = calculateWeeklyStudyHours(
          data.credits,
          data.weeklyClassHours
        );

        // Asignar color sugerido si no se especificó
        const color = data.color || SUBJECT_TYPE_COLORS[data.type];

        const newSubject: Subject = {
          id: generateId(),
          code: data.code,
          name: data.name,
          credits: data.credits,
          type: data.type,
          weeklyClassHours: data.weeklyClassHours,
          weeklyStudyHoursNeeded,
          classSessions: data.classSessions.map(session => ({
            ...session,
            id: generateId(),
          })),
          color,
          semester: 1, // 2026-1
          professor: data.professor,
          notes: data.notes,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        set(state => ({
          subjects: [...state.subjects, newSubject],
        }));

        return newSubject;
      },

      updateSubject: (id: string, data: Partial<SubjectFormData>) => {
        set(state => ({
          subjects: state.subjects.map(subject => {
            if (subject.id !== id) return subject;

            // Las sesiones del formulario no traen id: se los asignamos para no perderlos
            const { classSessions, ...rest } = data;
            const updated: Subject = {
              ...subject,
              ...rest,
              ...(classSessions && {
                classSessions: classSessions.map(session => ({ ...session, id: generateId() })),
              }),
            };
            
            // Recalcular horas si cambian créditos u horas de clase
            if (data.credits !== undefined || data.weeklyClassHours !== undefined) {
              updated.weeklyStudyHoursNeeded = calculateWeeklyStudyHours(
                updated.credits,
                updated.weeklyClassHours
              );
            }

            updated.updatedAt = new Date().toISOString();
            return updated;
          }),
        }));
      },

      deleteSubject: (id: string) => {
        set(state => ({
          subjects: state.subjects.filter(s => s.id !== id),
          studyBlocks: state.studyBlocks.filter(b => b.subjectId !== id),
        }));
      },

      getSubjectById: (id: string) => {
        return get().subjects.find(s => s.id === id);
      },

      // ========================================
      // STUDY BLOCKS
      // ========================================

      generateSmartStudyPlan: (weekStart: string) => {
        const { subjects, studyBlocks, isEvaluationWeek, isPreEvaluationWeek, getCutPeriodForDate } = get();
        
        if (subjects.length === 0) return [];

        const isEvalWeek = isEvaluationWeek(weekStart);
        const isPreEvalWeek = isPreEvaluationWeek(weekStart);
        const cutPeriod = getCutPeriodForDate(weekStart);
        
        // Eliminar bloques AI existentes de esta semana
        const weekDates = getWeekDates(weekStart);
        const existingNonAIBlocks = studyBlocks.filter(
          b => !b.isAISuggested || !weekDates.includes(b.date || '')
        );

        const newBlocks: StudyBlock[] = [];
        
        // Calcular horas necesarias por materia esta semana
        const subjectHoursNeeded = subjects.map(subject => {
          let hours = subject.weeklyStudyHoursNeeded;
          hours = adjustHoursForEvaluationWeek(hours, isEvalWeek, isPreEvalWeek);
          return { subject, hoursNeeded: hours, hoursAssigned: 0 };
        });

        // Ordenar por prioridad (matemáticas primero, luego técnicas)
        subjectHoursNeeded.sort((a, b) => {
          const priority: Record<string, number> = {
            matematica: 1,
            tecnica: 2,
            laboratorio: 3,
            teorica: 4,
            humanistica: 5,
          };
          return (priority[a.subject.type] || 5) - (priority[b.subject.type] || 5);
        });

        // Horarios preferidos por tipo de materia
        const getPreferredSlots = (type: string): { start: string; end: string; blockSize: number }[] => {
          switch (type) {
            case 'matematica':
            case 'tecnica':
              // Mañanas 8-12, bloques de 2h
              return [
                { start: '08:00', end: '10:00', blockSize: 2 },
                { start: '10:00', end: '12:00', blockSize: 2 },
              ];
            case 'teorica':
            case 'humanistica':
              // Tardes 14-18, bloques de 1h
              return [
                { start: '14:00', end: '15:00', blockSize: 1 },
                { start: '15:00', end: '16:00', blockSize: 1 },
                { start: '16:00', end: '17:00', blockSize: 1 },
                { start: '17:00', end: '18:00', blockSize: 1 },
              ];
            case 'laboratorio':
              // Mañanas o tardes tempranas, bloques de 2h
              return [
                { start: '09:00', end: '11:00', blockSize: 2 },
                { start: '14:00', end: '16:00', blockSize: 2 },
              ];
            default:
              return [
                { start: '14:00', end: '16:00', blockSize: 2 },
              ];
          }
        };

        // Repaso pre-examen (noches 19-21)
        const repasoSlots = [
          { start: '19:00', end: '20:30', blockSize: 1.5 },
          { start: '20:30', end: '22:00', blockSize: 1.5 },
        ];

        // Track de horas por día (máximo 6h por día)
        const hoursPerDay: Record<string, number> = {};
        const occupiedSlots: Record<string, { start: number; end: number; source: string }[]> = {};

        // Inicializar días
        const weekdayDates = weekDates.slice(0, 5); // Lunes a Viernes preferido
        for (const date of weekDates) {
          hoursPerDay[date] = 0;
          occupiedSlots[date] = [];
        }

        // ========================================
        // INTEGRACIÓN: Marcar horas ocupadas de otros módulos
        // ========================================
        
        // 1. Obtener bloques del schedule principal (Mi Día)
        const scheduleBlocks = useScheduleStore.getState().blocks;
        
        // 2. Obtener tareas programadas
        const allTasks = useTasksStore.getState().tasks;
        
        // 3. Agregar bloques del schedule como ocupados
        for (let i = 0; i < 6; i++) { // Lunes a Sábado
          const date = weekDates[i];
          // Compromisos de esa fecha: de una vez o que se repiten cada semana
          const dayBlocks = blocksForDate(scheduleBlocks, date);
          for (const block of dayBlocks) {
            const startMinutes = block.startHour * 60;
            const endMinutes = (block.startHour + block.duration) * 60;
            occupiedSlots[date].push({
              start: startMinutes,
              end: endMinutes,
              source: 'schedule',
            });
          }
        }
        
        // 4. Agregar tareas con horario programado como ocupados
        for (const task of allTasks) {
          if (task.scheduledTimestamp) {
            const taskDate = new Date(task.scheduledTimestamp);
            const dateStr = toLocalDateKey(taskDate);
            
            if (weekDates.includes(dateStr)) {
              const startMinutes = taskDate.getHours() * 60 + taskDate.getMinutes();
              // Duración estimada de tarea: 30 minutos
              occupiedSlots[dateStr].push({
                start: startMinutes,
                end: startMinutes + 30,
                source: 'task',
              });
            }
          }
          
          // Tareas con reminderTime (hábitos)
          if (task.reminderTime && (task.frequency === 'daily' || task.frequency === 'custom')) {
            const [h, m] = task.reminderTime.split(':').map(Number);
            const startMinutes = h * 60 + m;
            
            for (let i = 0; i < 6; i++) {
              const dayIndex = i + 1;
              const date = weekDates[i];
              
              // Verificar si el hábito aplica este día
              let applies = task.frequency === 'daily';
              if (task.frequency === 'custom' && task.repeatDays) {
                applies = task.repeatDays.includes(dayIndex);
              }
              
              if (applies) {
                occupiedSlots[date].push({
                  start: startMinutes,
                  end: startMinutes + 30,
                  source: 'habit',
                });
              }
            }
          }
        }

        // Agregar clases existentes como bloques ocupados
        for (const subject of subjects) {
          for (const session of subject.classSessions) {
            const dayIndex = DAYS_OF_WEEK.indexOf(session.day);
            if (dayIndex >= 0 && dayIndex < weekDates.length) {
              const date = weekDates[dayIndex];
              occupiedSlots[date].push({
                start: timeToMinutes(session.startTime),
                end: timeToMinutes(session.endTime),
                source: 'class',
              });
            }
          }
        }

        // Función para verificar si un slot está disponible
        const isSlotAvailable = (date: string, startTime: string, endTime: string): boolean => {
          const start = timeToMinutes(startTime);
          const end = timeToMinutes(endTime);
          
          // Verificar límites de horario (7am - 10pm)
          if (start < 420 || end > 1320) return false;
          
          // Verificar máximo de horas por día
          const duration = (end - start) / 60;
          if (hoursPerDay[date] + duration > 6) return false;
          
          // Verificar colisiones
          for (const occupied of occupiedSlots[date]) {
            if (!(end <= occupied.start || start >= occupied.end)) {
              return false;
            }
          }
          
          return true;
        };

        // Asignar bloques de estudio
        for (const item of subjectHoursNeeded) {
          const { subject, hoursNeeded } = item;
          let remainingHours = hoursNeeded;
          
          const preferredSlots = getPreferredSlots(subject.type);
          const slotsToTry = isEvalWeek 
            ? [...preferredSlots, ...repasoSlots]
            : preferredSlots;

          // Distribuir entre días de la semana
          const daysToUse = isEvalWeek 
            ? weekDates // Usar todos los días en semana de examen
            : weekdayDates; // Solo lunes-viernes normalmente

          for (const date of daysToUse) {
            if (remainingHours <= 0) break;
            
            for (const slot of slotsToTry) {
              if (remainingHours <= 0) break;
              if (!isSlotAvailable(date, slot.start, slot.end)) continue;

              const duration = Math.min(slot.blockSize, remainingHours);
              const endTime = minutesToTime(timeToMinutes(slot.start) + duration * 60);

              const newBlock: StudyBlock = {
                id: generateId(),
                subjectId: subject.id,
                day: getDayOfWeek(date) as DayOfWeek, // weekDates va de lunes a sábado
                date,
                startTime: slot.start,
                endTime,
                type: isEvalWeek ? 'repaso' : 'estudio',
                isAISuggested: true,
                isCompleted: false,
                cutPeriod,
                createdAt: new Date().toISOString(),
              };

              newBlocks.push(newBlock);
              remainingHours -= duration;
              hoursPerDay[date] += duration;
              occupiedSlots[date].push({
                start: timeToMinutes(slot.start),
                end: timeToMinutes(endTime),
                source: 'study',
              });
              
              item.hoursAssigned += duration;
            }
          }
        }

        // Actualizar store con nuevos bloques
        set(state => ({
          studyBlocks: [...existingNonAIBlocks, ...newBlocks],
        }));

        return newBlocks;
      },

      addStudyBlock: (block) => {
        const newBlock: StudyBlock = {
          ...block,
          id: generateId(),
          createdAt: new Date().toISOString(),
        };

        set(state => ({
          studyBlocks: [...state.studyBlocks, newBlock],
        }));

        return newBlock;
      },

      updateStudyBlock: (id, data) => {
        set(state => ({
          studyBlocks: state.studyBlocks.map(block =>
            block.id === id ? { ...block, ...data } : block
          ),
        }));
      },

      deleteStudyBlock: (id) => {
        set(state => ({
          studyBlocks: state.studyBlocks.filter(b => b.id !== id),
        }));
      },

      setStudyBlockCompleted: (blockId, completed) => {
        set(state => ({
          studyBlocks: state.studyBlocks.map(block =>
            block.id === blockId ? { ...block, isCompleted: completed } : block
          ),
        }));
      },

      markBlockCompleted: (blockId) => {
        set(state => ({
          studyBlocks: state.studyBlocks.map(block =>
            block.id === blockId ? { ...block, isCompleted: true } : block
          ),
        }));
      },

      getBlocksForDate: (date) => {
        const { studyBlocks } = get();
        return studyBlocks.filter(b => b.date === date);
      },

      getBlocksForWeek: (weekStart) => {
        const { studyBlocks } = get();
        const weekDates = getWeekDates(weekStart);
        return studyBlocks.filter(b => b.date && weekDates.includes(b.date));
      },

      // ========================================
      // ACADEMIC CALENDAR
      // ========================================

      addAcademicEvent: (event) => {
        const newEvent: AcademicEvent = {
          ...event,
          id: generateId(),
        };

        set(state => ({
          academicEvents: [...state.academicEvents, newEvent],
        }));

        return newEvent;
      },

      getUpcomingAcademicEvents: (days) => {
        const { academicEvents } = get();
        const today = getToday();
        const futureDateStr = addDaysToKey(today, days);

        return academicEvents
          .filter(event => event.startDate >= today && event.startDate <= futureDateStr)
          .sort((a, b) => a.startDate.localeCompare(b.startDate));
      },

      getDaysUntilNextEvaluation: () => {
        const { academicEvents } = get();
        const today = getToday();

        const nextEvaluation = academicEvents
          .filter(e => e.type === 'evaluacion' && e.startDate >= today)
          .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];

        if (!nextEvaluation) return -1;
        return daysBetween(today, nextEvaluation.startDate);
      },

      getCutPeriodForDate: (date) => getCutPeriod(calendarOf(get()), date),

      isEvaluationWeek: (date) => isEvaluationWeekFor(calendarOf(get()), date),

      isPreEvaluationWeek: (date) => isPreEvaluationWeekFor(calendarOf(get()), date),

      // ========================================
      // SUMMARIES
      // ========================================

      getWeeklySummary: (weekStart) => {
        const { subjects, studyBlocks, isEvaluationWeek, isPreEvaluationWeek, getCutPeriodForDate } = get();
        
        const weekEndStr = addDaysToKey(weekStart, 5);
        const calendar = calendarOf(get());
        // La semana cuenta como del semestre si algún día cae dentro
        const inSemester =
          getSemesterPhase(calendar, weekEndStr) !== 'antes' &&
          getSemesterPhase(calendar, weekStart) !== 'despues';

        const isEvalWeek = isEvaluationWeek(weekStart);
        const isPreEvalWeek = isPreEvaluationWeek(weekStart);
        const cutPeriod = getCutPeriodForDate(weekStart);

        const weekDates = getWeekDates(weekStart);
        const weekBlocks = studyBlocks.filter(b => b.date && weekDates.includes(b.date));

        const bySubject: SubjectWeeklySummary[] = subjects.map(subject => {
          const baseHours = subject.weeklyStudyHoursNeeded;
          const hoursNeeded = adjustHoursForEvaluationWeek(baseHours, isEvalWeek, isPreEvalWeek);
          
          const subjectBlocks = weekBlocks.filter(b => b.subjectId === subject.id);
          const hoursPlanned = subjectBlocks.reduce((sum, block) => {
            return sum + calculateDurationHours(block.startTime, block.endTime);
          }, 0);
          
          const hoursCompleted = subjectBlocks
            .filter(b => b.isCompleted)
            .reduce((sum, block) => {
              return sum + calculateDurationHours(block.startTime, block.endTime);
            }, 0);

          return {
            subjectId: subject.id,
            subjectName: subject.name,
            subjectColor: subject.color,
            hoursNeeded,
            hoursPlanned,
            hoursCompleted,
            deficit: hoursNeeded - hoursPlanned,
          };
        });

        const totalHoursNeeded = bySubject.reduce((sum, s) => sum + s.hoursNeeded, 0);
        const totalHoursPlanned = bySubject.reduce((sum, s) => sum + s.hoursPlanned, 0);
        const totalHoursCompleted = bySubject.reduce((sum, s) => sum + s.hoursCompleted, 0);
        const deficitHours = Math.max(0, totalHoursNeeded - totalHoursPlanned);
        const surplusHours = Math.max(0, totalHoursPlanned - totalHoursNeeded);

        let alertLevel: AlertLevel = 'ok';
        if (deficitHours > totalHoursNeeded * 0.3) {
          alertLevel = 'critical';
        } else if (deficitHours > 0) {
          alertLevel = 'warning';
        }

        return {
          weekStart,
          weekEnd: weekEndStr,
          inSemester,
          isEvaluationWeek: isEvalWeek,
          isPreEvaluationWeek: isPreEvalWeek,
          cutPeriod,
          bySubject,
          totalHoursNeeded,
          totalHoursPlanned,
          totalHoursCompleted,
          alertLevel,
          deficitHours,
          surplusHours,
        };
      },

      getTodaySchedule: () => {
        const { subjects, studyBlocks } = get();
        const today = getToday();
        const dayOfWeek = getDayOfWeek(today);

        // Obtener clases de hoy (el domingo no hay)
        const classBlocks: StudyBlock[] = [];
        for (const subject of dayOfWeek ? subjects : []) {
          for (const session of subject.classSessions) {
            if (session.day === dayOfWeek) {
              classBlocks.push({
                id: `class-${subject.id}-${session.id}`,
                subjectId: subject.id,
                day: session.day,
                date: today,
                startTime: session.startTime,
                endTime: session.endTime,
                type: 'clase',
                isAISuggested: false,
                isCompleted: false,
                cutPeriod: 'corte1', // No relevante para clases
                createdAt: subject.createdAt,
              });
            }
          }
        }

        // Obtener bloques de estudio de hoy
        const todayStudyBlocks = studyBlocks.filter(b => b.date === today);

        return {
          classes: classBlocks.sort((a, b) => a.startTime.localeCompare(b.startTime)),
          studyBlocks: todayStudyBlocks.sort((a, b) => a.startTime.localeCompare(b.startTime)),
        };
      },

      // ========================================
      // UTILITY
      // ========================================

      reset: () => {
        set(initialState);
      },
    }),
    {
      name: 'university-storage',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      // v0 → v1: se quita el calendario fijo 2026-1 (se crea uno configurable)
      // y se reasignan IDs repetidos del esquema anterior.
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<typeof initialState>;
        if (version < 1) {
          const events = (state.academicEvents ?? []).filter(e => !isLegacyFixedCalendarEvent(e));
          return {
            ...state,
            subjects: dedupeIds(state.subjects ?? []).items,
            studyBlocks: dedupeIds(state.studyBlocks ?? []).items,
            academicEvents: dedupeIds(events).items,
            academicCalendar: null,
            isInitialized: false,
          };
        }
        return state;
      },
      partialize: (state) => ({
        subjects: state.subjects,
        studyBlocks: state.studyBlocks,
        academicEvents: state.academicEvents,
        academicCalendar: state.academicCalendar,
        isInitialized: state.isInitialized,
      }),
    }
  )
);

// ============================================
// SELECTORS
// ============================================

export const selectSubjects = (state: UniversityState) => state.subjects;
export const selectStudyBlocks = (state: UniversityState) => state.studyBlocks;
export const selectAcademicEvents = (state: UniversityState) => state.academicEvents;
export const selectIsInitialized = (state: UniversityState) => state.isInitialized;

// ============================================
// HOOKS HELPERS
// ============================================

/**
 * Hook para obtener el resumen de la semana actual
 */
export function useCurrentWeekSummary(): WeeklyStudySummary {
  const getWeeklySummary = useUniversityStore(state => state.getWeeklySummary);
  const weekStart = getWeekStart(todayKey());
  return getWeeklySummary(weekStart);
}

/**
 * Hook para obtener el horario de hoy
 */
export function useTodaySchedule() {
  return useUniversityStore(state => state.getTodaySchedule());
}

/**
 * Hook para obtener días hasta el próximo examen
 */
export function useDaysUntilNextEvaluation(): number {
  return useUniversityStore(state => state.getDaysUntilNextEvaluation());
}
