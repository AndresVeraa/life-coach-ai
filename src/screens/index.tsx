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
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useScheduleStore, SCHEDULE_COLORS } from '../store/schedule.store';
import type { ScheduleBlock, BlockNote } from '../store/schedule.store';
import { useTasksStore, getPriorityConfig, getCategoryConfig, timeToDecimal } from '@/features/tasks/tasks.store';
import { useHealthStore } from '../features/health/health.store';
import { useClasesParaTimeline, ClaseTimeline, useUniversityStats, useProximaClase, ClaseHoy } from '../features/agenda/hooks/useClasesHoy';
import { useUniversityStore, useDaysUntilNextEvaluation } from '../features/agenda/university.store';
import { useTheme } from '@/theme/ThemeContext';
import type { ColorPalette } from '@/theme/tokens';

type NavigationProp = NativeStackNavigationProp<any>;

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const FULL_DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const HOURS_START = 5;
const HOURS_END = 23;
const HOUR_HEIGHT = 64;

const BLOCK_TYPES: { label: string; value: ScheduleBlock['type'] }[] = [
  { label: '📚 Clase', value: 'class' },
  { label: '💼 Trabajo', value: 'work' },
  { label: '📌 Otro', value: 'other' },
];

// Generar opciones de hora cada 30 min para el picker
const TIME_OPTIONS: { label: string; value: number }[] = [];
for (let h = HOURS_START; h <= HOURS_END; h++) {
  TIME_OPTIONS.push({ label: `${h.toString().padStart(2, '0')}:00`, value: h });
  if (h < HOURS_END) {
    TIME_OPTIONS.push({ label: `${h.toString().padStart(2, '0')}:30`, value: h + 0.5 });
  }
}

// Responsive helper
const rs = (base: number, w: number) => {
  const scale = Math.min(1, Math.max(0.85, w / 400));
  return Math.round(base * scale);
};

export default function Home() {
  const { colors, isDark } = useTheme();
  const CATEGORY_CONFIG = useMemo(() => getCategoryConfig(isDark), [isDark]);
  const TASK_PRIORITY = useMemo(() => getPriorityConfig(isDark), [isDark]);
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const isSmallScreen = W < 360;
  
  const now = useRef(new Date());
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(now.current.getDay());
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

  const { blocks, addBlock, updateBlock, removeBlock, toggleCompleted, addNote, toggleNote, removeNote } = useScheduleStore();

  // --- Notes modal state ---
  const [notesBlock, setNotesBlock] = useState<ScheduleBlock | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const { tasks: allTasks, toggleTask, checkDailyReset } = useTasksStore();
  const { targetWakeTime, targetBedTime, getTodayLog } = useHealthStore();
  const scrollRef = useRef<ScrollView>(null);

  // Navegación
  const navigation = useNavigation<NavigationProp>();
  
  // Universidad - Clases y estadísticas
  const clasesDelDia = useClasesParaTimeline(selectedDay);
  const subjects = useUniversityStore(state => state.subjects);
  const isUniversityInitialized = useUniversityStore(state => state.isInitialized);
  const initializeAcademicCalendar2026 = useUniversityStore(state => state.initializeAcademicCalendar2026);
  // Separar clases de bloques de estudio
  const clasesClases = clasesDelDia.filter(c => c.type === 'clase');
  const bloquesEstudio = clasesDelDia.filter(c => c.type === 'estudio' || c.type === 'repaso');
  const totalClasesHoy = clasesClases.length;
  const totalEstudioHoy = bloquesEstudio.length;
  const universityStats = useUniversityStats();
  const proximaClase = useProximaClase();
  const daysUntilExam = useDaysUntilNextEvaluation();

  // Inicializar calendario académico si es necesario
  useEffect(() => {
    if (!isUniversityInitialized) {
      initializeAcademicCalendar2026();
    }
  }, [isUniversityInitialized, initializeAcademicCalendar2026]);

  // Circadian data for timeline markers
  const wakeHour = useMemo(() => timeToDecimal(targetWakeTime), [targetWakeTime]);
  const bedHour = useMemo(() => timeToDecimal(targetBedTime), [targetBedTime]);
  const todayLog = getTodayLog();

  // Resetear hábitos diarios al cambiar de día
  useEffect(() => {
    checkDailyReset();
  }, []);

  // Actualizar reloj cada minuto
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
      checkDailyReset();
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  // Auto-scroll al momento actual
  useEffect(() => {
    if (selectedDay === now.current.getDay()) {
      const currentHour = now.current.getHours();
      const offset = Math.max(0, (currentHour - HOURS_START - 1) * HOUR_HEIGHT);
      setTimeout(() => scrollRef.current?.scrollTo({ y: offset, animated: true }), 400);
    }
  }, [selectedDay]);

  const dayBlocks = useMemo(() => {
    return blocks
      .filter((b) => b.dayIndex === selectedDay)
      .sort((a, b) => a.startHour - b.startHour);
  }, [blocks, selectedDay]);

  // Scheduled tasks + habits with reminderTime for selected day
  const scheduledTasksForDay = useMemo(() => {
    const items: (typeof allTasks[number] & { hour: number; isHabit?: boolean })[] = [];

    allTasks.forEach((t) => {
      // Tasks with scheduledTimestamp (one-off calendar placement)
      if (t.scheduledTimestamp) {
        const d = new Date(t.scheduledTimestamp);
        if (d.getDay() === selectedDay) {
          items.push({ ...t, hour: d.getHours() + d.getMinutes() / 60 });
        }
        return;
      }

      // Habits with reminderTime that are active on selectedDay
      if (t.reminderTime) {
        let showOnDay = false;
        if (t.frequency === 'daily') showOnDay = true;
        else if (t.frequency === 'custom' && t.repeatDays) {
          showOnDay = t.repeatDays.includes(selectedDay);
        } else if (t.frequency === 'once') {
          showOnDay = new Date(t.createdAt).getDay() === selectedDay;
        }
        if (showOnDay) {
          items.push({ ...t, hour: timeToDecimal(t.reminderTime), isHabit: true });
        }
      }
    });

    return items.sort((a, b) => a.hour - b.hour);
  }, [allTasks, selectedDay]);

  const hours = useMemo(() => {
    const arr: number[] = [];
    const endH = Math.max(HOURS_END, Math.floor(bedHour));
    for (let h = HOURS_START; h <= endH; h++) arr.push(h);
    return arr;
  }, [bedHour]);

  const getGreeting = () => {
    const h = currentTime.getHours();
    if (h < 12) return '🌅 Buenos días';
    if (h < 18) return '☀️ Buenas tardes';
    return '🌙 Buenas noches';
  };

  const currentHourDecimal = currentTime.getHours() + currentTime.getMinutes() / 60;
  const isToday = selectedDay === now.current.getDay();

  // Clima simulado según hora
  const getWeatherIcon = () => {
    const h = currentTime.getHours();
    if (h >= 6 && h < 10) return { icon: '🌤️', temp: '18°' };
    if (h >= 10 && h < 14) return { icon: '☀️', temp: '24°' };
    if (h >= 14 && h < 18) return { icon: '⛅', temp: '22°' };
    if (h >= 18 && h < 21) return { icon: '🌇', temp: '19°' };
    return { icon: '🌙', temp: '15°' };
  };
  const weather = getWeatherIcon();

  const nextBlock = useMemo(() => {
    // Schedule blocks
    const todayBlocks = blocks
      .filter((b) => b.dayIndex === now.current.getDay())
      .sort((a, b) => a.startHour - b.startHour);
    const nextB = todayBlocks.find((b) => b.startHour > currentHourDecimal);

    // Scheduled tasks + habits as virtual blocks
    const taskBlocks = allTasks
      .filter((t) => {
        if (t.completed) return false;
        if (t.scheduledTimestamp) {
          return new Date(t.scheduledTimestamp).getDay() === now.current.getDay();
        }
        if (t.reminderTime) {
          if (t.frequency === 'daily') return true;
          if (t.frequency === 'custom' && t.repeatDays)
            return t.repeatDays.includes(now.current.getDay());
          if (t.frequency === 'once')
            return new Date(t.createdAt).getDay() === now.current.getDay();
        }
        return false;
      })
      .map((t) => {
        let startHour: number;
        if (t.scheduledTimestamp) {
          const d = new Date(t.scheduledTimestamp);
          startHour = d.getHours() + d.getMinutes() / 60;
        } else {
          startHour = t.reminderTime ? timeToDecimal(t.reminderTime) : 8;
        }
        const cat = t.category ? CATEGORY_CONFIG[t.category] : null;
        return {
          id: t.id,
          title: `${cat ? cat.icon : '📝'} ${t.title}`,
          startHour,
          duration: 0.5,
          dayIndex: now.current.getDay(),
          color: cat ? cat.bg : colors.bg.surface2,
          type: 'other' as const,
          completed: false,
        };
      });

    const all = [...todayBlocks, ...taskBlocks].sort((a, b) => a.startHour - b.startHour);
    return all.find((b) => b.startHour > currentHourDecimal);
  }, [blocks, allTasks, currentHourDecimal, CATEGORY_CONFIG, colors]);

  // "A Continuación" - tiempo restante
  const upNextData = useMemo(() => {
    if (!nextBlock || !isToday) return null;
    const minutesLeft = Math.round((nextBlock.startHour - currentHourDecimal) * 60);
    if (minutesLeft <= 0) return null;
    const hrs = Math.floor(minutesLeft / 60);
    const mins = minutesLeft % 60;
    const timeStr = hrs > 0 ? `${hrs}h ${mins}min` : `${mins} min`;
    return { block: nextBlock, timeStr, minutesLeft };
  }, [nextBlock, currentHourDecimal, isToday]);

  // Sugerencias de estudio: huecos libres de 1-2h antes de una clase
  const prepSuggestions = useMemo(() => {
    const suggestions: { hour: number; className: string; classColor: string }[] = [];
    dayBlocks.forEach((b) => {
      if (b.type !== 'class') return;
      // Buscar si la hora anterior está libre
      const prevHour = Math.floor(b.startHour) - 1;
      if (prevHour < HOURS_START) return;
      const occupied = dayBlocks.some(
        (other) => prevHour >= other.startHour && prevHour < other.startHour + other.duration
      );
      if (!occupied) {
        suggestions.push({ hour: prevHour, className: b.title, classColor: b.color });
      }
    });
    return suggestions;
  }, [dayBlocks]);

  const getBlockAtHour = (hour: number): ScheduleBlock | undefined => {
    return dayBlocks.find(
      (b) => hour >= b.startHour && hour < b.startHour + b.duration
    );
  };

  const isBlockStart = (hour: number): boolean => {
    return dayBlocks.some((b) => Math.floor(b.startHour) === hour);
  };

  // CAMBIO 1: Funciones para detectar clases de universidad en el timeline
  const getClaseAtHour = (hour: number): ClaseTimeline | undefined => {
    return clasesDelDia.find(
      (c) => hour >= c.hour && hour < c.endHour
    );
  };

  const isClaseStart = (hour: number): boolean => {
    return clasesDelDia.some((c) => Math.floor(c.hour) === hour);
  };

  // Abrir modal para AGREGAR
  const openAddModal = (hour: number) => {
    setEditingBlock(null);
    setFormError(null);
    setFormTitle('');
    setFormStartHour(hour);
    setFormEndHour(hour + 1);
    setFormType('class');
    setFormColor(SCHEDULE_COLORS[blocks.length % SCHEDULE_COLORS.length]);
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
    } else {
      // AGREGAR
      addBlock({
        dayIndex: selectedDay,
        startHour: formStartHour,
        duration,
        title: formTitle.trim(),
        color: formColor,
        type: formType,
        completed: false,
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

  const formatHour = (h: number) => {
    const hh = Math.floor(h);
    const mm = h % 1 === 0.5 ? '30' : '00';
    return `${hh.toString().padStart(2, '0')}:${mm}`;
  };

  const formatCurrentTime = () => {
    return `${currentTime.getHours().toString().padStart(2, '0')}:${currentTime.getMinutes().toString().padStart(2, '0')}`;
  };

  // Posición de la línea de tiempo actual
  const nowLineTop = (currentHourDecimal - HOURS_START) * HOUR_HEIGHT;
  const showNowLine = isToday && currentHourDecimal >= HOURS_START && currentHourDecimal < HOURS_END + 1;

  // Filtrar opciones de fin según inicio
  const endTimeOptions = TIME_OPTIONS.filter((t) => t.value > formStartHour);

  return (
    <View style={styles.container}>
      {/* Header Unificado - Universidad + Agenda */}
      <View style={[styles.header, { paddingHorizontal: rs(16, W), paddingTop: insets.top + 8 }]}>
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.greeting} numberOfLines={1}>
              {getGreeting()} {weather.icon} {weather.temp}
            </Text>
            <Text style={[styles.headerTitle, { fontSize: isSmallScreen ? 20 : 24 }]} numberOfLines={1}>
              Mi Día
            </Text>
          </View>
          <View style={[styles.headerRight, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
            <View style={[styles.clockBadge, isSmallScreen && styles.clockBadgeSmall]}>
              <Text style={[styles.clockText, { fontSize: isSmallScreen ? 16 : 20 }]}>{formatCurrentTime()}</Text>
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('YoTab')}
              accessibilityRole="button"
              accessibilityLabel="Abrir Yo: perfil y ajustes"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg.surface2 }}
            >
              <Text style={{ fontSize: 20 }}>👤</Text>
            </TouchableOpacity>
          </View>
        </View>
        
        {/* Quick Stats Row */}
        <View style={styles.quickStatsRow}>
          <Text style={[styles.headerDate, { fontSize: 13, flex: 1 }]} numberOfLines={1}>
            {currentTime.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' })}
          </Text>
        </View>

        {/* Alerta de exámenes próximos */}
        {daysUntilExam > 0 && daysUntilExam <= 14 && (
          <TouchableOpacity 
            onPress={() => navigation.navigate('UniversitySchedule')}
            style={[
              styles.examAlertBanner, 
              { 
                backgroundColor: colors.bg.surface1,
                borderColor: daysUntilExam <= 7 ? colors.danger.DEFAULT : colors.warning.DEFAULT,
              }
            ]}
          >
            <Text style={styles.examAlertIcon}>{daysUntilExam <= 7 ? '🚨' : '⚠️'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.examAlertTitle, { color: daysUntilExam <= 7 ? colors.danger.text : colors.warning.text }]}>
                {daysUntilExam <= 7 ? '¡Exámenes esta semana!' : 'Exámenes próximos'}
              </Text>
              <Text style={[styles.examAlertSubtitle, { color: daysUntilExam <= 7 ? colors.danger.text : colors.warning.text }]}>
                En {daysUntilExam} día{daysUntilExam > 1 ? 's' : ''} · Toca para ver detalles
              </Text>
            </View>
            <Text style={styles.examAlertArrow}>→</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Selector de días con indicador de clases */}
      <View style={styles.daySelector}>
        {DAYS.map((day, idx) => {
          const isSelected = idx === selectedDay;
          const isDayToday = idx === now.current.getDay();
          // Contar clases de este día
          const dayNames = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
          const clasesEnDia = subjects.reduce((count, s) => {
            return count + s.classSessions.filter(cs => 
              cs.day.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') === dayNames[idx]
            ).length;
          }, 0);
          
          return (
            <TouchableOpacity
              key={day}
              onPress={() => setSelectedDay(idx)}
              style={[
                styles.dayButton,
                isSelected && styles.dayButtonSelected,
              ]}
            >
              <Text
                style={[
                  styles.dayText,
                  { fontSize: 12 },
                  isSelected && styles.dayTextSelected,
                ]}
              >
                {day}
              </Text>
              <View style={styles.dayIndicators}>
                {isDayToday && <View style={styles.todayDot} />}
                {clasesEnDia > 0 && !isSelected && (
                  <View style={styles.claseDot} />
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Día seleccionado + resumen */}
      <View style={[styles.dayHeaderRow, { paddingHorizontal: rs(16, W) }]}>
        <Text style={[styles.dayFullName, { fontSize: 14 }]}>{FULL_DAYS[selectedDay]}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {totalClasesHoy > 0 && (
            <Text style={styles.dayClasesSummary}>
              🎓 {totalClasesHoy}
            </Text>
          )}
          {totalEstudioHoy > 0 && (
            <Text style={[styles.dayClasesSummary, { color: colors.brand.primary }]}>
              📖 {totalEstudioHoy}
            </Text>
          )}
          {/* Botón para ir a Universidad */}
          <TouchableOpacity 
            onPress={() => navigation.navigate('UniversitySchedule')}
            style={styles.goToUniversityBtn}
          >
            <Text style={styles.goToUniversityText}>Ver horario →</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Banner de Clase Activa o Próxima (solo para hoy) */}
      {isToday && proximaClase && (
        <TouchableOpacity 
          onPress={() => navigation.navigate('UniversitySchedule')}
          style={[
            styles.claseActivaBanner,
            { 
              backgroundColor: proximaClase.color + '18',
              borderLeftColor: proximaClase.color,
            }
          ]}
        >
          <View style={[styles.claseActivaIconWrap, { backgroundColor: proximaClase.color + '25' }]}>
            <Text style={styles.claseActivaIcon}>
              {proximaClase.isActive ? '📚' : proximaClase.type === 'estudio' ? '📖' : '🎓'}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            {proximaClase.isActive ? (
              <>
                <View style={styles.claseActivaLiveRow}>
                  <View style={[styles.liveDot, { backgroundColor: proximaClase.color }]} />
                  <Text style={[styles.claseActivaLabel, { color: proximaClase.color }]}>EN CURSO</Text>
                </View>
                <Text style={[styles.claseActivaTitle, { color: proximaClase.color }]} numberOfLines={1}>
                  {proximaClase.subjectName}
                </Text>
                <Text style={styles.claseActivaDetail}>
                  {proximaClase.subjectCode} · {proximaClase.startTime} - {proximaClase.endTime}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.claseActivaNextLabel}>SIGUIENTE</Text>
                <Text style={[styles.claseActivaTitle, { color: proximaClase.color }]} numberOfLines={1}>
                  {proximaClase.subjectName}
                </Text>
                <Text style={styles.claseActivaDetail}>
                  {proximaClase.type === 'clase' ? 'Clase' : 'Estudio'} · Inicia a las {proximaClase.startTime}
                </Text>
              </>
            )}
          </View>
          {proximaClase.location && (
            <Text style={styles.claseActivaLocation}>📍 {proximaClase.location}</Text>
          )}
        </TouchableOpacity>
      )}

      {/* CTA para agregar materias (cuando no hay ninguna) */}
      {subjects.length === 0 && (
        <TouchableOpacity 
          onPress={() => navigation.navigate('UniversitySchedule')}
          style={styles.emptyUniversityCTA}
        >
          <Text style={styles.emptyUniversityIcon}>🎓</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.emptyUniversityTitle}>Configura tu Universidad</Text>
            <Text style={styles.emptyUniversitySubtitle}>
              Agrega tus materias y horarios para verlos aquí
            </Text>
          </View>
          <Text style={styles.emptyUniversityArrow}>→</Text>
        </TouchableOpacity>
      )}

      {/* Timeline */}
      <View style={{ flex: 1 }} {...panResponder.panHandlers}>
        <ScrollView
          ref={scrollRef}
          style={styles.timeline}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ position: 'relative' }}>
          {/* Wake time marker */}
          {Math.floor(wakeHour) >= HOURS_START && Math.floor(wakeHour) <= HOURS_END && (
            <View
              style={[styles.circadianLine, { top: (Math.floor(wakeHour) - HOURS_START) * HOUR_HEIGHT }]}
              pointerEvents="none"
            >
              <View style={[styles.circadianPill, { backgroundColor: colors.warning.soft, borderColor: colors.warning.DEFAULT }]}>
                <Text style={{ fontSize: 12 }}>☀️</Text>
                <Text style={styles.circadianPillTextWake}>
                  Despertar {targetWakeTime.replace(/^0/, '')}
                  {todayLog?.wakeTime ? ` · ✅ ${todayLog.wakeTime.replace(/^0/, '')}` : ''}
                </Text>
              </View>
              <View style={[styles.circadianBar, { backgroundColor: colors.warning.DEFAULT }]} />
            </View>
          )}

          {/* Bed time marker */}
          {Math.floor(bedHour) >= HOURS_START && (
            <View
              style={[styles.circadianLine, { top: (Math.floor(bedHour) - HOURS_START) * HOUR_HEIGHT }]}
              pointerEvents="none"
            >
              <View style={[styles.circadianPill, { backgroundColor: colors.brand.primarySoft, borderColor: colors.brand.primary }]}>
                <Text style={{ fontSize: 12 }}>🌙</Text>
                <Text style={styles.circadianPillTextBed}>
                  Dormir {targetBedTime.replace(/^0/, '')}
                  {todayLog?.bedTime ? ` · ✅ ${todayLog.bedTime.replace(/^0/, '')}` : ''}
                </Text>
              </View>
              <View style={[styles.circadianBar, { backgroundColor: colors.brand.primary }]} />
            </View>
          )}

          {/* Línea roja del ahora */}
          {showNowLine && (
            <View style={[styles.nowLine, { top: nowLineTop }]} pointerEvents="none">
              <View style={styles.nowDot} />
              <View style={styles.nowLineBar} />
              <Text style={styles.nowTimeLabel}>{formatCurrentTime()}</Text>
            </View>
          )}

          {hours.map((hour) => {
            const block = getBlockAtHour(hour);
            const startsHere = isBlockStart(hour);
            
            // CAMBIO 1: Detectar clases de universidad
            const clase = getClaseAtHour(hour);
            const claseStartsHere = isClaseStart(hour);

            // Si el bloque cubre esta hora pero no empieza aquí, no pintar
            if (block && !startsHere) return null;
            
            // Si la clase cubre esta hora pero no empieza aquí, no pintar
            if (clase && !claseStartsHere && !block) return null;

            if (block && startsHere) {
              const blockHeight = block.duration * HOUR_HEIGHT;
              const isPast = isToday && (block.startHour + block.duration) <= currentHourDecimal;
              return (
                <View key={hour} style={{ position: 'relative' }}>
                  <TouchableOpacity
                    onPress={() => openEditModal(block)}
                    onLongPress={() => handleRemoveBlock(block)}
                    activeOpacity={0.8}
                    style={[
                      styles.blockOccupied,
                      {
                        height: blockHeight,
                        backgroundColor: block.completed ? colors.success.soft : block.color,
                        opacity: block.completed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <View style={styles.blockRow}>
                      <Text style={styles.blockHourLabel}>
                        {formatHour(block.startHour)}
                      </Text>
                      <View style={styles.blockContent}>
                        <Text style={styles.blockIcon}>
                          {block.type === 'class' ? '📚' : block.type === 'work' ? '💼' : '📌'}
                        </Text>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.blockTitle,
                              block.completed && styles.blockTitleCompleted,
                            ]}
                            numberOfLines={1}
                          >
                            {block.title}
                          </Text>
                          <Text style={styles.blockTimeRange}>
                            {formatHour(block.startHour)} → {formatHour(block.startHour + block.duration)}
                          </Text>
                        </View>
                      </View>

                      {/* Botón de completar */}
                      <TouchableOpacity
                        onPress={() => toggleCompleted(block.id)}
                        style={[
                          styles.checkButton,
                          block.completed && styles.checkButtonDone,
                        ]}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Text style={styles.checkIcon}>
                          {block.completed ? '✅' : '⬜'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    {/* --- Post-it notes preview --- */}
                    {block.notes && block.notes.length > 0 && (
                      <TouchableOpacity
                        onPress={() => setNotesBlock(block)}
                        activeOpacity={0.7}
                        style={styles.notesPreview}
                      >
                        <Text style={styles.notesPreviewIcon}>📌</Text>
                        <View style={{ flex: 1 }}>
                          {block.notes.slice(0, 3).map((n) => (
                            <View key={n.id} style={styles.notePreviewRow}>
                              <Text style={{ fontSize: 12 }}>{n.done ? '☑' : '☐'}</Text>
                              <Text
                                style={[
                                  styles.notePreviewText,
                                  n.done && styles.notePreviewDone,
                                ]}
                                numberOfLines={1}
                              >
                                {n.text}
                              </Text>
                            </View>
                          ))}
                          {block.notes.length > 3 && (
                            <Text style={styles.notePreviewMore}>+{block.notes.length - 3} más</Text>
                          )}
                        </View>
                        <Text style={styles.notePreviewCount}>
                          {block.notes.filter((n) => n.done).length}/{block.notes.length}
                        </Text>
                      </TouchableOpacity>
                    )}

                    <View style={styles.blockFooter}>
                      {block.completed && (
                        <Text style={styles.completedBadge}>✔ Cumplido</Text>
                      )}
                      {isPast && !block.completed && (
                        <Text style={styles.missedBadge}>⚠ Sin completar</Text>
                      )}

                      {/* Add note button */}
                      <TouchableOpacity
                        onPress={() => setNotesBlock(block)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={styles.addNoteBtn}
                      >
                        <Text style={styles.addNoteBtnText}>
                          📌 {block.notes && block.notes.length > 0 ? 'Notas' : '+ Nota'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                </View>
              );
            }

            // ═══════════════════════════════════════════════════════════════
            // CAMBIO 1: Renderizar CLASE o BLOQUE DE ESTUDIO integrado en timeline
            // ═══════════════════════════════════════════════════════════════
            if (clase && claseStartsHere) {
              const claseHeight = (clase.endHour - clase.hour) * HOUR_HEIGHT;
              const isPast = isToday && clase.endHour <= currentHourDecimal;
              const isEstudio = clase.type === 'estudio' || clase.type === 'repaso';
              const icon = clase.type === 'clase' ? '🎓' : clase.type === 'repaso' ? '🔄' : '📖';
              const label = clase.type === 'clase' ? 'Clase' : clase.type === 'repaso' ? 'Repaso' : 'Estudio';
              
              return (
                <View key={hour} style={{ position: 'relative' }}>
                  <View
                    style={[
                      styles.claseUniversidadBlock,
                      {
                        height: Math.max(claseHeight, 60),
                        backgroundColor: isEstudio ? clase.color + '20' : clase.color + '14',
                        borderLeftColor: clase.color.replace(/80$/, ''), // Remove opacity suffix
                        opacity: isPast ? 0.6 : clase.isCompleted ? 0.5 : 1,
                        borderStyle: isEstudio ? 'dashed' : 'solid',
                      },
                    ]}
                  >
                    <View style={styles.blockRow}>
                      <Text style={styles.blockHourLabel}>
                        {formatHour(clase.hour)}
                      </Text>
                      <View style={styles.blockContent}>
                        <Text style={styles.blockIcon}>{icon}</Text>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Text
                              style={[styles.claseTitle, { color: clase.color.replace(/80$/, '') }]}
                              numberOfLines={1}
                              ellipsizeMode="tail"
                            >
                              {clase.title}
                            </Text>
                            {clase.isAISuggested && <Text style={{ fontSize: 12 }}>✨</Text>}
                            {clase.isCompleted && <Text style={{ fontSize: 12 }}>✓</Text>}
                          </View>
                          <Text style={styles.claseSubtitle} numberOfLines={1}>
                            {label} · {clase.code} · ⏰ {clase.startTime}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.blockFooter}>
                      <View style={[styles.claseTypeBadge, { backgroundColor: clase.color.replace(/80$/, '') + '20' }]}>
                        <Text style={[styles.claseTypeBadgeText, { color: clase.color.replace(/80$/, '') }]}>
                          {isEstudio ? label : clase.subjectType}
                        </Text>
                      </View>
                      <Text style={styles.claseTimeRange}>
                        {clase.startTime} → {clase.endTime}
                      </Text>
                    </View>
                    
                    {clase.professor && !isEstudio && (
                      <Text style={styles.claseProfessor} numberOfLines={1}>
                        👤 {clase.professor}
                      </Text>
                    )}
                    
                    {clase.location && !isEstudio && (
                      <Text style={styles.claseLocation} numberOfLines={1}>
                        📍 {clase.location}
                      </Text>
                    )}
                  </View>
                </View>
              );
            }

            // Hora libre - ¿hay sugerencia de prep?
            const prep = prepSuggestions.find((s) => s.hour === hour);
            if (prep) {
              return (
                <TouchableOpacity
                  key={hour}
                  onPress={() => openAddModal(hour)}
                  style={styles.blockPrep}
                  activeOpacity={0.7}
                >
                  <Text style={styles.prepHourLabel}>{formatHour(hour)}</Text>
                  <View style={[styles.prepCard, { borderColor: prep.classColor }]}>
                    <Text style={styles.prepIcon}>📖</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.prepTitle} numberOfLines={1} ellipsizeMode="tail">
                        Preparar {prep.className}
                      </Text>
                      <Text style={styles.prepSubtitle}>⚡ Repaso rápido antes de clase</Text>
                    </View>
                    <Text style={styles.prepAdd}>+</Text>
                  </View>
                </TouchableOpacity>
              );
            }

            // Scheduled task or habit at this hour
            const scheduledTask = scheduledTasksForDay.find((t) => Math.floor(t.hour) === hour);
            if (scheduledTask) {
              const isHabit = (scheduledTask as any).isHabit;
              const cat = scheduledTask.category ? CATEGORY_CONFIG[scheduledTask.category] : null;
              const taskPriConfig = TASK_PRIORITY[scheduledTask.priority];
              const borderColor = isHabit && cat ? cat.color : taskPriConfig.color;
              const icon = isHabit && cat ? cat.icon : '📝';
              const subtitle = isHabit
                ? `Hábito · ${cat ? cat.label : ''} · ⏰ ${scheduledTask.reminderTime}`
                : `Tarea · ${taskPriConfig.label}`;
              const badgeBg = isHabit && cat ? cat.bg : taskPriConfig.bg;
              const badgeColor = isHabit && cat ? cat.color : taskPriConfig.color;
              const badgeIcon = isHabit ? '🌱' : taskPriConfig.icon;
              const isDone = scheduledTask.completed;
              return (
                <View key={hour} style={styles.scheduledTaskBlock}>
                  <Text style={styles.freeHourLabel}>{formatHour(hour)}</Text>
                  <View style={[
                    styles.scheduledTaskCard,
                    { borderLeftColor: isDone ? colors.success.DEFAULT : borderColor },
                    isDone && { backgroundColor: colors.success.soft, opacity: 0.85 },
                  ]}>
                    <Text style={{ fontSize: 16 }}>{icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={[
                        styles.scheduledTaskTitle,
                        isDone && { textDecorationLine: 'line-through', color: colors.text.tertiary },
                      ]} numberOfLines={1} ellipsizeMode="tail">
                        {scheduledTask.title}
                      </Text>
                      <Text style={styles.scheduledTaskSub} numberOfLines={1}>
                        {isDone ? '✔ Completado' : subtitle}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => toggleTask(scheduledTask.id)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      style={[
                        styles.checkButton,
                        isDone && styles.checkButtonDone,
                      ]}
                    >
                      <Text style={styles.checkIcon}>
                        {isDone ? '✅' : '⬜'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }

            return (
              <TouchableOpacity
                key={hour}
                onPress={() => openAddModal(hour)}
                style={[
                  styles.blockFree,
                  isToday && hour === Math.floor(currentHourDecimal) && styles.blockFreeNow,
                ]}
                activeOpacity={0.6}
              >
                <Text style={[
                  styles.freeHourLabel,
                  isToday && hour === Math.floor(currentHourDecimal) && styles.freeHourLabelNow,
                ]}>
                  {formatHour(hour)}
                </Text>
                <View style={styles.freeLine} />
                <Text style={styles.freeText}>+ Agregar</Text>
              </TouchableOpacity>
            );
          })}
          <View style={{ height: 80 }} />
        </View>
      </ScrollView>
      </View>

      {/* Widget "A Continuación" */}
      {upNextData && (
        <View style={styles.upNextWidget}>
          <View style={styles.upNextLeft}>
            <Text style={styles.upNextLabel}>A CONTINUACIÓN</Text>
            <Text style={styles.upNextName} numberOfLines={1}>{upNextData.block.title}</Text>
            <Text style={styles.upNextTime}>
              {formatHour(upNextData.block.startHour)} → {formatHour(upNextData.block.startHour + upNextData.block.duration)}
            </Text>
          </View>
          <View style={styles.upNextRight}>
            <Text style={styles.upNextCountdown}>{upNextData.timeStr}</Text>
            <Text style={styles.upNextCountdownLabel}>
              {upNextData.minutesLeft <= 15 ? '🔴 ¡Ya casi!' : upNextData.minutesLeft <= 60 ? '🟡 Pronto' : '🟢 Relax'}
            </Text>
          </View>
        </View>
      )}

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
                {TIME_OPTIONS.map((opt) => (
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
  header: {
    backgroundColor: colors.header.brandBg,
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  greeting: {
    fontSize: 14,
    color: colors.header.onBrandBg,
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: colors.header.onBrandBg,
  },
  clockBadge: {
    backgroundColor: colors.header.onBrandBg + '26',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 4,
  },
  // CAMBIO 3: Estilo para pantallas pequeñas
  clockBadgeSmall: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  clockText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.header.onBrandBg,
    fontVariant: ['tabular-nums'],
  },
  headerDate: {
    fontSize: 13,
    color: colors.header.onBrandBg,
    textTransform: 'capitalize',
  },
  // Header unificado - nuevos estilos
  headerRight: {
    alignItems: 'flex-end',
  },
  quickStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  quickStatsBadges: {
    flexDirection: 'row',
    gap: 6,
  },
  statBadge: {
    backgroundColor: colors.header.onBrandBg + '26',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statBadgeSecondary: {
    backgroundColor: colors.header.onBrandBg + '1F',
  },
  statBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.header.onBrandBg,
  },
  nextClassCard: {
    backgroundColor: colors.brand.primarySoft,
    marginHorizontal: 16,
    marginTop: -8,
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: colors.brand.primary,
    elevation: 2,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  nextClassLabel: {
    fontSize: 12,
    color: colors.brand.primary,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  nextClassName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text.primary,
    marginTop: 2,
  },
  nextClassTime: {
    fontSize: 13,
    color: colors.brand.primary,
    marginTop: 2,
  },
  daySelector: {
    flexDirection: 'row',
    paddingHorizontal: 6,
    paddingVertical: 10,
    backgroundColor: colors.bg.surface1,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.default,
  },
  // CAMBIO 3: flex: 1 para distribución uniforme
  dayButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    marginHorizontal: 2,
    borderRadius: 10,
  },
  dayButtonSelected: {
    backgroundColor: colors.brand.primary,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  dayTextSelected: {
    color: colors.on.brand,
  },
  todayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.warning.DEFAULT,
  },
  // Indicadores de día (hoy + clases)
  dayIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
    gap: 3,
    height: 6,
  },
  claseDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.brand.primary,
  },
  // Header row con día + resumen
  dayHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 6,
  },
  dayClasesSummary: {
    fontSize: 12,
    color: colors.brand.primary,
    fontWeight: '600',
    backgroundColor: colors.brand.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  dayFullName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.primary,
    textTransform: 'capitalize',
  },
  timeline: {
    flex: 1,
    paddingHorizontal: 12,
  },
  // Línea roja del ahora
  nowLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },

  // Circadian markers (wake/bed)
  circadianLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 8,
  },
  circadianPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    marginLeft: 2,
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
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 2,
    justifyContent: 'space-between',
    borderLeftWidth: 4,
    borderLeftColor: 'rgba(0,0,0,0.15)',
  },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  blockHourLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text.primary,
    width: 44,
    opacity: 0.7,
  },
  blockContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  blockIcon: {
    fontSize: 16,
  },
  blockTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text.primary,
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
  blockDuration: {
    fontSize: 12,
    color: colors.text.secondary,
    fontWeight: '500',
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
  blockHint: {
    fontSize: 12,
    color: colors.text.secondary,
    textAlign: 'right',
    opacity: 0.6,
    flex: 1,
  },
  checkButton: {
    marginLeft: 8,
    padding: 4,
  },
  checkButtonDone: {
    opacity: 1,
  },
  checkIcon: {
    fontSize: 20,
  },
  // Block libre
  blockFree: {
    flexDirection: 'row',
    alignItems: 'center',
    height: HOUR_HEIGHT,
    paddingHorizontal: 4,
  },
  blockFreeNow: {
    backgroundColor: colors.warning.soft,
    borderRadius: 8,
  },
  freeHourLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.tertiary,
    width: 44,
  },
  freeHourLabelNow: {
    color: colors.warning.text,
    fontWeight: '700',
  },
  freeLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.bg.surface3,
    marginHorizontal: 8,
  },
  freeText: {
    fontSize: 12,
    color: colors.header.onBrandBg,
    fontWeight: '500',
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
  // Prep suggestion blocks
  blockPrep: {
    flexDirection: 'row',
    alignItems: 'center',
    height: HOUR_HEIGHT,
    paddingHorizontal: 4,
  },
  prepHourLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.brand.primary,
    width: 44,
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
    paddingVertical: 10,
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
    color: colors.header.onBrandBg,
  },
  // Up Next widget
  upNextWidget: {
    flexDirection: 'row',
    backgroundColor: colors.bg.surface3,
    marginHorizontal: 12,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    marginBottom: 4,
    elevation: 6,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  upNextLeft: {
    flex: 1,
  },
  upNextLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.text.tertiary,
    letterSpacing: 1,
  },
  upNextName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text.primary,
    marginTop: 2,
  },
  upNextTime: {
    fontSize: 12,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  upNextRight: {
    alignItems: 'flex-end',
    marginLeft: 12,
  },
  upNextCountdown: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.info.text,
    fontVariant: ['tabular-nums'],
  },
  upNextCountdownLabel: {
    fontSize: 12,
    color: colors.text.tertiary,
    marginTop: 2,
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
  // Scheduled task in timeline
  scheduledTaskBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  scheduledTaskCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.surface1,
    borderRadius: 12,
    borderLeftWidth: 4,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
    elevation: 2,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    minHeight: 56, // CAMBIO 3: minHeight para evitar compresión
  },
  scheduledTaskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  scheduledTaskSub: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  scheduledTaskPriBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },

  // --- Notes / Post-its ---
  notesPreview: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderRadius: 8,
    padding: 6,
    marginTop: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  notesPreviewIcon: {
    fontSize: 12,
    marginTop: 1,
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
  notePreviewCount: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand.primary,
    backgroundColor: colors.brand.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  addNoteBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(79,70,229,0.08)',
  },
  addNoteBtnText: {
    fontSize: 12,
    color: colors.brand.primary,
    fontWeight: '600',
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
  claseUniversidadBlock: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 2,
    justifyContent: 'space-between',
    borderLeftWidth: 4,
    minHeight: 60,
  },
  claseTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  claseSubtitle: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 1,
  },
  claseTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  claseTypeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  claseTimeRange: {
    fontSize: 12,
    color: colors.text.secondary,
  },
  claseProfessor: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 4,
    paddingLeft: 50,
  },
  claseLocation: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
    paddingLeft: 50,
  },

  // ═══════════════════════════════════════════════════════════════
  // Estilos para funcionalidades de Universidad integradas
  // ═══════════════════════════════════════════════════════════════
  
  // Alerta de exámenes próximos
  examAlertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 10,
    borderWidth: 1,
    gap: 10,
  },
  examAlertIcon: {
    fontSize: 24,
  },
  examAlertTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  examAlertSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  examAlertArrow: {
    fontSize: 18,
    color: colors.text.secondary,
  },

  // Banner de clase activa/próxima
  claseActivaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginHorizontal: 16,
    marginBottom: 8,
    borderLeftWidth: 4,
    gap: 12,
  },
  claseActivaIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claseActivaIcon: {
    fontSize: 22,
  },
  claseActivaLiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success.DEFAULT,
  },
  claseActivaLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  claseActivaNextLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand.primary,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  claseActivaTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  claseActivaDetail: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  claseActivaLocation: {
    fontSize: 12,
    color: colors.text.secondary,
    backgroundColor: 'rgba(255,255,255,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },

  // Botón ir a Universidad
  goToUniversityBtn: {
    backgroundColor: colors.brand.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  goToUniversityText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand.primary,
  },

  // CTA estado vacío de universidad
  emptyUniversityCTA: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brand.primarySoft,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginHorizontal: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderStyle: 'dashed',
    gap: 12,
  },
  emptyUniversityIcon: {
    fontSize: 28,
  },
  emptyUniversityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.brand.primary,
  },
  emptyUniversitySubtitle: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  emptyUniversityArrow: {
    fontSize: 18,
    color: colors.brand.primary,
  },
});
