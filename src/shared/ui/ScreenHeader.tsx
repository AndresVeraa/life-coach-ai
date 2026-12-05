import React, { ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';

interface ScreenHeaderProps {
  title: string;
  /** Línea pequeña sobre el título (saludo, fecha) */
  eyebrow?: string;
  subtitle?: string;
  /** Ranura derecha: acciones de icono, reloj, etc. */
  right?: ReactNode;
  /** Fondo de la cabecera; por defecto bg.base */
  backgroundColor?: string;
  /** Color del título; por defecto text.primary */
  titleColor?: string;
  subtitleColor?: string;
  children?: ReactNode;
}

/**
 * Cabecera común de pantalla (spec UX A6): respeta la safe area con insets.top + 12,
 * título h2 en una línea y ranura derecha. Sustituye los paddingTop fijos.
 */
export const ScreenHeader = ({
  title,
  eyebrow,
  subtitle,
  right,
  backgroundColor,
  titleColor,
  subtitleColor,
  children,
}: ScreenHeaderProps) => {
  const insets = useSafeAreaInsets();
  const { colors, typography } = useTheme();

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + 12, backgroundColor: backgroundColor ?? colors.bg.base },
      ]}
    >
      <View style={styles.row}>
        <View style={styles.titles}>
          {eyebrow ? (
            <Text style={[typography.caption, { color: subtitleColor ?? colors.text.secondary }]} numberOfLines={1}>
              {eyebrow}
            </Text>
          ) : null}
          <Text
            style={[typography.h2, { color: titleColor ?? colors.text.primary }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            accessibilityRole="header"
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={[typography.caption, { color: subtitleColor ?? colors.text.secondary }]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  titles: { flex: 1, marginRight: 8 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
