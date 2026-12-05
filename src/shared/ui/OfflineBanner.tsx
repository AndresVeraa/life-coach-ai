import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import type { ColorPalette } from '@/theme/tokens';
import { useConnectivityStore, watchConnectivity } from '@/shared/network/connectivity.store';

/**
 * Banda "sin conexión" (especificación 1.2, A7; criterios R27-R33).
 * Envuelve la app autenticada: la banda va bajo la barra de estado y empuja
 * el contenido (no lo tapa). Mientras se ve, las pantallas reciben un inset
 * superior de 0 porque la banda ya cubre la barra de estado.
 * No se monta en inicio de sesión ni registro (R30).
 */
export const OfflineBannerLayout = ({ children }: { children: React.ReactNode }) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const phase = useConnectivityStore((s) => s.phase);
  const [sheetVisible, setSheetVisible] = useState(false);

  useEffect(() => watchConnectivity(), []);
  useEffect(() => {
    if (phase !== 'offline') setSheetVisible(false);
  }, [phase]);

  const visible = phase !== 'online';
  const childInsets = useMemo(() => (visible ? { ...insets, top: 0 } : insets), [visible, insets]);

  const offline = phase === 'offline';
  const label = offline
    ? width < 360
      ? 'Sin conexión: guardado en el teléfono.'
      : 'Sin conexión: tus cambios se guardan en este teléfono.'
    : 'Conectado. Sincronizando…';

  return (
    <View style={styles.root}>
      {visible && (
        <View style={[styles.bannerWrap, offline ? styles.offlineBg : styles.onlineBg, { paddingTop: insets.top }]}>
          <Pressable
            onPress={offline ? () => setSheetVisible(true) : undefined}
            disabled={!offline}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            accessibilityLabel={label}
            accessibilityHint={offline ? 'Toca para ver qué significa' : undefined}
            style={styles.banner}
          >
            <Text style={[styles.text, { color: offline ? colors.warning.text : colors.success.text }]} numberOfLines={1}>
              {offline ? '📡 ' : '✓ '}
              {label}
            </Text>
          </Pressable>
        </View>
      )}

      <SafeAreaInsetsContext.Provider value={childInsets}>
        <View style={styles.root}>{children}</View>
      </SafeAreaInsetsContext.Provider>

      <Modal visible={sheetVisible} transparent animationType="slide" onRequestClose={() => setSheetVisible(false)}>
        <Pressable style={styles.backdrop} onPress={() => setSheetVisible(false)} accessibilityLabel="Cerrar" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Estás sin conexión</Text>
          <Text style={styles.sheetBody}>
            Puedes seguir usando la app: tus hábitos, tareas, sueño y horario se guardan en este teléfono y se
            sincronizan solos con tu cuenta cuando vuelva la conexión.
          </Text>
          <Text style={styles.sheetBody}>El Coach necesita conexión, así que no podrás escribirle hasta entonces.</Text>
          <Pressable
            onPress={() => setSheetVisible(false)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.sheetButton, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.sheetButtonText}>Entendido</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
};

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    root: { flex: 1 },
    bannerWrap: {},
    offlineBg: { backgroundColor: colors.warning.soft },
    onlineBg: { backgroundColor: colors.success.soft },
    banner: { height: 32, justifyContent: 'center', paddingHorizontal: 16 },
    text: { fontSize: 13, fontWeight: '600' },
    backdrop: { flex: 1, backgroundColor: colors.bg.overlay },
    sheet: {
      backgroundColor: colors.bg.surface1,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingHorizontal: 20,
      paddingTop: 12,
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border.strong,
      marginBottom: 16,
    },
    sheetTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
    sheetBody: { fontSize: 15, lineHeight: 22, color: colors.text.secondary, marginTop: 8 },
    sheetButton: {
      minHeight: 48,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 16,
      backgroundColor: colors.brand.primary,
    },
    sheetButtonText: { fontSize: 15, fontWeight: '700', color: colors.on.brand },
  });
