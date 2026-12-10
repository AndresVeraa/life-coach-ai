import React, { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';
import { UI_ICONS } from './icons';

interface Props {
  /** Título de la pestaña ("Jueves, 10 dic", "Metas") */
  title: string;
  /** Línea de estado bajo el título ("2 de 4 listos hoy") */
  subtitle?: string;
  /** Acciones a la derecha, antes del perfil (botones de 48 px) */
  right?: ReactNode;
  /** Botón de perfil: lleva a Yo */
  onProfile?: () => void;
}

/**
 * Cabecera común de las pestañas: una línea con título y estado, acciones de
 * 48 px y el acceso al perfil. Respeta la zona segura superior.
 */
export function AppHeader({ title, subtitle, right, onProfile }: Props) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top + spacing.md,
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.sm,
        backgroundColor: colors.bg.base,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
      }}
    >
      <View style={{ flex: 1 }}>
        <AppText variant="h2" accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right}
      {onProfile ? (
        <Pressable
          onPress={onProfile}
          accessibilityRole="button"
          accessibilityLabel="Ir a Yo: perfil y ajustes"
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name={UI_ICONS.profile} size={32} color={colors.text.secondary} />
        </Pressable>
      ) : null}
    </View>
  );
}
