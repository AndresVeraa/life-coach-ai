import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  StyleSheet,
  Keyboard,
  Dimensions,
  PanResponder,
  Pressable,
  Switch,
} from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useScheduleStore, SCHEDULE_COLORS } from '../store/schedule.store';
import type { ScheduleBlock, BlockNote } from '../store/schedule.store';
import { useTasksStore, getCategoryConfig, timeToDecimal } from '@/features/tasks/tasks.store';
import { useHealthStore } from '../features/health/health.store';
import { useClasesParaTimeline, ClaseTimeline } from '../features/agenda/hooks/useClasesHoy';
import { useUniversityStore, useDaysUntilNextEvaluation } from '../features/agenda/university.store';
import { useTheme } from '@/theme/ThemeContext';
import type { ColorPalette } from '@/theme/tokens';
import { useToday } from '@/shared/hooks/useToday';
import { addDaysToKey, diffDaysKeys, isDateKey, isSameLocalDay, parseDateKey, type DateKey } from '@/shared/utils/date';
import { blocksForDate, isBlockDoneOn } from '@/features/home/commitments';
import { ACTIONS, CONCEPTS } from '@/shared/copy/vocabulary';
import { buildDayAgenda, dayProgress, minToHHmm, pickNow, type DayItem } from '@/features/home/dayAgenda';
import { useGoalsStore } from '@/features/goals/goals.store';
import { usePreferencesStore } from '@/features/profile/preferences.store';
import { focusTargetFromItem } from '@/features/focus/focus.types';
import { useStartFocus } from '@/features/focus/useStartFocus';
import { TodayHeader } from '@/features/home/components/TodayHeader';
import { WeekStrip, type WeekDay } from '@/features/home/components/WeekStrip';
import { NowCard } from '@/features/home/components/NowCard';
import { DayList } from '@/features/home/components/DayList';
import { AddSheet } from '@/features/home/components/AddSheet';
import { StepSheet } from '@/features/home/components/StepSheet';
import { OpenSessionBanner } from '@/features/focus/OpenSessionBanner';
import { itemIcon, KIND_LABEL } from '@/features/home/components/itemVisuals';
import { SegmentedControl, UI_ICONS } from '@/shared/ui';
import { Ionicons } from '@expo/vector-icons';
import {
  HOUR_HEIGHT,
  MIN_ITEM_MINUTES,
  computeRange,
  findPrepSlots,
  formatHourDecimal,
  gridHours,
  hoursToMinutes,
  layoutTimeline,
  minuteToY,
  rangeHeight,
  type TimeSpan,
} from '@/features/home/timeline';

type NavigationProp = NativeStackNavigationProp<any>;

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const FULL_DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
/** Nombre del día en el horario de Universidad (índice 0 = domingo, sin clases) */
const DAY_NAMES = ['', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
/** Ancho de la columna de horas a la izquierda de la línea de tiempo */
const TIME_GUTTER = 48;
/** Mitad de la altura de las líneas marcadoras (ahora, despertar, dormir) */
const MARKER_HALF = 11;

const BLOCK_TYPES: { label: string; value: ScheduleBlock['type'] }[] = [
  { label: '📚 Clase', value: 'class' },
  { label: '💼 Trabajo', value: 'work' },
  { label: '📌 Otro', value: 'other' },
];

// Opciones de hora cada 15 min (00:00 → 24:00) para el selector
const TIME_OPTIONS: { label: string; value: number }[] = Array.from({ length: 97 }, (_, i) => ({
  label: formatHourDecimal(i / 4),
  value: i / 4,
}));
const START_TIME_OPTIONS = TIME_OPTIONS.filter((t) => t.value < 24);

type ViewMode = 'lista' | 'horas';
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

type TimelineItem = TimeSpan &
  (
    | { kind: 'block'; key: string; block: ScheduleBlock }
    | { kind: 'clase'; key: string; clase: ClaseTimeline }
    | { kind: 'task'; key: string; item: DayItem }
    | { kind: 'prep'; key: string; title: string; color: string }
  );

/** Parámetros de la pestaña Hoy: abrir en un día de esta semana (p. ej. desde el Coach) */
export type HoyTabParams = { date?: DateKey } | undefined;

export default function Home() {
  const { colors, isDark } = useTheme();
  const CATEGORY_CONFIG = useMemo(() => getCategoryConfig(isDark), [isDark]);
  const styles = useMemo(() => makeStyles(colors), [colors]);
  
  // Día local actual; se actualiza solo a medianoche y al volver a la app
  const { key: todayKeyStr, dayIndex: todayIndex } = useToday();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(todayIndex);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingBlock, setEditingBlock] = useState<ScheduleBlock | null>(null);

  // Form state
  const [formTitle, setFormTitle] = useState('');
  const [formError, setFormError] = useState<{ field: 'title' | 'time'; message: string } | null>(null);
  const [formStartHour, setFormStartHour] = useState(8);
  const [formEndHour, setFormEndHour] = useState(9);
  const [formType, setFormType] = useState<ScheduleBlock['type']>('class');
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  const [formColor, setFormColor] = useState(SCHEDULE_COLORS[0]);
  // "Se repite cada semana": apagado en compromisos nuevos
  const [formRepeatsWeekly, setFormRepeatsWeekly] = useState(false);

  // Swipe day change via PanResponder
  const swipedRef = useRef(false);
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gestureState) => {
        // Solo capturar si el movimiento horizontal es mayor que el vertical
        return (
          Math.abs(gestureState.dx) > 25 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5
        );
      },
      onPanResponderMove: () => {},
      onPanResponderRelease: (_evt, gestureState) => {
        const screenW = Dimensions.get('window').width;
        const threshold = screenW * 0.18;
        if (Math.abs(gestureState.dx) > threshold && !swipedRef.current) {
          swipedRef.current = true;
          if (gestureState.dx < 0) {
            setSelectedDay((prev) => (prev + 1) % 7);
          } else {
            setSelectedDay((prev) => (prev - 1 + 7) % 7);
          }
          setTimeout(() => { swipedRef.current = false; }, 300);
        }
      },
    })
  ).current;

  const { blocks, addBlock, updateBlock, setRepeatsWeekly, removeBlock, toggleCompleted, addNote, toggleNote, removeNote } = useScheduleStore();

  // --- Notes modal state ---
  const [notesBlock, setNotesBlock] = useState<ScheduleBlock | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const { tasks: allTasks, toggleTask, checkDailyReset } = useTasksStore();
  const steps = useGoalsStore((s) => s.steps);
  const goals = useGoalsStore((s) => s.goals);
  const toggleStep = useGoalsStore((s) => s.toggleStep);
  const studyBlocks = useUniversityStore((s) => s.studyBlocks);
  const academicCalendar = useUniversityStore((s) => s.academicCalendar);
  const setStudyBlockCompleted = useUniversityStore((s) => s.setStudyBlockCompleted);
  const startFocus = useStartFocus();
  const [viewMode, setViewMode] = useState<ViewMode>('lista');
  const [addSheetVisible, setAddSheetVisible] = useState(false);
  const [stepSheet, setStepSheet] = useState<{ visible: boolean; stepId: string | null }>({ visible: false, stepId: null });
  const timelineTopRef = useRef(0);
  const { targetWakeTime, targetBedTime, getTodayLog } = useHealthStore();
  const scrollRef = useRef<ScrollView>(null);

  // Navegación
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProp<{ HoyTab: HoyTabParams }, 'HoyTab'>>();
  const routeDate = route.params?.date;

  // "Ver en Hoy" desde el Coach: mostrar ese día si cae en esta semana
  useEffect(() => {
    if (!routeDate) return;
    if (isDateKey(routeDate)) {
      const idx = todayIndex + diffDaysKeys(todayKeyStr, routeDate);
      if (idx >= 0 && idx <= 6) setSelectedDay(idx);
    }
    navigation.setParams({ date: undefined });
  }, [routeDate, todayIndex, todayKeyStr, navigation]);
  
  // Universidad - Clases y estadísticas
  const clasesDelDia = useClasesParaTimeline(selectedDay);
  const subjects = useUniversityStore(state => state.subjects);
  const isUniversityInitialized = useUniversityStore(state => state.isInitialized);
  const ensureAcademicCalendar = useUniversityStore(state => state.ensureAcademicCalendar);
  const daysUntilExam = useDaysUntilNextEvaluation();
  // Modo Estudiante apagado: sin avisos académicos (exámenes, "configura Universidad")
  const studentMode = usePreferencesStore((st) => st.studentMode);

  // Inicializar calendario académico si es necesario
  useEffect(() => {
    if (!isUniversityInitialized) {
      ensureAcademicCalendar();
    }
  }, [isUniversityInitialized, ensureAcademicCalendar]);

  // Circadian data for timeline markers
  const wakeHour = useMemo(() => timeToDecimal(targetWakeTime), [targetWakeTime]);
  const bedHour = useMemo(() => timeToDecimal(targetBedTime), [targetBedTime]);
  const todayLog = getTodayLog();

  // Cambio de día (medianoche o app reabierta otro día): si se veía "hoy",
  // pasar al nuevo hoy y reiniciar los hábitos diarios.
  const prevTodayRef = useRef({ key: todayKeyStr, dayIndex: todayIndex });
  useEffect(() => {
    const prev = prevTodayRef.current;
    if (prev.key !== todayKeyStr) {
      prevTodayRef.current = { key: todayKeyStr, dayIndex: todayIndex };
      setSelectedDay((d) => (d === prev.dayIndex ? todayIndex : d));
      setCurrentTime(new Date());
    }
    checkDailyReset();
  }, [todayKeyStr, todayIndex, checkDailyReset]);

  // Fecha (local) del día elegido dentro de la semana actual
  const selectedDateKey = useMemo(
    () => addDaysToKey(todayKeyStr, selectedDay - todayIndex),
    [todayKeyStr, todayIndex, selectedDay]
  );

  // Actualizar reloj cada minuto
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
      checkDailyReset();
    }, 60_000);
    return () => clearInterval(interval);
  }, []);


  const dayBlocks = useMemo(() => blocksForDate(blocks, selectedDateKey), [blocks, selectedDateKey]);

  const nowMin = currentTime.getHours() * 60 + currentTime.getMinutes();
  const isToday = selectedDay === todayIndex;

  // Agenda del día elegido: compromisos, clases, estudio, pasos y rutinas
  const agenda = useMemo(
    () =>
      buildDayAgenda({
        dateKey: selectedDateKey,
        todayKey: todayKeyStr,
        blocks,
        subjects,
        calendar: academicCalendar,
        studyBlocks,
        steps,
        goals,
        tasks: allTasks,
        isToday: (ms) => isSameLocalDay(ms, new Date()),
      }),
    [selectedDateKey, todayKeyStr, blocks, subjects, academicCalendar, studyBlocks, steps, goals, allTasks]
  );
  const progress = useMemo(() => dayProgress(agenda), [agenda]);
  const now = useMemo(() => pickNow(agenda, nowMin), [agenda, nowMin]);

  // Semana actual (Dom–Sáb) con punto en los días con compromisos
  const weekDays = useMemo<WeekDay[]>(
    () =>
      DAYS.map((short, idx) => {
        const key = addDaysToKey(todayKeyStr, idx - todayIndex);
        const hasCommitments =
          blocksForDate(blocks, key).length > 0 ||
          (idx > 0 && subjects.some((sub) => sub.classSessions.some((c) => DAY_NAMES[idx] === c.day)));
        return { key, short, long: FULL_DAYS[idx], dayOfMonth: parseDateKey(key).getDate(), isToday: idx === todayIndex, hasCommitments };
      }),
    [todayKeyStr, todayIndex, blocks, subjects]
  );

  const dateLabel = useMemo(() => {
    const d = parseDateKey(selectedDateKey);
    return `${FULL_DAYS[selectedDay]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  }, [selectedDateKey, selectedDay]);
  const progressLabel =
    progress.total === 0
      ? isToday ? 'Nada por marcar hoy' : 'Nada por marcar'
      : `${progress.done} de ${progress.total} listos${isToday ? ' hoy' : ''}`;

    // Marcadores de sueño en minutos. Si la hora de dormir es después de
  // medianoche (≤ despertar), se marca al final del día.
  const wakeMin = Number.isFinite(wakeHour) ? hoursToMinutes(wakeHour) : NaN;
  const bedMin = !Number.isFinite(bedHour)
    ? NaN
    : Number.isFinite(wakeMin) && hoursToMinutes(bedHour) <= wakeMin
      ? 24 * 60
      : hoursToMinutes(bedHour);

  const nowMarker = isToday ? nowMin : NaN;

  // Motor de la línea de tiempo: rango, elementos y columnas para solapes
  const timeline = useMemo(() => {
    const base: TimelineItem[] = [];
    dayBlocks.forEach((block) =>
      base.push({
        kind: 'block',
        key: `b-${block.id}`,
        block,
        startMin: hoursToMinutes(block.startHour),
        endMin: hoursToMinutes(block.startHour + block.duration),
      })
    );
    clasesDelDia.forEach((clase) =>
      base.push({
        kind: 'clase',
        key: `c-${clase.id}`,
        clase,
        startMin: hoursToMinutes(clase.hour),
        endMin: hoursToMinutes(clase.endHour),
      })
    );
    agenda.forEach((item) => {
      if ((item.kind !== 'step' && item.kind !== 'routine') || item.startMin === null) return;
      base.push({
        kind: 'task',
        key: `t-${item.key}`,
        item,
        startMin: item.startMin,
        endMin: Math.max(item.endMin ?? item.startMin + MIN_ITEM_MINUTES, item.startMin + MIN_ITEM_MINUTES),
      });
    });
    const valid = base.filter(
      (i) => Number.isFinite(i.startMin) && Number.isFinite(i.endMin) && i.endMin > i.startMin
    );

    // Incluye la hora actual (si es hoy) para que la línea "ahora" se vea también de madrugada
    const range = computeRange(valid, [wakeMin, bedMin, nowMarker].filter(Number.isFinite));

    // "Preparar <clase>" en la hora libre anterior a cada clase
    const preps: TimelineItem[] = findPrepSlots(
      valid.map((i) => ({
        ...i,
        isClass: (i.kind === 'block' && i.block.type === 'class') || (i.kind === 'clase' && i.clase.type === 'clase'),
      })),
      range.startMin
    ).map(({ item, startMin, endMin }) => ({
      kind: 'prep' as const,
      key: `p-${item.key}`,
      title: item.kind === 'block' ? item.block.title : item.kind === 'clase' ? item.clase.title : '',
      color: item.kind === 'block' ? item.block.color : item.kind === 'clase' ? item.clase.color.replace(/80$/, '') : colors.brand.primary,
      startMin,
      endMin,
    }));

    const all = [...valid, ...preps];
    const busyHours = new Set<number>();
    all.forEach((i) => {
      const end = Math.max(i.endMin, i.startMin + MIN_ITEM_MINUTES);
      for (let h = Math.floor(i.startMin / 60); h * 60 < end; h++) busyHours.add(h);
    });

    return { range, hours: gridHours(range), placed: layoutTimeline(all, range), busyHours };
  }, [dayBlocks, clasesDelDia, agenda, wakeMin, bedMin, nowMarker, colors.brand.primary]);

  // Vista "Por horas": llevar la hora actual a la vista (debajo de Ahora mismo)
  useEffect(() => {
    if (viewMode !== 'horas' || selectedDay !== todayIndex) return;
    const d = new Date();
    const y = minuteToY(d.getHours() * 60 + d.getMinutes(), timeline.range);
    const t = setTimeout(
      () => scrollRef.current?.scrollTo({ y: Math.max(0, timelineTopRef.current + y - HOUR_HEIGHT), animated: true }),
      400
    );
    return () => clearTimeout(t);
    // Solo al cambiar de día visible o de vista
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDay, todayIndex, viewMode]);

  // Abrir modal para AGREGAR
  const openAddModal = (hour: number) => {
    setEditingBlock(null);
    setFormError(null);
    setFormTitle('');
    setFormStartHour(hour);
    setFormEndHour(Math.min(24, hour + 1));
    setFormType('class');
    setFormColor(SCHEDULE_COLORS[blocks.length % SCHEDULE_COLORS.length]);
    setFormRepeatsWeekly(false);
    setShowStartPicker(false);
    setShowEndPicker(false);
    setModalVisible(true);
  };

  // Abrir modal para EDITAR
  const openEditModal = (block: ScheduleBlock) => {
    setEditingBlock(block);
    setFormError(null);
    setFormTitle(block.title);
    setFormStartHour(block.startHour);
    setFormEndHour(block.startHour + block.duration);
    setFormType(block.type);
    setFormColor(block.color);
    setFormRepeatsWeekly(block.repeatsWeekly);
    setShowStartPicker(false);
    setShowEndPicker(false);
    setModalVisible(true);
  };

  const handleSave = () => {
    if (!formTitle.trim()) {
      setFormError({ field: 'title', message: 'Escribe un nombre para el bloque.' });
      return;
    }
    if (formEndHour <= formStartHour) {
      setFormError({ field: 'time', message: 'La hora de fin debe ser posterior a la de inicio.' });
      return;
    }
    const duration = formEndHour - formStartHour;

    if (editingBlock) {
      // EDITAR
      updateBlock(editingBlock.id, {
        title: formTitle.trim(),
        startHour: formStartHour,
        duration,
        type: formType,
        color: formColor,
      });
      // Al dejar de repetirse queda solo en el día que se está viendo
      setRepeatsWeekly(editingBlock.id, formRepeatsWeekly, selectedDateKey);
    } else {
      // AGREGAR
      addBlock({
        date: selectedDateKey,
        repeatsWeekly: formRepeatsWeekly,
        startHour: formStartHour,
        duration,
        title: formTitle.trim(),
        color: formColor,
        type: formType,
      });
    }
    setModalVisible(false);
    setEditingBlock(null);
  };

  const handleRemoveBlock = (block: ScheduleBlock) => {
    Alert.alert(
      'Eliminar bloque',
      `¿Eliminar "${block.title}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => removeBlock(block.id) },
      ]
    );
  };

  const formatHour = formatHourDecimal;

  // ── Acciones sobre elementos de la agenda ──
  const handleToggleItem = (item: DayItem) => {
    switch (item.kind) {
      case 'block':
        toggleCompleted(item.id, selectedDateKey);
        break;
      case 'study':
        setStudyBlockCompleted(item.id, !item.done);
        break;
      case 'step':
        toggleStep(item.id);
        break;
      case 'routine':
        if (isToday) toggleTask(item.id);
        break;
      default:
        break;
    }
  };

  const handleFocusItem = (item: DayItem) => startFocus(focusTargetFromItem(item, selectedDateKey));

  const handleOpenItem = (item: DayItem) => {
    switch (item.kind) {
      case 'block': {
        const block = blocks.find((b) => b.id === item.id);
        if (block) openEditModal(block);
        break;
      }
      case 'class':
      case 'study':
        navigation.navigate('UniversitySchedule');
        break;
      case 'step':
        setStepSheet({ visible: true, stepId: item.id });
        break;
      case 'routine':
        navigation.navigate('MetasTab', { segment: 'rutinas' });
        break;
    }
  };

  // Hora propuesta en los formularios: la próxima media hora si es hoy (05:00–23:30), o las 09:00
  const timeHint = isToday ? minToHHmm(Math.min(23.5 * 60, Math.max(5 * 60, Math.ceil((nowMin + 1) / 30) * 30))) : '09:00';

  const nowItem = now.mode === 'calm' ? null : now.item;
  const editingStep = stepSheet.stepId ? steps.find((st) => st.id === stepSheet.stepId) ?? null : null;
  const hasUniversity = subjects.length > 0;

  const formatCurrentTime = () => {
    return `${currentTime.getHours().toString().padStart(2, '0')}:${currentTime.getMinutes().toString().padStart(2, '0')}`;
  };

  // Posición de la línea de tiempo actual
  const showNowLine = isToday && nowMin >= timeline.range.startMin && nowMin <= timeline.range.endMin;

  // Filtrar opciones de fin según inicio
  const endTimeOptions = TIME_OPTIONS.filter((t) => t.value > formStartHour);

  return (
    <View style={styles.container}>
      <TodayHeader
        dateLabel={dateLabel}
        progressLabel={progressLabel}
        onFocus={isToday && nowItem ? () => handleFocusItem(nowItem) : undefined}
        focusLabel={nowItem ? `${ACTIONS.focus} en ${nowItem.title}` : undefined}
        onProfile={() => navigation.navigate('YoTab')}
      />
      <WeekStrip
        days={weekDays}
        selectedKey={selectedDateKey}
        onSelect={(key) => setSelectedDay(weekDays.findIndex((d) => d.key === key))}
      />

      <View style={{ flex: 1 }} {...panResponder.panHandlers}>
        <ScrollView
          ref={scrollRef}
          style={styles.timeline}
          contentContainerStyle={styles.dayContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Aviso de exámenes (≤ 14 días) */}
          {studentMode && daysUntilExam > 0 && daysUntilExam <= 14 && (
            <Pressable
              onPress={() => navigation.navigate('UniversitySchedule')}
              accessibilityRole="button"
              accessibilityLabel={`Exámenes en ${daysUntilExam} día${daysUntilExam > 1 ? 's' : ''}. Abrir Universidad`}
              style={[styles.examRow, { borderColor: daysUntilExam <= 7 ? colors.danger.DEFAULT : colors.warning.DEFAULT }]}
            >
              <Ionicons name={UI_ICONS.alert} size={20} color={daysUntilExam <= 7 ? colors.danger.text : colors.warning.text} />
              <Text style={[styles.examRowText, { color: daysUntilExam <= 7 ? colors.danger.text : colors.warning.text }]} numberOfLines={2}>
                {daysUntilExam <= 7 ? 'Exámenes esta semana' : 'Exámenes próximos'} · en {daysUntilExam} día{daysUntilExam > 1 ? 's' : ''}
              </Text>
              <Ionicons name={UI_ICONS.next} size={18} color={colors.text.tertiary} />
            </Pressable>
          )}

          {/* Sesión de enfoque que quedó abierta */}
          <OpenSessionBanner />

          {/* Ahora mismo (solo hoy) */}
          {isToday && (
            <NowCard pick={now} onFocus={handleFocusItem} onDone={handleToggleItem} onOpen={handleOpenItem} />
          )}

          <SegmentedControl<ViewMode>
            options={[
              { value: 'lista', label: 'Lista' },
              { value: 'horas', label: 'Por horas' },
            ]}
            value={viewMode}
            onChange={setViewMode}
            accessibilityLabel="Cómo ver el día"
          />

          {viewMode === 'lista' ? (
            <DayList
              items={agenda}
              onToggle={handleToggleItem}
              onFocus={handleFocusItem}
              onOpen={handleOpenItem}
              onSetupUniversity={hasUniversity || !studentMode ? undefined : () => navigation.navigate('UniversitySchedule')}
              canFocus={isToday}
            />
          ) : (
          <View
            style={styles.timelineCanvas}
            onLayout={(e) => {
              timelineTopRef.current = e.nativeEvent.layout.y;
            }}
          >
          {/* Cuadrícula: una fila por hora. Tocar la mitad superior → :00, la inferior → :30 */}
          {timeline.hours.map((hour) => {
            const busy = timeline.busyHours.has(hour);
            const isNowHour = isToday && hour === Math.floor(nowMin / 60);
            return (
              <Pressable
                key={hour}
                onPress={(e) => {
                  const y = e?.nativeEvent?.locationY;
                  openAddModal(hour + (typeof y === 'number' && y >= HOUR_HEIGHT / 2 ? 0.5 : 0));
                }}
                style={[styles.blockFree, isNowHour && styles.blockFreeNow]}
                accessibilityRole="button"
                accessibilityLabel={`Agregar bloque a las ${formatHour(hour)}`}
              >
                <Text style={[styles.freeHourLabel, isNowHour && styles.freeHourLabelNow]}>
                  {formatHour(hour)}
                </Text>
                <View style={styles.freeLine} />
                {!busy && <Text style={styles.freeText}>+ Agregar</Text>}
              </Pressable>
            );
          })}

          {/* Elementos posicionados por minuto; los solapados se reparten en columnas */}
          <View pointerEvents="box-none" style={[styles.timelineItemsLayer, { height: rangeHeight(timeline.range) }]}>
            {timeline.placed.map((p) => {
              const it = p.item;
              const narrow = p.columns > 1;
              const veryNarrow = p.columns >= 3;
              const slot = {
                position: 'absolute' as const,
                top: p.top + 1,
                height: Math.max(p.height - 2, 28),
                left: `${(p.column / p.columns) * 100}%` as `${number}%`,
                width: `${100 / p.columns}%` as `${number}%`,
                paddingRight: p.column < p.columns - 1 ? 4 : 0,
              };
              const compact = slot.height < 58;
              const titleLines = narrow && !compact ? 2 : 1;

              if (it.kind === 'block') {
                const block = it.block;
                const done = isBlockDoneOn(block, selectedDateKey);
                const range = `${formatHour(block.startHour)} → ${formatHour(block.startHour + block.duration)}`;
                const isPast = isToday && it.endMin <= nowMin;
                const notes = block.notes ?? [];
                const doneNotes = notes.filter((n) => n.done).length;
                return (
                  <TouchableOpacity
                    key={it.key}
                    style={slot}
                    onPress={() => openEditModal(block)}
                    onLongPress={() => handleRemoveBlock(block)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={`${block.title}, ${range}${done ? ', cumplido' : ''}. Toca para editar, mantén para eliminar`}
                  >
                    <View
                      style={[
                        styles.blockOccupied,
                        {
                          flex: 1,
                          paddingVertical: compact ? 4 : 8,
                          paddingHorizontal: narrow ? 8 : 12,
                          // Oscuro: superficie oscura + acento del color; claro: pastel con texto oscuro
                          backgroundColor: done ? colors.success.soft : isDark ? colors.bg.surface2 : block.color,
                          borderLeftColor: isDark || done ? block.color : 'rgba(15,23,42,0.18)',
                        },
                      ]}
                    >
                      <View style={styles.blockRow}>
                        {!narrow && (
                          <Text style={styles.blockIcon}>
                            {block.type === 'class' ? '📚' : block.type === 'work' ? '💼' : '📌'}
                          </Text>
                        )}
                        <View style={{ flex: 1, marginLeft: narrow ? 0 : 6 }}>
                          <Text
                            style={[styles.blockTitle, (compact || narrow) && styles.blockTitleCompact, done && styles.blockTitleCompleted]}
                            numberOfLines={titleLines}
                          >
                            {compact ? `${formatHour(block.startHour)} · ${block.title}` : block.title}
                          </Text>
                          {!compact && (
                            <Text style={styles.blockTimeRange} numberOfLines={1}>
                              {range}
                            </Text>
                          )}
                        </View>
                        {!veryNarrow && (
                        <TouchableOpacity
                          onPress={() => setNotesBlock(block)}
                          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                          style={styles.noteIconBtn}
                          accessibilityRole="button"
                          accessibilityLabel={`Notas de ${block.title}${notes.length ? `: ${doneNotes} de ${notes.length} hechas` : ''}`}
                        >
                          <Text style={styles.noteIconText}>📌{notes.length > 0 ? ` ${doneNotes}/${notes.length}` : ''}</Text>
                        </TouchableOpacity>
                        )}
                        <TouchableOpacity
                          onPress={() => toggleCompleted(block.id, selectedDateKey)}
                          style={styles.checkButton}
                          hitSlop={{ top: 10, bottom: 10, left: 6, right: 10 }}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: done }}
                          accessibilityLabel={`Marcar ${block.title} como cumplido`}
                        >
                          <Text style={styles.checkIcon}>{done ? '✅' : '⬜'}</Text>
                        </TouchableOpacity>
                      </View>

                      {slot.height >= 120 && !narrow && notes.length > 0 && (
                        <View style={styles.notesPreview}>
                          <View style={{ flex: 1 }}>
                            {notes.slice(0, 2).map((n) => (
                              <View key={n.id} style={styles.notePreviewRow}>
                                <Text style={styles.notePreviewText}>{n.done ? '☑' : '☐'}</Text>
                                <Text style={[styles.notePreviewText, n.done && styles.notePreviewDone]} numberOfLines={1}>
                                  {n.text}
                                </Text>
                              </View>
                            ))}
                            {notes.length > 2 && <Text style={styles.notePreviewMore}>+{notes.length - 2} más</Text>}
                          </View>
                        </View>
                      )}

                      {slot.height >= 88 && (done || isPast) && (
                        <View style={styles.blockFooter}>
                          {done ? (
                            <Text style={styles.completedBadge}>✔ Cumplido</Text>
                          ) : (
                            <Text style={styles.missedBadge}>⚠ Sin completar</Text>
                          )}
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              }

              if (it.kind === 'clase') {
                const clase = it.clase;
                const accent = clase.color.replace(/80$/, '');
                const isPast = isToday && it.endMin <= nowMin;
                const isEstudio = clase.type === 'estudio' || clase.type === 'repaso';
                const icon = clase.type === 'clase' ? '🎓' : clase.type === 'repaso' ? '🔄' : '📖';
                const label = clase.type === 'clase' ? 'Clase' : clase.type === 'repaso' ? 'Repaso' : 'Estudio';
                return (
                  <TouchableOpacity
                    key={it.key}
                    style={slot}
                    onPress={() => navigation.navigate('UniversitySchedule')}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={`${label}: ${clase.title}, ${clase.startTime} a ${clase.endTime}. Abrir horario`}
                  >
                    <View style={[styles.claseUniversidadBlock, { flex: 1, opacity: isPast ? 0.6 : clase.isCompleted ? 0.5 : 1 }]}>
                      <View
                        style={[
                          styles.claseTint,
                          {
                            backgroundColor: accent + (isEstudio ? '22' : '18'),
                            borderLeftColor: accent,
                            borderStyle: isEstudio ? 'dashed' : 'solid',
                            paddingVertical: compact ? 4 : 8,
                            paddingHorizontal: narrow ? 8 : 12,
                          },
                        ]}
                      >
                        <View style={styles.blockRow}>
                          {!narrow && <Text style={styles.blockIcon}>{icon}</Text>}
                          <View style={{ flex: 1, marginLeft: narrow ? 0 : 6 }}>
                            <Text style={[styles.claseTitle, (compact || narrow) && styles.blockTitleCompact]} numberOfLines={titleLines}>
                              {compact ? `${clase.startTime} · ${clase.title}` : clase.title}
                              {clase.isAISuggested ? ' ✨' : ''}
                              {clase.isCompleted ? ' ✓' : ''}
                            </Text>
                            {!compact && (
                              <Text style={styles.claseSubtitle} numberOfLines={1}>
                                {label} · {clase.code} · {clase.startTime} → {clase.endTime}
                              </Text>
                            )}
                          </View>
                        </View>
                        {slot.height >= 100 && !narrow && !isEstudio && clase.professor && (
                          <Text style={styles.claseProfessor} numberOfLines={1}>
                            👤 {clase.professor}
                          </Text>
                        )}
                        {slot.height >= 100 && !narrow && !isEstudio && clase.location && (
                          <Text style={styles.claseLocation} numberOfLines={1}>
                            📍 {clase.location}
                          </Text>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }

              if (it.kind === 'task') {
                const item = it.item;
                const cat = item.category ? CATEGORY_CONFIG[item.category] : null;
                const borderColor = cat ? cat.color : colors.brand.primary;
                const isDone = item.done;
                const subtitle = item.goalTitle ? `${CONCEPTS.meta.singular}: ${item.goalTitle}` : cat ? `${KIND_LABEL[item.kind]} · ${cat.label}` : KIND_LABEL[item.kind];
                const at = item.startMin !== null ? minToHHmm(item.startMin) : '';
                return (
                  <View key={it.key} style={slot}>
                    <View
                      style={[
                        styles.scheduledTaskCard,
                        { flex: 1, paddingVertical: compact ? 2 : 8, paddingHorizontal: narrow ? 8 : 12 },
                        { borderLeftColor: isDone ? colors.success.DEFAULT : borderColor },
                        isDone && { backgroundColor: colors.success.soft },
                      ]}
                    >
                      {!narrow && <Ionicons name={itemIcon(item)} size={16} color={colors.text.secondary} />}
                      <Pressable
                        style={{ flex: 1 }}
                        onPress={() => handleOpenItem(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`${item.title}, ${subtitle}, ${at}${isDone ? ', hecho' : ''}`}
                      >
                        <Text
                          style={[styles.scheduledTaskTitle, isDone && styles.scheduledTaskTitleDone]}
                          numberOfLines={titleLines}
                        >
                          {compact ? `${at} · ${item.title}` : item.title}
                        </Text>
                        {!compact && (
                          <Text style={styles.scheduledTaskSub} numberOfLines={1}>
                            {isDone ? 'Hecho' : `${subtitle} · ${at}`}
                          </Text>
                        )}
                      </Pressable>
                      {item.completable && (
                        <Pressable
                          onPress={() => handleToggleItem(item)}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          style={styles.checkButton}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: isDone }}
                          accessibilityLabel={`Marcar ${item.title} como hecho`}
                        >
                          <Ionicons
                            name={isDone ? UI_ICONS.doneCircle : UI_ICONS.pending}
                            size={22}
                            color={isDone ? colors.success.DEFAULT : colors.text.tertiary}
                          />
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              }

              // Sugerencia: preparar la clase en la hora libre anterior
              return (
                <TouchableOpacity
                  key={it.key}
                  style={slot}
                  onPress={() => openAddModal(it.startMin / 60)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={`Sugerencia: preparar ${it.title} a las ${formatHour(it.startMin / 60)}. Toca para agendarlo`}
                >
                  <View style={[styles.prepCard, { flex: 1, borderColor: it.color }]}>
                    <Text style={styles.prepIcon}>📖</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.prepTitle} numberOfLines={1}>
                        Preparar {it.title}
                      </Text>
                      <Text style={styles.prepSubtitle} numberOfLines={1}>
                        Repaso rápido antes de clase
                      </Text>
                    </View>
                    <Text style={styles.prepAdd}>+</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Marcadores con la misma escala (px por minuto) */}
          {Number.isFinite(wakeMin) && (
            <View
              style={[styles.circadianLine, { top: minuteToY(wakeMin, timeline.range) - MARKER_HALF }]}
              pointerEvents="none"
            >
              <View style={styles.circadianPillBacking}>
              <View style={[styles.circadianPill, { backgroundColor: colors.warning.soft, borderColor: colors.warning.DEFAULT }]}>
                <Text style={{ fontSize: 12 }}>☀️</Text>
                <Text style={styles.circadianPillTextWake}>
                  Despertar {targetWakeTime.replace(/^0/, '')}
                  {todayLog?.wakeTime ? ` · ✅ ${todayLog.wakeTime.replace(/^0/, '')}` : ''}
                </Text>
              </View>
              </View>
              <View style={[styles.circadianBar, { backgroundColor: colors.warning.DEFAULT }]} />
            </View>
          )}

          {Number.isFinite(bedMin) && (
            <View
              style={[styles.circadianLine, { top: minuteToY(bedMin, timeline.range) - MARKER_HALF }]}
              pointerEvents="none"
            >
              <View style={styles.circadianPillBacking}>
              <View style={[styles.circadianPill, { backgroundColor: colors.brand.primarySoft, borderColor: colors.brand.primary }]}>
                <Text style={{ fontSize: 12 }}>🌙</Text>
                <Text style={styles.circadianPillTextBed}>
                  Dormir {targetBedTime.replace(/^0/, '')}
                  {todayLog?.bedTime ? ` · ✅ ${todayLog.bedTime.replace(/^0/, '')}` : ''}
                </Text>
              </View>
              </View>
              <View style={[styles.circadianBar, { backgroundColor: colors.brand.primary }]} />
            </View>
          )}

          {/* Línea roja del ahora */}
          {showNowLine && (
            <View
              style={[styles.nowLine, { top: minuteToY(nowMin, timeline.range) - MARKER_HALF }]}
              pointerEvents="none"
            >
              <View style={styles.nowDot} />
              <View style={styles.nowLineBar} />
              <Text style={styles.nowTimeLabel}>{formatCurrentTime()}</Text>
            </View>
          )}
        </View>
          )}
        </ScrollView>
      </View>

      {/* Botón único: agregar a este día */}
      <Pressable
        onPress={() => setAddSheetVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={`Agregar a ${isToday ? 'hoy' : dateLabel}`}
        style={({ pressed }) => [styles.fab, { opacity: pressed ? 0.9 : 1 }]}
      >
        <Ionicons name={UI_ICONS.add} size={24} color={colors.on.brand} />
        <Text style={styles.fabText}>{isToday ? 'Agregar a hoy' : 'Agregar'}</Text>
      </Pressable>

      <AddSheet
        visible={addSheetVisible}
        dateKey={selectedDateKey}
        dateLabel={isToday ? 'hoy' : dateLabel}
        timeHint={timeHint}
        onClose={() => setAddSheetVisible(false)}
        onCustomRoutine={() => {
          setAddSheetVisible(false);
          navigation.navigate('MetasTab', { segment: 'rutinas', create: true });
        }}
      />
      <StepSheet
        visible={stepSheet.visible}
        onClose={() => setStepSheet({ visible: false, stepId: null })}
        dateKey={selectedDateKey}
        dateLabel={isToday ? 'hoy' : dateLabel}
        step={editingStep}
        timeHint={timeHint}
      />

      {/* Modal para agregar/editar bloque */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => { setModalVisible(false); setEditingBlock(null); }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {editingBlock ? '✏️ Editar bloque' : '📝 Nuevo bloque'}
            </Text>
            <Text style={styles.modalSubtitle}>
              {FULL_DAYS[selectedDay]}
            </Text>

            <TextInput
              style={[styles.modalInput, formError?.field === 'title' && { borderColor: colors.danger.DEFAULT }]}
              placeholder="Nombre (ej: Física Cuántica)"
              placeholderTextColor={colors.text.tertiary}
              value={formTitle}
              onChangeText={(t) => {
                setFormTitle(t);
                if (formError?.field === 'title') setFormError(null);
              }}
              accessibilityLabel="Nombre del bloque"
              autoFocus
            />
            {formError?.field === 'title' && (
              <Text style={styles.formErrorText} accessibilityLiveRegion="polite">{formError.message}</Text>
            )}

            {/* Tipo */}
            <Text style={styles.modalLabel}>Tipo</Text>
            <View style={styles.typeRow}>
              {BLOCK_TYPES.map((t) => (
                <TouchableOpacity
                  key={t.value}
                  onPress={() => setFormType(t.value)}
                  style={[
                    styles.typeButton,
                    formType === t.value && styles.typeButtonActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.typeText,
                      formType === t.value && styles.typeTextActive,
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Color */}
            <Text style={styles.modalLabel}>Color</Text>
            <View style={styles.colorRow}>
              {SCHEDULE_COLORS.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setFormColor(c)}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c },
                    formColor === c && styles.colorDotActive,
                  ]}
                >
                  {formColor === c && <Text style={styles.colorCheck}>✓</Text>}
                </TouchableOpacity>
              ))}
            </View>

            {/* Repetición semanal */}
            <View style={styles.repeatRow}>
              <Text style={[styles.modalLabel, styles.repeatLabel]} nativeID="repeatWeeklyLabel">
                {ACTIONS.repeatsWeekly}
              </Text>
              <Switch
                value={formRepeatsWeekly}
                onValueChange={setFormRepeatsWeekly}
                accessibilityLabel={ACTIONS.repeatsWeekly}
                accessibilityLabelledBy="repeatWeeklyLabel"
                trackColor={{ false: colors.text.tertiary, true: colors.brand.primary }}
                thumbColor={colors.white}
              />
            </View>

            {/* Hora inicio */}
            <Text style={styles.modalLabel}>Hora de inicio</Text>
            <TouchableOpacity
              style={styles.timePickerButton}
              onPress={() => { Keyboard.dismiss(); setShowStartPicker(!showStartPicker); setShowEndPicker(false); }}
            >
              <Text style={styles.timePickerValue}>{formatHour(formStartHour)}</Text>
              <Text style={styles.timePickerArrow}>▼</Text>
            </TouchableOpacity>
            {showStartPicker && (
              <ScrollView style={styles.timePickerList} nestedScrollEnabled>
                {START_TIME_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={`start-${opt.value}`}
                    style={[
                      styles.timePickerItem,
                      formStartHour === opt.value && styles.timePickerItemActive,
                    ]}
                    onPress={() => {
                      setFormStartHour(opt.value);
                      if (formEndHour <= opt.value) setFormEndHour(opt.value + 1);
                      setShowStartPicker(false);
                    }}
                  >
                    <Text style={[
                      styles.timePickerItemText,
                      formStartHour === opt.value && styles.timePickerItemTextActive,
                    ]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Hora fin */}
            <Text style={[styles.modalLabel, { marginTop: 12 }]}>Hora de fin</Text>
            <TouchableOpacity
              style={styles.timePickerButton}
              onPress={() => { Keyboard.dismiss(); setShowEndPicker(!showEndPicker); setShowStartPicker(false); }}
            >
              <Text style={styles.timePickerValue}>{formatHour(formEndHour)}</Text>
              <Text style={styles.timePickerArrow}>▼</Text>
            </TouchableOpacity>
            {showEndPicker && (
              <ScrollView style={styles.timePickerList} nestedScrollEnabled>
                {endTimeOptions.map((opt) => (
                  <TouchableOpacity
                    key={`end-${opt.value}`}
                    style={[
                      styles.timePickerItem,
                      formEndHour === opt.value && styles.timePickerItemActive,
                    ]}
                    onPress={() => {
                      setFormEndHour(opt.value);
                      setShowEndPicker(false);
                    }}
                  >
                    <Text style={[
                      styles.timePickerItemText,
                      formEndHour === opt.value && styles.timePickerItemTextActive,
                    ]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Duración calculada */}
            <Text style={styles.durationPreview}>
              Duración: {formEndHour - formStartHour > 0 ? `${formEndHour - formStartHour}h` : '—'}
            </Text>

            {formError?.field === 'time' && formEndHour <= formStartHour && (
              <Text style={styles.formErrorText} accessibilityLiveRegion="polite">{formError.message}</Text>
            )}

            {/* Botones */}
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => { setModalVisible(false); setEditingBlock(null); }}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              {editingBlock && (
                <TouchableOpacity
                  onPress={() => {
                    handleRemoveBlock(editingBlock);
                    setModalVisible(false);
                    setEditingBlock(null);
                  }}
                  style={styles.deleteButton}
                >
                  <Text style={styles.deleteText}>🗑</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={handleSave}
                style={styles.saveButton}
                accessibilityRole="button"
              >
                <Text style={styles.saveText}>
                  {editingBlock ? 'Actualizar' : 'Guardar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ========= Modal de Notas / Post-its ========= */}
      <Modal
        visible={!!notesBlock}
        animationType="slide"
        transparent
        onRequestClose={() => { setNotesBlock(null); setNoteInput(''); }}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => { setNotesBlock(null); setNoteInput(''); }}
          style={styles.notesModalOverlay}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}} style={styles.notesModalSheet}>
            <View style={styles.notesModalHandle} />

            {notesBlock && (
              <>
                {/* Header */}
                <View style={styles.notesModalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.notesModalTitle}>📌 Notas · {notesBlock.title}</Text>
                    <Text style={styles.notesModalSub}>
                      {formatHour(notesBlock.startHour)} → {formatHour(notesBlock.startHour + notesBlock.duration)} · {FULL_DAYS[notesBlock.dayIndex]}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => { setNotesBlock(null); setNoteInput(''); }}>
                    <Text style={{ fontSize: 22, color: colors.text.tertiary }}>✕</Text>
                  </TouchableOpacity>
                </View>

                {/* Notes list */}
                <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
                  {(!notesBlock.notes || notesBlock.notes.length === 0) && (
                    <Text style={styles.noteEmptyText}>
                      Sin notas aún.{'\n'}Agrega recordatorios, materiales o tareas.
                    </Text>
                  )}
                  {(notesBlock.notes || []).map((note) => (
                    <View key={note.id} style={[styles.noteItem, note.done && styles.noteItemDone]}>
                      <TouchableOpacity onPress={() => {
                        toggleNote(notesBlock.id, note.id);
                        // Refresh the notesBlock reference
                        const updated = useScheduleStore.getState().blocks.find(b => b.id === notesBlock.id);
                        if (updated) setNotesBlock({ ...updated });
                      }}>
                        <Text style={styles.noteCheckbox}>{note.done ? '✅' : '⬜'}</Text>
                      </TouchableOpacity>
                      <Text style={[styles.noteText, note.done && styles.noteTextDone]}>{note.text}</Text>
                      <TouchableOpacity
                        onPress={() => {
                          removeNote(notesBlock.id, note.id);
                          const updated = useScheduleStore.getState().blocks.find(b => b.id === notesBlock.id);
                          if (updated) setNotesBlock({ ...updated });
                        }}
                        style={styles.noteDeleteBtn}
                      >
                        <Text style={styles.noteDeleteText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>

                {/* Add note input */}
                <View style={styles.noteInputRow}>
                  <TextInput
                    style={styles.noteInputField}
                    placeholder="Ej: Llevar calculadora..."
                    placeholderTextColor={colors.text.tertiary}
                    value={noteInput}
                    onChangeText={setNoteInput}
                    onSubmitEditing={() => {
                      if (!noteInput.trim()) return;
                      addNote(notesBlock.id, noteInput.trim());
                      setNoteInput('');
                      const updated = useScheduleStore.getState().blocks.find(b => b.id === notesBlock.id);
                      if (updated) setNotesBlock({ ...updated });
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => {
                      if (!noteInput.trim()) return;
                      addNote(notesBlock.id, noteInput.trim());
                      setNoteInput('');
                      const updated = useScheduleStore.getState().blocks.find(b => b.id === notesBlock.id);
                      if (updated) setNotesBlock({ ...updated });
                    }}
                    style={[styles.noteAddBtn, { opacity: noteInput.trim() ? 1 : 0.4 }]}
                  >
                    <Text style={styles.noteAddBtnText}>+</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.base,
  },
  timeline: {
    flex: 1,
  },
  dayContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 112,
    gap: 16,
  },
  examRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: colors.bg.surface1,
  },
  examRowText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    minHeight: 56,
    paddingHorizontal: 20,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.brand.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  fabText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.on.brand,
  },
  // Línea roja del ahora
  nowLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: MARKER_HALF * 2,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },

  // Circadian markers (wake/bed)
  circadianLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: MARKER_HALF * 2,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 8,
  },
  // Fondo opaco para que la etiqueta de la hora no se transparente bajo la píldora
  circadianPillBacking: {
    backgroundColor: colors.bg.base,
    borderRadius: 12,
    marginLeft: 2,
  },
  circadianPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  circadianPillTextWake: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.warning.text,
  },
  circadianPillTextBed: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand.primary,
  },
  circadianBar: {
    flex: 1,
    height: 1.5,
    marginLeft: 4,
    opacity: 0.5,
  },
  nowDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.danger.DEFAULT,
  },
  nowLineBar: {
    flex: 1,
    height: 2,
    backgroundColor: colors.danger.DEFAULT,
  },
  nowTimeLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger.text,
    marginLeft: 4,
    backgroundColor: colors.danger.soft,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: 'hidden',
  },
  // Block ocupado
  blockOccupied: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'flex-start',
    borderLeftWidth: 4,
    overflow: 'hidden',
  },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  blockIcon: {
    fontSize: 16,
  },
  blockTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text.primary,
  },
  blockTitleCompact: {
    fontSize: 13,
  },
  blockTitleCompleted: {
    textDecorationLine: 'line-through',
    color: colors.success.text,
  },
  blockTimeRange: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 1,
  },
  blockFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  completedBadge: {
    fontSize: 12,
    color: colors.success.text,
    fontWeight: '700',
    backgroundColor: colors.success.soft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  missedBadge: {
    fontSize: 12,
    color: colors.danger.text,
    fontWeight: '700',
    backgroundColor: colors.danger.soft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  checkButton: {
    marginLeft: 4,
    padding: 2,
  },
  noteIconBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  noteIconText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text.secondary,
  },
  checkIcon: {
    fontSize: 20,
  },
  // Lienzo de la línea de tiempo: las filas marcan la hora en su borde superior
  timelineCanvas: {
    position: 'relative',
  },
  timelineItemsLayer: {
    position: 'absolute',
    top: 0,
    left: TIME_GUTTER,
    right: 4,
  },
  // Fila de hora (libre si no hay elementos encima)
  blockFree: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    height: HOUR_HEIGHT,
    paddingRight: 4,
  },
  blockFreeNow: {
    backgroundColor: colors.warning.soft,
    borderRadius: 8,
  },
  freeHourLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.text.tertiary,
    width: TIME_GUTTER,
    marginTop: -8, // centrada sobre la línea de la hora
  },
  freeHourLabelNow: {
    color: colors.warning.text,
    fontWeight: '700',
  },
  freeLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.bg.surface3,
    marginRight: 8,
  },
  freeText: {
    fontSize: 12,
    color: colors.text.secondary,
    fontWeight: '500',
    alignSelf: 'center',
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.bg.surface1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    maxHeight: '85%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text.primary,
  },
  modalSubtitle: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 16,
    textTransform: 'capitalize',
  },
  modalInput: {
    backgroundColor: colors.bg.surface2,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.text.primary,
    marginBottom: 16,
  },
  repeatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    marginTop: 8,
  },
  repeatLabel: {
    flex: 1,
    marginTop: 0,
    marginBottom: 0,
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: 8,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.bg.surface2,
    alignItems: 'center',
  },
  typeButtonActive: {
    backgroundColor: colors.brand.primarySoft,
    borderWidth: 2,
    borderColor: colors.brand.primary,
  },
  typeText: {
    fontSize: 13,
    color: colors.text.secondary,
    fontWeight: '500',
  },
  typeTextActive: {
    color: colors.brand.primary,
    fontWeight: '700',
  },
  // Time picker
  timePickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.bg.surface2,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  timePickerValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.brand.primary,
  },
  timePickerArrow: {
    fontSize: 12,
    color: colors.text.tertiary,
  },
  timePickerList: {
    maxHeight: 150,
    backgroundColor: colors.bg.surface2,
    borderRadius: 12,
    marginTop: 4,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  timePickerItem: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  timePickerItemActive: {
    backgroundColor: colors.brand.primarySoft,
  },
  timePickerItemText: {
    fontSize: 15,
    color: colors.text.primary,
  },
  timePickerItemTextActive: {
    color: colors.brand.primary,
    fontWeight: '700',
  },
  colorRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  colorDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorDotActive: {
    borderColor: colors.border.strong,
    transform: [{ scale: 1.15 }],
  },
  colorCheck: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.text.primary,
  },
  prepCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brand.primarySoft,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  prepIcon: {
    fontSize: 18,
  },
  prepTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.brand.primary,
  },
  prepSubtitle: {
    fontSize: 12,
    color: colors.brand.primary,
    marginTop: 1,
  },
  prepAdd: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.brand.primary,
  },
  durationPreview: {
    fontSize: 13,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
    fontWeight: '500',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.bg.surface2,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  deleteButton: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: colors.danger.soft,
    alignItems: 'center',
  },
  deleteText: {
    fontSize: 18,
  },
  formErrorText: {
    color: colors.danger.text,
    fontSize: 13,
    marginTop: 6,
  },
  saveButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
  },
  saveText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.on.brand,
  },
  scheduledTaskCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.surface1,
    borderRadius: 12,
    borderLeftWidth: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    elevation: 2,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    overflow: 'hidden',
  },
  scheduledTaskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  scheduledTaskTitleDone: {
    textDecorationLine: 'line-through',
    color: colors.text.secondary,
  },
  scheduledTaskSub: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },

  // --- Notes / Post-its ---
  notesPreview: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.bg.surface1,
    borderRadius: 8,
    padding: 6,
    marginTop: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  notePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 1,
  },
  notePreviewText: {
    fontSize: 12,
    color: colors.text.primary,
    flex: 1,
  },
  notePreviewDone: {
    textDecorationLine: 'line-through',
    color: colors.text.tertiary,
  },
  notePreviewMore: {
    fontSize: 12,
    color: colors.text.secondary,
    fontStyle: 'italic',
    marginTop: 2,
  },

  // Notes modal
  notesModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  notesModalSheet: {
    backgroundColor: colors.bg.surface1,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    maxHeight: '70%',
  },
  notesModalHandle: {
    width: 36,
    height: 4,
    backgroundColor: colors.bg.surface3,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  notesModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  notesModalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text.primary,
  },
  notesModalSub: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  noteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.surface2,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  noteItemDone: {
    backgroundColor: colors.success.soft,
    borderColor: colors.success.DEFAULT,
  },
  noteCheckbox: {
    fontSize: 18,
  },
  noteText: {
    flex: 1,
    fontSize: 14,
    color: colors.text.primary,
  },
  noteTextDone: {
    textDecorationLine: 'line-through',
    color: colors.text.tertiary,
  },
  noteDeleteBtn: {
    padding: 4,
  },
  noteDeleteText: {
    fontSize: 14,
    color: colors.danger.text,
  },
  noteInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  noteInputField: {
    flex: 1,
    backgroundColor: colors.bg.surface2,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text.primary,
  },
  noteAddBtn: {
    backgroundColor: colors.brand.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  noteAddBtnText: {
    color: colors.on.brand,
    fontWeight: '700',
    fontSize: 14,
  },
  noteEmptyText: {
    textAlign: 'center',
    color: colors.text.tertiary,
    fontSize: 13,
    paddingVertical: 20,
  },

  // ═══════════════════════════════════════════════════════════════
  // CAMBIO 1: Estilos para CLASE DE UNIVERSIDAD en timeline
  // ═══════════════════════════════════════════════════════════════
  // Clase: base opaca + tinte del color de la materia (texto siempre legible)
  claseUniversidadBlock: {
    borderRadius: 10,
    backgroundColor: colors.bg.surface1,
    overflow: 'hidden',
  },
  claseTint: {
    flex: 1,
    borderLeftWidth: 4,
    borderRadius: 10,
  },
  claseTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text.primary,
  },
  claseSubtitle: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 1,
  },
  claseProfessor: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 4,
    paddingLeft: 26,
  },
  claseLocation: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
    paddingLeft: 26,
  },

  // ═══════════════════════════════════════════════════════════════
  // Estilos para funcionalidades de Universidad integradas
  // ═══════════════════════════════════════════════════════════════
  



});
