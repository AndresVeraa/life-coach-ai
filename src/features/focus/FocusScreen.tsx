/**
 * Modo Atención Plena — esqueleto de la fase 2.
 * Ya recibe la actividad (FocusTarget) desde "Enfocarme" y oculta las pestañas;
 * el temporizador, la respiración y el guardado de minutos llegan en la fase 3.
 */
import React from 'react';
import { View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, Button } from '@/shared/ui';
import { CONCEPTS } from '@/shared/copy/vocabulary';
import type { RootStackParamList } from './focus.types';

export function FocusScreen() {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Focus'>>();

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.bg.base,
        paddingTop: insets.top + spacing.xl,
        paddingBottom: insets.bottom + spacing.lg,
        paddingHorizontal: spacing.xl,
        justifyContent: 'space-between',
      }}
    >
      <View style={{ gap: spacing.sm }}>
        {params.goalTitle ? (
          <AppText variant="captionMedium" tone="brand">
            {CONCEPTS.meta.singular}: {params.goalTitle}
          </AppText>
        ) : null}
        <AppText variant="h2" accessibilityRole="header">
          {params.title}
        </AppText>
      </View>
      <AppText variant="body" tone="secondary" align="center">
        La sesión de atención plena con temporizador llega en la próxima actualización.
      </AppText>
      <Button label="Volver" variant="secondary" size="lg" fullWidth onPress={() => navigation.goBack()} />
    </View>
  );
}
