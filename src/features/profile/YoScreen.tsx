import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, ThemeMode } from '@/theme/ThemeContext';
import type { ColorPalette } from '@/theme/tokens';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { cloudSync } from '@/services/sync/cloudSync';
import { AppHeader } from '@/shared/ui/AppHeader';
import { isUsageStatsAvailable } from '@/services/deviceUsage/DeviceUsageModule';
import { FONT_SCALES, FONT_SCALE_LABELS, type FontScaleLevel } from '@/theme/fontScale';
import { useToday } from '@/shared/hooks/useToday';
import { useAuditStore } from '@/features/audit/audit.store';
import { useGoalsStore } from '@/features/goals/goals.store';
import { useHealthStore } from '@/features/health/health.store';
import { usePreferencesStore } from './preferences.store';
import { focusLabel, weekSummary } from './yoSummary';

export type YoStackParamList = {
  YoHome: undefined;
  Profile: undefined;
  Health: undefined;
  Analytics: undefined;
  Audit: undefined;
};

/** Pantallas alcanzables desde Yo fuera de su pila (navigate sube hasta ellas) */
type RootReachable = { UniversitySchedule: undefined; MetasTab: undefined };

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];
type IconName = IoniconName;

const initialsOf = (name?: string | null, email?: string | null) => {
  const source = (name || email || '?').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
};

/**
 * Pantalla "Yo" (fase 6): cuenta, resumen real de la semana, bienestar,
 * Universidad (solo en Modo Estudiante), preferencias accesibles y cierre de sesión.
 */
export const YoScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<YoStackParamList & RootReachable>>();
  const { colors, typography, mode, setMode, fontScaleLevel, setFontScaleLevel } = useTheme();
  const stackStats = fontScaleLevel !== 'normal';
  const today = useToday().key;
  const studentMode = usePreferencesStore((st) => st.studentMode);
  const setStudentMode = usePreferencesStore((st) => st.setStudentMode);
  const entries = useAuditStore((st) => st.entries);
  const steps = useGoalsStore((st) => st.steps);
  const sleepRecords = useHealthStore((st) => st.sleepRecords);
  const wakeTime = useHealthStore((st) => st.targetWakeTime);
  const bedTime = useHealthStore((st) => st.targetBedTime);
  const summary = useMemo(
    () => weekSummary({ today, entries, steps, sleepRecords }),
    [today, entries, steps, sleepRecords]
  );
  const { user, logout, isLoading } = useAuth();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [checking, setChecking] = useState(false);
  const [pendingWarning, setPendingWarning] = useState(false);

  const openLogoutSheet = async () => {
    setChecking(true);
    try {
      // Intentar respaldar antes; si algo no sube (sin conexión), avisar en la hoja
      await cloudSync.flush();
      const pending = await cloudSync.pendingKeys();
      setPendingWarning(pending.length > 0);
    } finally {
      setChecking(false);
      setSheetVisible(true);
    }
  };

  const confirmLogout = async () => {
    setSheetVisible(false);
    await logout();
  };

  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <View style={styles.screen}>
      <AppHeader title="Yo" subtitle="Tu semana, tu bienestar y tus ajustes" />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        {/* 1. Tarjeta de cuenta */}
        <Pressable
          onPress={() => navigation.navigate('Profile')}
          accessibilityRole="button"
          accessibilityLabel="Editar perfil"
          style={({ pressed }) => [styles.accountCard, pressed && styles.pressed]}
        >
          <View style={styles.avatar}>
            <Text style={[typography.h3, { color: colors.on.brand }]}>{initialsOf(user?.name, user?.email)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[typography.bodyStrong, { color: colors.text.primary }]} numberOfLines={1}>
              {user?.name || 'Tu nombre'}
            </Text>
            <Text style={[typography.caption, { color: colors.text.secondary }]} numberOfLines={1}>
              {user?.email}
            </Text>
            <Text style={[typography.label, { color: colors.brand.primary, marginTop: 4 }]}>Editar perfil</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.text.tertiary} />
        </Pressable>

        {/* 2. Resumen real de la semana */}
        <View style={{ marginTop: 20, paddingHorizontal: 16 }}>
          <Text style={[typography.overline, { color: colors.text.secondary, marginBottom: 8 }]} accessibilityRole="header">
            Esta semana
          </Text>
          {/* Con letra grande, una tarjeta por fila: nada se corta */}
          <View style={{ flexDirection: stackStats ? 'column' : 'row', gap: 8 }}>
            <StatCard
              icon="timer-outline"
              value={String(summary.focusMinutes)}
              label={summary.focusMinutes === 1 ? 'Minuto enfocado' : 'Minutos enfocados'}
              a11yValue={focusLabel(summary.focusMinutes)}
              stacked={stackStats}
              onPress={() => navigation.navigate('Audit')}
              colors={colors}
            />
            <StatCard
              icon="footsteps-outline"
              value={String(summary.stepsDone)}
              label={summary.stepsDone === 1 ? 'Paso logrado' : 'Pasos logrados'}
              stacked={stackStats}
              onPress={() => navigation.navigate('MetasTab')}
              colors={colors}
            />
            <StatCard
              icon="moon-outline"
              value={summary.sleepAvgHours === null ? '—' : `${summary.sleepAvgHours.toFixed(1).replace('.', ',')} h`}
              label="Promedio de sueño"
              stacked={stackStats}
              a11yValue={
                summary.sleepAvgHours === null
                  ? 'sin registros'
                  : `${summary.sleepAvgHours.toFixed(1).replace('.', ',')} horas en ${summary.sleepNights} ${summary.sleepNights === 1 ? 'noche' : 'noches'}`
              }
              onPress={() => navigation.navigate('Health')}
              colors={colors}
            />
          </View>
        </View>

        {/* 3. Mi bienestar */}
        <Section title="Mi bienestar" colors={colors}>
          <Row icon="pulse-outline" title="Índice de atención" subtitle="Tu enfoque y lo que te distrae" onPress={() => navigation.navigate('Audit')} colors={colors} />
          <Row
            icon="moon-outline"
            title="Descanso y sueño"
            subtitle={`Despiertas ${wakeTime} · Duermes ${bedTime}`}
            onPress={() => navigation.navigate('Health')}
            colors={colors}
            isLast={!isUsageStatsAvailable()}
          />
          {/* Solo si el build trae el módulo nativo de uso (si no, no hay datos reales) */}
          {isUsageStatsAvailable() && (
            <Row icon="phone-portrait-outline" title="Tiempo de pantalla" subtitle="Cuánto usas el teléfono" onPress={() => navigation.navigate('Analytics')} colors={colors} isLast />
          )}
        </Section>

        {/* 4. Universidad (Modo Estudiante) */}
        {studentMode && (
          <Section title="Universidad" colors={colors}>
            <Row icon="school-outline" title="Horario y materias" subtitle="Clases, exámenes y estudio" onPress={() => navigation.navigate('UniversitySchedule')} colors={colors} isLast />
          </Section>
        )}

        {/* 5. Preferencias */}
        <Section title="Preferencias" colors={colors}>
          <Pressable
            onPress={() => setStudentMode(!studentMode)}
            accessibilityRole="switch"
            accessibilityState={{ checked: studentMode }}
            accessibilityLabel="Modo Estudiante"
            accessibilityHint="Muestra Universidad aquí y los avisos de exámenes en Hoy"
            style={({ pressed }) => [styles.switchRow, pressed && { backgroundColor: colors.bg.surface2 }]}
          >
            <Ionicons name="school-outline" size={24} color={colors.text.secondary} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[typography.body, { color: colors.text.primary }]}>Modo Estudiante</Text>
              <Text style={[typography.caption, { color: colors.text.secondary }]}>
                {studentMode ? 'Activado: ves Universidad y los avisos de exámenes' : 'Desactivado: sin Universidad ni avisos académicos'}
              </Text>
            </View>
            <Switch
              value={studentMode}
              onValueChange={setStudentMode}
              trackColor={{ false: colors.border.strong, true: colors.brand.primary }}
              thumbColor={colors.bg.surface1}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          </Pressable>

          <View style={[styles.settingBlock, { borderTopWidth: 1, borderTopColor: colors.border.subtle }]}>
            <View style={styles.rowTitleLine}>
              <Ionicons name="text-outline" size={24} color={colors.text.secondary} />
              <Text style={[typography.body, { color: colors.text.primary, marginLeft: 12 }]}>Tamaño de letra</Text>
            </View>
            <FontSizePicker value={fontScaleLevel} onChange={setFontScaleLevel} colors={colors} />
          </View>

          <View style={[styles.settingBlock, { borderTopWidth: 1, borderTopColor: colors.border.subtle }]}>
            <View style={styles.rowTitleLine}>
              <Ionicons name="contrast-outline" size={24} color={colors.text.secondary} />
              <Text style={[typography.body, { color: colors.text.primary, marginLeft: 12 }]}>Apariencia</Text>
            </View>
            <SegmentedControl value={mode} onChange={setMode} colors={colors} />
          </View>
        </Section>

        {/* 6. Cerrar sesión */}
        <View style={styles.section}>
          <View style={styles.card}>
            <Pressable
              onPress={openLogoutSheet}
              disabled={checking || isLoading}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Ionicons name="log-out-outline" size={24} color={colors.danger.text} />
              <Text style={[typography.body, { color: colors.danger.text, marginLeft: 12, flex: 1 }]}>Cerrar sesión</Text>
              {(checking || isLoading) && <ActivityIndicator size="small" color={colors.danger.text} />}
            </Pressable>
          </View>
        </View>

        {/* 7. Pie */}
        <Text style={[typography.caption, styles.footer, { color: colors.text.tertiary }]}>Life Coach AI v{version}</Text>
      </ScrollView>

      {/* Hoja de confirmación (no Alert) */}
      <Modal visible={sheetVisible} transparent animationType="slide" onRequestClose={() => setSheetVisible(false)}>
        <Pressable style={styles.backdrop} onPress={() => setSheetVisible(false)} accessibilityLabel="Cerrar" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.sheetHandle} />
          <Text style={[typography.h3, { color: colors.text.primary }]}>
            {pendingWarning ? 'Hay cambios sin respaldar' : '¿Cerrar sesión?'}
          </Text>
          <Text style={[typography.body, { color: colors.text.secondary, marginTop: 8 }]}>
            {pendingWarning
              ? 'No pudimos subir tus últimos cambios (¿sin conexión?). Si cierras sesión ahora, se perderán de este teléfono.'
              : 'Tus datos quedan respaldados en tu cuenta. Podrás volver a entrar cuando quieras.'}
          </Text>
          <Pressable
            onPress={confirmLogout}
            accessibilityRole="button"
            style={({ pressed }) => [styles.sheetButton, { backgroundColor: colors.danger.DEFAULT }, pressed && styles.pressed]}
          >
            <Text style={[typography.bodyStrong, { color: colors.on.brand }]}>
              {pendingWarning ? 'Cerrar de todos modos' : 'Cerrar sesión'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSheetVisible(false)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.sheetButton, { backgroundColor: colors.bg.surface2 }, pressed && styles.pressed]}
          >
            <Text style={[typography.bodyStrong, { color: colors.text.primary }]}>Cancelar</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
};

// ── Subcomponentes ─────────────────────────────────────────

const Section = ({ title, colors, children }: { title: string; colors: ColorPalette; children: React.ReactNode }) => {
  const { typography } = useTheme();
  return (
    <View style={{ marginTop: 20, paddingHorizontal: 16 }}>
      <Text style={[typography.overline, { color: colors.text.secondary, marginBottom: 8 }]}>{title}</Text>
      <View style={{ backgroundColor: colors.bg.surface1, borderRadius: 14, borderWidth: 1, borderColor: colors.border.subtle, overflow: 'hidden' }}>
        {children}
      </View>
    </View>
  );
};

const Row = ({
  icon,
  title,
  subtitle,
  onPress,
  colors,
  isLast,
}: {
  icon: IoniconName;
  title: string;
  subtitle?: string;
  onPress: () => void;
  colors: ColorPalette;
  isLast?: boolean;
}) => {
  const { typography } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ pressed }) => [
        { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
        !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border.subtle },
        pressed && { backgroundColor: colors.bg.surface2 },
      ]}
    >
      <Ionicons name={icon} size={24} color={colors.text.secondary} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={[typography.body, { color: colors.text.primary }]} numberOfLines={2}>{title}</Text>
        {subtitle ? (
          <Text style={[typography.caption, { color: colors.text.secondary }]} numberOfLines={2}>{subtitle}</Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.text.tertiary} />
    </Pressable>
  );
};

const StatCard = ({
  icon,
  value,
  label,
  a11yValue,
  onPress,
  colors,
  stacked,
}: {
  icon: IconName;
  value: string;
  label: string;
  a11yValue?: string;
  onPress: () => void;
  colors: ColorPalette;
  /** Una fila a todo el ancho (letra grande) en vez de una columna de tres */
  stacked?: boolean;
}) => {
  const { typography } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${a11yValue ?? value}`}
      style={({ pressed }) => ({
        flex: stacked ? undefined : 1,
        minHeight: stacked ? 64 : 104,
        padding: 12,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.border.subtle,
        backgroundColor: pressed ? colors.bg.surface2 : colors.bg.surface1,
        flexDirection: stacked ? 'row' : 'column',
        alignItems: stacked ? 'center' : 'flex-start',
        gap: stacked ? 12 : 0,
      })}
    >
      <Ionicons name={icon} size={22} color={colors.brand.primary} />
      <Text style={[typography.h3, { color: colors.text.primary, marginTop: stacked ? 0 : 6 }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[typography.caption, { color: colors.text.secondary, flexShrink: 1 }]}>{label}</Text>
    </Pressable>
  );
};

const FONT_LEVELS: FontScaleLevel[] = ['normal', 'grande', 'muy_grande'];

/** Tres botones grandes con una muestra "Aa" del tamaño real */
const FontSizePicker = ({ value, onChange, colors }: { value: FontScaleLevel; onChange: (l: FontScaleLevel) => void; colors: ColorPalette }) => {
  const { typography } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
      {FONT_LEVELS.map((level) => {
        const selected = level === value;
        return (
          <Pressable
            key={level}
            onPress={() => onChange(level)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`Tamaño de letra ${FONT_SCALE_LABELS[level]}`}
            style={{
              flex: 1,
              minHeight: 72,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 8,
              borderWidth: selected ? 2 : 1,
              borderColor: selected ? colors.brand.primary : colors.border.default,
              backgroundColor: selected ? colors.brand.primarySoft : colors.bg.surface2,
            }}
          >
            {/* La muestra no se escala con el sistema: enseña la diferencia entre opciones */}
            <Text
              allowFontScaling={false}
              style={{ fontSize: Math.round(18 * FONT_SCALES[level]), fontWeight: '700', color: selected ? colors.brand.primary : colors.text.primary }}
            >
              Aa
            </Text>
            <Text style={[typography.label, { color: selected ? colors.brand.primary : colors.text.secondary, marginTop: 2 }]} numberOfLines={1}>
              {FONT_SCALE_LABELS[level]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const MODES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

const SegmentedControl = ({ value, onChange, colors }: { value: ThemeMode; onChange: (m: ThemeMode) => void; colors: ColorPalette }) => {
  const { typography } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={{ flexDirection: 'row', marginTop: 12, backgroundColor: colors.bg.surface2, borderRadius: 10, padding: 4 }}
    >
      {MODES.map((m) => {
        const selected = m.value === value;
        return (
          <Pressable
            key={m.value}
            onPress={() => onChange(m.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`Apariencia ${m.label}`}
            style={{
              flex: 1,
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 8,
              backgroundColor: selected ? colors.bg.surface1 : 'transparent',
              borderWidth: selected ? 1 : 0,
              borderColor: colors.border.default,
            }}
          >
            <Text style={[typography.label, { color: selected ? colors.text.primary : colors.text.secondary }]} numberOfLines={1}>
              {m.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg.base },
    pressed: { opacity: 0.8 },
    accountCard: {
      marginHorizontal: 16,
      marginTop: 4,
      padding: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.bg.surface1,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border.subtle,
    },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.brand.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    section: { marginTop: 20, paddingHorizontal: 16 },
    card: {
      backgroundColor: colors.bg.surface1,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border.subtle,
      overflow: 'hidden',
    },
    row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
    settingBlock: { padding: 16 },
    switchRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
    rowTitleLine: { flexDirection: 'row', alignItems: 'center' },
    footer: { textAlign: 'center', marginTop: 24 },
    backdrop: { flex: 1, backgroundColor: colors.bg.overlay },
    sheet: {
      backgroundColor: colors.bg.surface1,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingHorizontal: 20,
      paddingTop: 12,
      maxHeight: '90%',
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border.strong,
      marginBottom: 16,
    },
    sheetButton: {
      minHeight: 48,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 12,
    },
  });
