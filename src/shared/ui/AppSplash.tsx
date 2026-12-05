import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';

interface AppSplashProps {
  /** Si se pasa, a los 4 s aparece "Reintentar" */
  onRetry?: () => void;
  /** Si se pasa, a los 10 s aparece "Seguir sin conexión" */
  onContinueOffline?: () => void;
}

/** Splash único de arranque (spec UX B3): marca + "Preparando tu día…", con reintento si tarda. */
export const AppSplash = ({ onRetry, onContinueOffline }: AppSplashProps) => {
  const { colors, typography } = useTheme();
  const [slow, setSlow] = useState(false);
  const [verySlow, setVerySlow] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setSlow(true), 4000);
    const t2 = setTimeout(() => setVerySlow(true), 10000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.base }]} accessibilityLiveRegion="polite">
      <View style={[styles.logo, { backgroundColor: colors.brand.primary }]}>
        <Text style={[typography.h2, { color: colors.on.brand }]} accessibilityElementsHidden importantForAccessibility="no">
          LC
        </Text>
      </View>
      <Text style={[typography.h3, { color: colors.text.primary, marginTop: 16 }]}>Life Coach AI</Text>
      <Text style={[typography.body, { color: colors.text.secondary, marginTop: 4 }]}>Preparando tu día…</Text>
      <ActivityIndicator size="small" color={colors.brand.primary} style={{ marginTop: 16 }} />
      {slow && (
        <View style={styles.slow}>
          <Text style={[typography.caption, { color: colors.text.secondary, textAlign: 'center' }]}>
            Esto está tardando más de lo normal.
          </Text>
          {onRetry && (
            <Pressable
              onPress={onRetry}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, { borderColor: colors.brand.primary, opacity: pressed ? 0.8 : 1 }]}
            >
              <Text style={[typography.bodyStrong, { color: colors.brand.primary }]}>Reintentar</Text>
            </Pressable>
          )}
          {verySlow && onContinueOffline && (
            <Pressable
              onPress={onContinueOffline}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, { borderColor: colors.border.strong, opacity: pressed ? 0.8 : 1 }]}
            >
              <Text style={[typography.bodyStrong, { color: colors.text.primary }]}>Seguir sin conexión</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
};

/** Pantalla de error de arranque con el tema (sustituye los colores fijos de App.tsx). */
export const AppErrorView = ({
  title,
  message,
  hint,
  onRetry,
}: {
  title: string;
  message?: string | null;
  hint?: string;
  onRetry?: () => void;
}) => {
  const { colors, typography } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.bg.base, padding: 24 }]} accessibilityRole="alert">
      <Text style={styles.icon} accessibilityElementsHidden importantForAccessibility="no">⚠️</Text>
      <Text style={[typography.h3, { color: colors.danger.text, textAlign: 'center' }]}>{title}</Text>
      {message ? (
        <Text
          style={[
            typography.caption,
            styles.message,
            { color: colors.text.primary, backgroundColor: colors.danger.soft },
          ]}
        >
          {message}
        </Text>
      ) : null}
      {hint ? (
        <Text style={[typography.body, { color: colors.text.secondary, textAlign: 'center' }]}>{hint}</Text>
      ) : null}
      {onRetry && (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, { borderColor: colors.brand.primary, opacity: pressed ? 0.8 : 1 }]}
        >
          <Text style={[typography.bodyStrong, { color: colors.brand.primary }]}>Reintentar</Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 72, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  slow: { marginTop: 24, alignItems: 'center', paddingHorizontal: 32 },
  button: {
    marginTop: 12,
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 48, marginBottom: 12 },
  message: { fontFamily: 'monospace', padding: 12, borderRadius: 8, marginVertical: 12, textAlign: 'center' },
});
