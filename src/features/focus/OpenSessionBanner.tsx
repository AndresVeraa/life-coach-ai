import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, Button, Card, UI_ICONS } from '@/shared/ui';
import { useFocusSessionStore } from './focusSession.store';
import { useStartFocus } from './useStartFocus';

/**
 * Si quedó una sesión de enfoque abierta (por ejemplo, el sistema cerró la app
 * en segundo plano), Hoy la muestra para continuarla o guardarla.
 */
export function OpenSessionBanner() {
  const { colors, spacing } = useTheme();
  const session = useFocusSessionStore((s) => s.session);
  const startFocus = useStartFocus();
  if (!session) return null;
  return (
    <Card tone="brand">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Ionicons name={UI_ICONS.focus} size={24} color={colors.brand.primary} />
        <View style={{ flex: 1 }}>
          <AppText variant="captionMedium" tone="brand">
            Sesión de enfoque abierta
          </AppText>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {session.target.title}
          </AppText>
        </View>
      </View>
      <Button
        label="Continuar"
        icon={UI_ICONS.play}
        fullWidth
        onPress={() => startFocus(session.target)}
        style={{ marginTop: spacing.md }}
      />
    </Card>
  );
}
