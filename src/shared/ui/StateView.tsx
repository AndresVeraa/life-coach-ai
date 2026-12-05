import React from 'react';
import { View, Text, ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';

export type StateVariant = 'loading' | 'empty' | 'error' | 'offline';

interface StateViewProps {
  variant: StateVariant;
  title?: string;
  message?: string;
  /** Emoji o icono simple */
  icon?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Compacto para usar dentro de tarjetas o burbujas */
  compact?: boolean;
}

const DEFAULTS: Record<StateVariant, { icon: string; title: string; message?: string }> = {
  loading: { icon: '', title: 'Cargando…' },
  empty: { icon: '🌱', title: 'Aún no hay nada aquí' },
  error: { icon: '⚠️', title: 'Algo salió mal', message: 'Revisa tu conexión e inténtalo de nuevo.' },
  offline: { icon: '📡', title: 'Sin conexión', message: 'Guardamos tus cambios y los sincronizamos al volver.' },
};

/** Estados de carga, vacío, error y sin conexión (spec UX sección 5 / A5). */
export const StateView = ({ variant, title, message, icon, actionLabel, onAction, compact }: StateViewProps) => {
  const { colors, typography } = useTheme();
  const d = DEFAULTS[variant];
  const titleColor = variant === 'error' ? colors.danger.text : colors.text.primary;

  return (
    <View
      style={[styles.container, compact && styles.compact]}
      accessibilityLiveRegion="polite"
      accessibilityRole={variant === 'error' ? 'alert' : undefined}
    >
      {variant === 'loading' ? (
        <ActivityIndicator size={compact ? 'small' : 'large'} color={colors.brand.primary} />
      ) : (icon ?? d.icon) ? (
        <Text style={[styles.icon, compact && styles.iconCompact]} accessibilityElementsHidden importantForAccessibility="no">
          {icon ?? d.icon}
        </Text>
      ) : null}
      <Text style={[compact ? typography.bodyStrong : typography.h3, styles.center, { color: titleColor }]}>
        {title ?? d.title}
      </Text>
      {(message ?? d.message) ? (
        <Text style={[typography.body, styles.center, { color: colors.text.secondary, marginTop: 4 }]}>
          {message ?? d.message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.brand.primary, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={[typography.bodyStrong, { color: colors.on.brand }]} numberOfLines={1}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 4 },
  compact: { flex: 0, padding: 12 },
  icon: { fontSize: 40, marginBottom: 8 },
  iconCompact: { fontSize: 24, marginBottom: 4 },
  center: { textAlign: 'center' },
  button: { marginTop: 16, minHeight: 48, paddingHorizontal: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
});
