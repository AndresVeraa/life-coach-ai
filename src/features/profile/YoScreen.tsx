import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Modal,
  StyleSheet,
  ActivityIndicator,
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
import { ScreenHeader } from '@/shared/ui/ScreenHeader';
import { isUsageStatsAvailable } from '@/services/deviceUsage/DeviceUsageModule';

export type YoStackParamList = {
  YoHome: undefined;
  Profile: undefined;
  Health: undefined;
  Analytics: undefined;
  Audit: undefined;
};

/** Pantallas de la pila raíz alcanzables desde Yo (navigate sube hasta ella) */
type RootReachable = { UniversitySchedule: undefined };

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const initialsOf = (name?: string | null, email?: string | null) => {
  const source = (name || email || '?').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
};

/**
 * Pantalla "Yo" (spec UX 4.1): cuenta, bienestar, universidad, apariencia y cierre de sesión.
 */
export const YoScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<YoStackParamList & RootReachable>>();
  const { colors, typography, mode, setMode } = useTheme();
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
      <ScreenHeader title="Yo" />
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

        {/* 2. Mi bienestar */}
        <Section title="Mi bienestar" colors={colors}>
          <Row icon="moon-outline" title="Salud" subtitle="Sueño y energía" onPress={() => navigation.navigate('Health')} colors={colors} />
          {/* Solo si el build trae el módulo nativo de uso (si no, no hay datos reales) */}
          {isUsageStatsAvailable() && (
            <Row icon="stats-chart-outline" title="Analítica" subtitle="Tiempo de pantalla" onPress={() => navigation.navigate('Analytics')} colors={colors} />
          )}
          <Row icon="eye-off-outline" title="Auditoría de distracciones" subtitle="Registra lo que te distrae" onPress={() => navigation.navigate('Audit')} colors={colors} isLast />
        </Section>

        {/* 3. Universidad */}
        <Section title="Universidad" colors={colors}>
          <Row icon="school-outline" title="Horario y materias" onPress={() => navigation.navigate('UniversitySchedule')} colors={colors} isLast />
        </Section>

        {/* 4. Ajustes */}
        <Section title="Ajustes" colors={colors}>
          <View style={styles.settingBlock}>
            <View style={styles.rowTitleLine}>
              <Ionicons name="contrast-outline" size={24} color={colors.text.secondary} />
              <Text style={[typography.body, { color: colors.text.primary, marginLeft: 12 }]}>Apariencia</Text>
            </View>
            <SegmentedControl value={mode} onChange={setMode} colors={colors} />
          </View>
        </Section>

        {/* 5. Cerrar sesión */}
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

        {/* 6. Pie */}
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
        <Text style={[typography.body, { color: colors.text.primary }]} numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text style={[typography.caption, { color: colors.text.secondary }]} numberOfLines={1}>{subtitle}</Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.text.tertiary} />
    </Pressable>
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
              minHeight: 44,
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
