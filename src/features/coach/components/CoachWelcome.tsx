import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, Button, UI_ICONS, type IconName } from '@/shared/ui';

/** Las 3 formas de empezar sin escribir (estado vacío del Coach) */
export const STARTERS: { icon: IconName; title: string; hint: string; message: string }[] = [
  {
    icon: 'flag-outline',
    title: 'Dividir una meta grande en pasos pequeños',
    hint: 'Y empezar hoy con el primero',
    message: 'Quiero dividir una meta grande en pasos pequeños.',
  },
  {
    icon: 'leaf-outline',
    title: 'Tengo muchas cosas hoy, ayúdame a elegir lo esencial',
    hint: 'Elegimos juntos lo más importante',
    message: 'Tengo muchas cosas hoy, ayúdame a elegir lo esencial.',
  },
  {
    icon: 'calendar-outline',
    title: 'Acomodar mis pendientes en mis horas libres',
    hint: 'Busco un hueco en tu día para cada uno',
    message: 'Ayúdame a acomodar mis pendientes en mis horas libres de hoy.',
  },
];

export function CoachWelcome({ onPick, disabled }: { onPick: (message: string) => void; disabled: boolean }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xl }}>
      <AppText variant="h3">¿En qué te ayudo hoy?</AppText>
      <AppText variant="body" tone="secondary" style={{ marginTop: spacing.xs, marginBottom: spacing.lg }}>
        Toca una opción o escríbeme con tus palabras. Puedo crear metas, pasos, rutinas y compromisos por ti.
      </AppText>
      <View style={{ gap: spacing.md }}>
        {STARTERS.map((s) => (
          <Pressable
            key={s.title}
            onPress={() => onPick(s.message)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={s.title}
            accessibilityHint={s.hint}
            accessibilityState={{ disabled }}
            style={({ pressed }) => ({
              minHeight: 76,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              padding: spacing.lg,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: colors.border.subtle,
              backgroundColor: pressed ? colors.bg.surface2 : colors.bg.surface1,
              opacity: disabled ? 0.55 : 1,
            })}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.brand.primarySoft,
              }}
            >
              <Ionicons name={s.icon} size={24} color={colors.brand.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{s.title}</AppText>
              <AppText variant="caption" tone="secondary" style={{ marginTop: 2 }}>
                {s.hint}
              </AppText>
            </View>
            <Ionicons name={UI_ICONS.next} size={20} color={colors.text.tertiary} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Sin internet: mensaje tranquilo y accesos a lo que sí funciona */
export function CoachOffline({ onToday, onGoals }: { onToday: () => void; onGoals: () => void }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        margin: spacing.md,
        padding: spacing.lg,
        borderRadius: radius.lg,
        backgroundColor: colors.bg.surface1,
        borderWidth: 1,
        borderColor: colors.border.subtle,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Ionicons name="cloud-offline-outline" size={24} color={colors.text.secondary} />
        <AppText variant="bodyStrong" style={{ flex: 1 }}>
          Sin conexión por ahora
        </AppText>
      </View>
      <AppText variant="body" tone="secondary" style={{ marginTop: spacing.xs }}>
        El Coach necesita internet para responder. Tu día sigue guardado en el teléfono: puedes seguir con él.
      </AppText>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
        <Button label="Ir a Hoy" icon="today-outline" variant="secondary" onPress={onToday} style={{ flex: 1 }} />
        <Button label="Ir a Metas" icon="flag-outline" variant="secondary" onPress={onGoals} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
