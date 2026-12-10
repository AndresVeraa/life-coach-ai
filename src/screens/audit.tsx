import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  StyleSheet,
  useWindowDimensions,
  Vibration,
} from 'react-native';
import { useAuditStore } from '../features/audit/audit.store';
import {
  DistractionCategory,
  DISTRACTION_CATEGORIES,
  FOCUS_CATEGORIES,
  AuditEntry,
} from '../features/audit/types';
import { useTheme } from '@/theme/ThemeContext';
import { fs, scaleFontStyles } from '@/theme/fontScale';
import type { ColorPalette } from '@/theme/tokens';

// ── Helpers ──
function formatMinutes(m: number): string {
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

function formatTimer(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

type TimeRange = 'day' | 'week' | 'month';

// ── Distraction time presets ──
const TIME_PRESETS = [5, 10, 15, 20, 30, 45, 60];

export default function Audit() {
  const { colors, fontScale } = useTheme();
  // Estilos propios escalados con el Tamaño de letra de Yo
  const styles = useMemo(() => scaleFontStyles(makeStyles(colors), fontScale), [colors, fontScale]);
  const { width: W } = useWindowDimensions();
  const { addEntry, getStats, getEntries, clearHistory } = useAuditStore();

  // ── State ──
  const [range, setRange] = useState<TimeRange>('day');
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  // Hora real de inicio: el tiempo sigue contando aunque la app pase a segundo plano
  const startedAtRef = useRef<number | null>(null);
  const [focusCategory, setFocusCategory] = useState('Estudio');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Distraction modal
  const [showDistractionModal, setShowDistractionModal] = useState(false);
  const [selectedDistractionCat, setSelectedDistractionCat] = useState<DistractionCategory>('redes-sociales');
  const [distractionMinutes, setDistractionMinutes] = useState(15);
  const [distractionNote, setDistractionNote] = useState('');

  // Focus category picker
  const [showFocusPicker, setShowFocusPicker] = useState(false);

  // History
  const [showHistory, setShowHistory] = useState(false);

  // ── Stats ──
  const stats = useMemo(() => getStats(range), [range, getStats]);
  const entries = useMemo(() => getEntries(range), [range, getEntries]);

  // ── Timer logic ──
  useEffect(() => {
    if (timerRunning) {
      const tick = () => {
        if (startedAtRef.current) setTimerSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      };
      tick();
      timerRef.current = setInterval(tick, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerRunning]);

  const startTimer = useCallback(() => {
    startedAtRef.current = Date.now();
    setTimerSeconds(0);
    setTimerRunning(true);
  }, []);

  const stopTimer = useCallback(() => {
    setTimerRunning(false);
    const elapsed = startedAtRef.current ? (Date.now() - startedAtRef.current) / 1000 : timerSeconds;
    startedAtRef.current = null;
    if (elapsed < 60) {
      Alert.alert('Sesión muy corta', 'Las sesiones de menos de 1 minuto no se guardan.');
      setTimerSeconds(0);
      return;
    }
    const minutes = Math.round(elapsed / 60);
    addEntry({
      timestamp: Date.now(),
      type: 'focus',
      durationMinutes: minutes,
      category: focusCategory,
    });
    Vibration.vibrate(200);
    Alert.alert(
      '🎯 Sesión Registrada',
      `${formatMinutes(minutes)} de ${focusCategory} guardados en tu historial.`,
      [{ text: 'OK' }]
    );
    setTimerSeconds(0);
  }, [timerSeconds, focusCategory, addEntry]);

  const cancelTimer = useCallback(() => {
    startedAtRef.current = null;
    setTimerRunning(false);
    setTimerSeconds(0);
  }, []);

  // ── Distraction handler ──
  const submitDistraction = useCallback(() => {
    const catConfig = DISTRACTION_CATEGORIES[selectedDistractionCat];
    addEntry({
      timestamp: Date.now(),
      type: 'distraction',
      durationMinutes: distractionMinutes,
      category: catConfig.label,
      note: distractionNote || undefined,
    });
    setShowDistractionModal(false);
    setDistractionNote('');
    setDistractionMinutes(15);
    Vibration.vibrate(100);
  }, [selectedDistractionCat, distractionMinutes, distractionNote, addEntry]);

  // ── Distraction radar ──
  const distractionRadar = useMemo(() => {
    const distractions = entries.filter((e) => e.type === 'distraction');
    const grouped: Record<string, number> = {};
    distractions.forEach((d) => {
      grouped[d.category] = (grouped[d.category] || 0) + d.durationMinutes;
    });
    return Object.entries(grouped)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [entries]);

  // Score color
  const score = stats.score;
  const scoreColor =
    score === null ? colors.text.secondary : score >= 70 ? colors.success.text : score >= 40 ? colors.warning.text : colors.danger.text;
  const scoreBg =
    score === null ? colors.bg.surface2 : score >= 70 ? colors.success.soft : score >= 40 ? colors.warning.soft : colors.danger.soft;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.base }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 }]}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerSub}>Tu enfoque y distracciones en tiempo real</Text>
          </View>
          <TouchableOpacity
            onPress={() => setShowHistory(true)}
            style={styles.historyBtn}
            accessibilityRole="button"
            accessibilityLabel="Ver historial"
          >
            <Text style={{ fontSize: fs(18, fontScale) }}>📋</Text>
          </TouchableOpacity>
        </View>

        {/* ── Range tabs ── */}
        <View style={styles.rangeTabs}>
          {(['day', 'week', 'month'] as TimeRange[]).map((r) => (
            <TouchableOpacity
              key={r}
              onPress={() => setRange(r)}
              accessibilityRole="tab"
              accessibilityState={{ selected: range === r }}
              style={[
                styles.rangeTab,
                range === r && styles.rangeTabActive,
              ]}
            >
              <Text style={[
                styles.rangeTabText,
                range === r && styles.rangeTabTextActive,
              ]}>
                {r === 'day' ? 'Hoy' : r === 'week' ? 'Semana' : 'Mes'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>

        {/* ══ ÍNDICE DE ATENCIÓN ══ */}
        <View style={[styles.card, { alignItems: 'center', paddingVertical: 20 }]}>
          <Text style={{ fontSize: fs(13, fontScale), fontWeight: '600', color: colors.text.secondary, marginBottom: 6 }}>
            Índice de atención
          </Text>
          <View style={[styles.scoreBadge, { backgroundColor: scoreBg }]}>
            <Text
              style={[styles.scoreText, { color: scoreColor }]}
              accessibilityLabel={score === null ? 'Índice de atención: sin datos todavía' : `Índice de atención: ${score} de 100`}
            >
              {score === null ? '—' : score}
            </Text>
          </View>
          <Text style={{ fontSize: fs(12, fontScale), color: colors.text.secondary, marginTop: 6 }}>
            {score === null ? 'Sin datos aún: haz una sesión de enfoque' :
             score >= 80 ? '🔥 ¡Imparable!' :
             score >= 60 ? '💪 Vas bien' :
             score >= 40 ? '⚠️ Puedes mejorar' : '🚨 ¡Modo alerta!'}
          </Text>

          {/* Mini stats */}
          <View style={styles.miniStatsRow}>
            <View style={[styles.miniStat, { backgroundColor: colors.success.soft }]}>
              <Text style={{ fontSize: fs(14, fontScale) }}>🎯</Text>
              <Text style={[styles.miniStatValue, { color: colors.success.text }]}>{formatMinutes(stats.focusTime)}</Text>
              <Text style={styles.miniStatLabel}>Enfoque</Text>
            </View>
            <View style={[styles.miniStat, { backgroundColor: colors.danger.soft }]}>
              <Text style={{ fontSize: fs(14, fontScale) }}>💀</Text>
              <Text style={[styles.miniStatValue, { color: colors.danger.text }]}>{formatMinutes(stats.lostTime)}</Text>
              <Text style={styles.miniStatLabel}>Perdido</Text>
            </View>
            <View style={[styles.miniStat, { backgroundColor: colors.brand.primarySoft }]}>
              <Text style={{ fontSize: fs(14, fontScale) }}>📊</Text>
              <Text style={[styles.miniStatValue, { color: colors.brand.primary }]}>{stats.sessionCount}</Text>
              <Text style={styles.miniStatLabel}>Sesiones</Text>
            </View>
          </View>
        </View>

        {/* ══ FOCUS TIMER ══ */}
        <View style={[styles.card, { alignItems: 'center' }]}>
          <Text style={styles.sectionTitle}>🧠 Sesión de enfoque</Text>

          {/* Focus category */}
          <TouchableOpacity
            onPress={() => !timerRunning && setShowFocusPicker(true)}
            disabled={timerRunning}
            accessibilityRole="button"
            accessibilityLabel={`En qué te enfocas: ${focusCategory}. Cambiar`}
            accessibilityState={{ disabled: timerRunning }}
            style={styles.focusCatBtn}
          >
            <Text style={{ fontSize: fs(13, fontScale), color: colors.brand.primary, fontWeight: '600' }}>
              {FOCUS_CATEGORIES.find((c) => c.label === focusCategory)?.emoji || '📚'} {focusCategory} ▾
            </Text>
          </TouchableOpacity>

          {/* Timer display */}
          <View style={[styles.timerCircle, { borderColor: timerRunning ? colors.success.DEFAULT : colors.bg.surface3 }]}>
            <Text style={[styles.timerText, { color: timerRunning ? colors.success.text : colors.text.primary }]}>
              {formatTimer(timerSeconds)}
            </Text>
            {timerRunning && (
              <Text style={{ fontSize: fs(12, fontScale), color: colors.success.text, marginTop: 2 }}>
                ● EN SESIÓN
              </Text>
            )}
          </View>

          {/* Timer buttons */}
          {!timerRunning ? (
            <TouchableOpacity onPress={startTimer} style={styles.startBtn} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Empezar a contar el tiempo de enfoque">
              <Text style={styles.startBtnText}>▶ Empezar a contar</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.timerActions}>
              <TouchableOpacity onPress={stopTimer} style={styles.stopBtn} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Terminar y guardar la sesión">
                <Text style={styles.stopBtnText}>⏹ Terminar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={cancelTimer} style={styles.cancelBtn} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Cancelar la sesión sin guardar">
                <Text style={styles.cancelBtnText}>✕ Cancelar</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* ══ QUICK DISTRACTION ══ */}
        <TouchableOpacity
          onPress={() => setShowDistractionModal(true)}
          accessibilityRole="button"
          accessibilityLabel="Anotar una distracción"
          style={styles.distractionBtn}
          activeOpacity={0.8}
        >
          <Text style={{ fontSize: fs(18, fontScale) }}>🚨</Text>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.distractionBtnTitle}>Anotar una distracción</Text>
            <Text style={styles.distractionBtnSub}>Perdí tiempo en algo...</Text>
          </View>
          <Text style={{ fontSize: fs(16, fontScale), color: colors.danger.text }}>+</Text>
        </TouchableOpacity>

        {/* ══ DISTRACTION RADAR ══ */}
        {distractionRadar.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>🔍 Lo que más te distrae</Text>
            <Text style={{ fontSize: fs(12, fontScale), color: colors.text.secondary, marginBottom: 10 }}>
              Tu mayor enemigo: <Text style={{ fontWeight: '700', color: colors.danger.text }}>{stats.topDistraction}</Text>
            </Text>
            {distractionRadar.map(([cat, mins], idx) => {
              const maxMins = distractionRadar[0][1];
              const pct = maxMins > 0 ? (mins / maxMins) * 100 : 0;

              // Find matching category config
              const catKey = Object.keys(DISTRACTION_CATEGORIES).find(
                (k) => DISTRACTION_CATEGORIES[k as DistractionCategory].label === cat
              ) as DistractionCategory | undefined;
              const config = catKey ? DISTRACTION_CATEGORIES[catKey] : null;

              return (
                <View key={cat} style={styles.radarItem}>
                  <View style={styles.radarLabel}>
                    <Text style={{ fontSize: fs(16, fontScale) }}>{config?.emoji || '❓'}</Text>
                    <Text style={{ fontSize: fs(12, fontScale), fontWeight: '600', color: colors.text.primary, marginLeft: 8, flex: 1 }}>{cat}</Text>
                    <Text style={{ fontSize: fs(12, fontScale), fontWeight: '700', color: colors.danger.text }}>{formatMinutes(mins)}</Text>
                  </View>
                  <View style={styles.radarBarBg}>
                    <View
                      style={[
                        styles.radarBarFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: config?.color || colors.danger.DEFAULT,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* ══ RECENT ACTIVITY ══ */}
        {entries.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>🕐 Lo último que anotaste</Text>
            {entries.slice(0, 6).map((entry) => (
              <View key={entry.id} style={styles.activityItem}>
                <View style={[
                  styles.activityDot,
                  { backgroundColor: entry.type === 'focus' ? colors.success.DEFAULT : colors.danger.DEFAULT },
                ]} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: fs(12, fontScale), fontWeight: '600', color: colors.text.primary }}>
                    {entry.type === 'focus' ? '🎯' : '💀'} {entry.category}
                  </Text>
                  {entry.note ? (
                    <Text style={{ fontSize: fs(12, fontScale), color: colors.text.secondary }}>{entry.note}</Text>
                  ) : null}
                </View>
                <Text style={{
                  fontSize: fs(12, fontScale),
                  fontWeight: '700',
                  color: entry.type === 'focus' ? colors.success.text : colors.danger.text,
                }}>
                  {entry.type === 'focus' ? '+' : '-'}{formatMinutes(entry.durationMinutes)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* ══ TIP ══ */}
        <View style={[styles.card, { backgroundColor: colors.warning.soft, borderColor: colors.warning.DEFAULT }]}>
          <Text style={{ fontSize: fs(13, fontScale), fontWeight: '600', color: colors.danger.text }}>
            💡 Insight
          </Text>
          <Text style={{ fontSize: fs(12, fontScale), color: colors.danger.text, marginTop: 4, lineHeight: fs(17, fontScale) }}>
            {score === null
              ? 'Usa el Modo Enfoque para registrar tu primera sesión y ver tu puntuación.'
              : score >= 70
              ? 'Estás en la zona. Cada sesión de enfoque te acerca a tu mejor versión.'
              : stats.lostTime > stats.focusTime
              ? `"${stats.topDistraction}" te está costando más tiempo del que crees. Intenta bloquearlo 1 hora.`
              : 'Registra más sesiones de enfoque para subir tu score. ¡Cada minuto cuenta!'}
          </Text>
        </View>
      </ScrollView>

      {/* ══════ DISTRACTION MODAL ══════ */}
      <Modal visible={showDistractionModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🚨 Anotar una distracción</Text>
              <TouchableOpacity onPress={() => setShowDistractionModal(false)} accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.closeBtn}>
                <Text style={{ fontSize: fs(20, fontScale), color: colors.text.secondary }}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>¿Qué te distrajo?</Text>
            <View style={styles.catGrid}>
              {(Object.keys(DISTRACTION_CATEGORIES) as DistractionCategory[]).map((key) => {
                const cat = DISTRACTION_CATEGORIES[key];
                const selected = selectedDistractionCat === key;
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => setSelectedDistractionCat(key)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[
                      styles.catChip,
                      {
                        backgroundColor: selected ? cat.color : colors.bg.surface2,
                        borderColor: selected ? cat.color : colors.bg.surface3,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: fs(18, fontScale) }}>{cat.emoji}</Text>
                    <Text style={{
                      fontSize: fs(12, fontScale),
                      fontWeight: '600',
                      color: selected ? colors.text.primary : cat.color,
                      marginTop: 2,
                    }}>
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>¿Cuánto tiempo perdiste?</Text>
            <View style={styles.timePresets}>
              {TIME_PRESETS.map((t) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => setDistractionMinutes(t)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: distractionMinutes === t }}
                  style={[
                    styles.timeChip,
                    distractionMinutes === t && { backgroundColor: colors.danger.soft, borderColor: colors.danger.DEFAULT },
                  ]}
                >
                  <Text style={[
                    styles.timeChipText,
                    distractionMinutes === t && { color: colors.danger.text },
                  ]}>
                    {formatMinutes(t)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>Nota (opcional)</Text>
            <TextInput
              value={distractionNote}
              onChangeText={setDistractionNote}
              placeholder="Ej: Scrolleando Instagram..."
              accessibilityLabel="Nota sobre la distracción (opcional)"
              placeholderTextColor={colors.text.secondary}
              style={styles.noteInput}
            />

            <TouchableOpacity onPress={submitDistraction} style={styles.submitBtn} activeOpacity={0.8} accessibilityRole="button">
              <Text style={styles.submitBtnText}>
                💀 Registrar -{formatMinutes(distractionMinutes)}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ══════ FOCUS CATEGORY PICKER ══════ */}
      <Modal visible={showFocusPicker} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🧠 ¿En qué te vas a enfocar?</Text>
              <TouchableOpacity onPress={() => setShowFocusPicker(false)} accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.closeBtn}>
                <Text style={{ fontSize: fs(20, fontScale), color: colors.text.secondary }}>✕</Text>
              </TouchableOpacity>
            </View>
            {FOCUS_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.label}
                onPress={() => {
                  setFocusCategory(cat.label);
                  setShowFocusPicker(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: focusCategory === cat.label }}
                accessibilityLabel={cat.label}
                style={[
                  styles.focusPickItem,
                  focusCategory === cat.label && { backgroundColor: colors.brand.primarySoft },
                ]}
              >
                <Text style={{ fontSize: fs(22, fontScale) }}>{cat.emoji}</Text>
                <Text style={{ fontSize: fs(14, fontScale), fontWeight: '600', color: colors.text.primary, marginLeft: 12 }}>
                  {cat.label}
                </Text>
                {focusCategory === cat.label && (
                  <Text style={{ marginLeft: 'auto', color: colors.brand.primary, fontWeight: '700' }}>✓</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      {/* ══════ HISTORY MODAL ══════ */}
      <Modal visible={showHistory} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>📋 Historial</Text>
              <TouchableOpacity onPress={() => setShowHistory(false)} accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.closeBtn}>
                <Text style={{ fontSize: fs(20, fontScale), color: colors.text.secondary }}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 400 }}>
              {entries.length === 0 ? (
                <Text style={{ textAlign: 'center', color: colors.text.secondary, marginVertical: 30, fontSize: fs(13, fontScale) }}>
                  No hay registros en este período
                </Text>
              ) : (
                entries.map((entry) => (
                  <View key={entry.id} style={styles.historyItem}>
                    <View style={[
                      styles.historyDot,
                      { backgroundColor: entry.type === 'focus' ? colors.success.DEFAULT : colors.danger.DEFAULT },
                    ]} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: fs(13, fontScale), fontWeight: '600', color: colors.text.primary }}>
                        {entry.type === 'focus' ? '🎯 Enfoque' : '💀 Distracción'}: {entry.category}
                      </Text>
                      <Text style={{ fontSize: fs(12, fontScale), color: colors.text.secondary }}>
                        {new Date(entry.timestamp).toLocaleString('es', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: 'numeric',
                          month: 'short',
                        })}
                        {entry.note ? ` — ${entry.note}` : ''}
                      </Text>
                    </View>
                    <Text style={{
                      fontSize: fs(13, fontScale),
                      fontWeight: '700',
                      color: entry.type === 'focus' ? colors.success.text : colors.danger.text,
                    }}>
                      {entry.type === 'focus' ? '+' : '-'}{formatMinutes(entry.durationMinutes)}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>

            {entries.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  Alert.alert(
                    'Borrar historial',
                    '¿Estás seguro? Se borrarán todos los registros.',
                    [
                      { text: 'Cancelar', style: 'cancel' },
                      {
                        text: 'Borrar',
                        style: 'destructive',
                        onPress: () => {
                          clearHistory();
                          setShowHistory(false);
                        },
                      },
                    ]
                  );
                }}
                accessibilityRole="button"
                accessibilityLabel="Borrar todo el historial"
                style={styles.clearBtn}
              >
                <Text style={styles.clearBtnText}>🗑️ Borrar todo el historial</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ══════ STYLES ══════
const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.base },
  header: {
    backgroundColor: colors.bg.surface1,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg.surface3
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerSub: { fontSize: 13, color: colors.text.secondary, marginTop: 2 },
  historyBtn: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: colors.bg.surface2,
    alignItems: 'center', justifyContent: 'center',
  },
  rangeTabs: {
    flexDirection: 'row',
    marginTop: 10,
    backgroundColor: colors.bg.surface2,
    borderRadius: 10,
    padding: 3,
  },
  rangeTab: { flex: 1, minHeight: 44, justifyContent: 'center', borderRadius: 8, alignItems: 'center' },
  rangeTabActive: { backgroundColor: colors.bg.surface1 },
  rangeTabText: { fontSize: 12, fontWeight: '600', color: colors.text.secondary },
  rangeTabTextActive: { color: colors.warning.text },

  scroll: { flex: 1 },

  // Card
  card: {
    backgroundColor: colors.bg.surface1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.bg.surface3,
  },

  // Score
  scoreBadge: {
    width: 80, height: 80, borderRadius: 40,
    alignItems: 'center', justifyContent: 'center',
  },
  scoreText: { fontSize: 32, fontWeight: '900' },

  miniStatsRow: { flexDirection: 'row', gap: 10, marginTop: 14, width: '100%' },
  miniStat: { flex: 1, borderRadius: 10, padding: 10, alignItems: 'center' },
  miniStatValue: { fontSize: 14, fontWeight: '800', marginTop: 3 },
  miniStatLabel: { fontSize: 12, color: colors.text.secondary, marginTop: 1 },

  // Section
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.text.primary, marginBottom: 10 },

  // Focus timer
  focusCatBtn: {
    minHeight: 48, justifyContent: 'center',
    paddingHorizontal: 14, paddingVertical: 6,
    backgroundColor: colors.brand.primarySoft, borderRadius: 20, marginBottom: 12,
  },
  timerCircle: {
    width: 120, height: 120, borderRadius: 60,
    borderWidth: 2, alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
  },
  timerText: { fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },

  closeBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  startBtn: {
    minHeight: 48, justifyContent: 'center',
    backgroundColor: colors.brand.primary,
    paddingHorizontal: 30, paddingVertical: 12,
    borderRadius: 12,
  },
  startBtnText: { color: colors.text.primary, fontWeight: '700', fontSize: 14 },

  timerActions: { flexDirection: 'row', gap: 10 },
  stopBtn: {
    minHeight: 48, justifyContent: 'center',
    backgroundColor: colors.success.DEFAULT,
    paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12,
  },
  stopBtnText: { color: colors.text.primary, fontWeight: '700', fontSize: 14 },
  cancelBtn: {
    minHeight: 48, justifyContent: 'center',
    backgroundColor: colors.bg.surface2,
    paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12,
  },
  cancelBtnText: { color: colors.text.secondary, fontWeight: '600', fontSize: 13 },

  // Distraction button
  distractionBtn: {
    minHeight: 56,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.danger.soft, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: colors.danger.DEFAULT, marginBottom: 10,
  },
  distractionBtnTitle: { fontSize: 13, fontWeight: '700', color: colors.danger.text },
  distractionBtnSub: { fontSize: 12, color: colors.danger.text, marginTop: 1 },

  // Radar
  radarItem: { marginBottom: 10 },
  radarLabel: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  radarBarBg: {
    height: 6, borderRadius: 3, backgroundColor: colors.bg.surface3,
    overflow: 'hidden',
  },
  radarBarFill: { height: 6, borderRadius: 3 },

  // Activity
  activityItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.bg.surface3,
  },
  activityDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },

  // Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.bg.surface1,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 18, paddingBottom: 30,
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 16,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: colors.text.primary },
  modalLabel: { fontSize: 12, fontWeight: '600', color: colors.text.secondary, marginBottom: 8, marginTop: 4 },

  // Category grid
  catGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10,
  },
  catChip: {
    width: '30%', minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingVertical: 10,
    borderRadius: 12, borderWidth: 1,
  },

  // Time presets
  timePresets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  timeChip: {
    minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1, borderColor: colors.bg.surface3, backgroundColor: colors.bg.surface2,
  },
  timeChipText: { fontSize: 12, fontWeight: '600', color: colors.text.primary },

  // Note input
  noteInput: {
    borderWidth: 1, borderColor: colors.bg.surface3, borderRadius: 10,
    minHeight: 48, padding: 10, fontSize: 15, color: colors.text.primary, marginBottom: 14,
    backgroundColor: colors.bg.surface2,
  },

  // Submit
  submitBtn: {
    backgroundColor: colors.danger.DEFAULT, borderRadius: 12,
    minHeight: 48, justifyContent: 'center', paddingVertical: 13, alignItems: 'center',
  },
  submitBtnText: { color: colors.text.primary, fontWeight: '700', fontSize: 14 },

  // Focus category picker
  focusPickItem: {
    flexDirection: 'row', alignItems: 'center', minHeight: 48,
    paddingVertical: 12, paddingHorizontal: 12,
    borderRadius: 10, marginBottom: 4,
  },

  // History
  historyItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.bg.surface3,
  },
  historyDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  clearBtn: {
    marginTop: 12, minHeight: 48, justifyContent: 'center', paddingVertical: 10, alignItems: 'center',
    borderRadius: 10, backgroundColor: colors.danger.soft,
  },
  clearBtnText: { fontSize: 12, fontWeight: '600', color: colors.danger.text },
});
