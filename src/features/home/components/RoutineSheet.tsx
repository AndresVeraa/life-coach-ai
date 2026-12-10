import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, AREA_ICONS, BottomSheet, Button, UI_ICONS } from '@/shared/ui';
import { CONCEPTS } from '@/shared/copy/vocabulary';
import { QUICK_HABITS, useTasksStore } from '@/features/tasks/tasks.store';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Lleva a la pantalla completa de rutinas para crear una a medida */
  onCustom: () => void;
}

/** Rutinas rápidas de todos los días: un toque y quedan creadas. */
export function RoutineSheet({ visible, onClose, onCustom }: Props) {
  const { colors, spacing, radius } = useTheme();
  const tasks = useTasksStore((s) => s.tasks);
  const existing = useMemo(() => new Set(tasks.map((t) => t.title.trim().toLowerCase())), [tasks]);
  const ideas = QUICK_HABITS.filter((h) => h.frequency === 'daily');

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Rutina rápida"
      subtitle="Todos los días, con recordatorio a la hora indicada"
      footer={<Button label={`Crear una ${CONCEPTS.rutina.singular.toLowerCase()} a tu medida`} variant="secondary" fullWidth onPress={onCustom} />}
    >
      <View style={{ gap: spacing.sm, paddingVertical: spacing.sm }}>
        {ideas.map((h) => {
          const added = existing.has(h.title.trim().toLowerCase());
          return (
            <Pressable
              key={h.title}
              disabled={added}
              onPress={() => {
                useTasksStore.getState().addTask({ title: h.title, category: h.category, frequency: 'daily', reminderTime: h.reminderTime });
                onClose();
              }}
              accessibilityRole="button"
              accessibilityState={{ disabled: added }}
              accessibilityLabel={`${h.title}, todos los días${h.reminderTime ? ` a las ${h.reminderTime}` : ''}${added ? ', ya la tienes' : ''}`}
              style={({ pressed }) => ({
                minHeight: 56,
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                paddingHorizontal: spacing.md,
                borderRadius: radius.lg,
                backgroundColor: pressed ? colors.bg.surface3 : colors.bg.surface2,
                opacity: added ? 0.6 : 1,
              })}
            >
              <Ionicons name={AREA_ICONS[h.category]} size={22} color={colors.brand.primary} />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong" numberOfLines={1}>
                  {h.title}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {added ? 'Ya la tienes' : `Todos los días${h.reminderTime ? ` · ${h.reminderTime}` : ''}`}
                </AppText>
              </View>
              <Ionicons name={added ? UI_ICONS.done : UI_ICONS.add} size={22} color={added ? colors.success.DEFAULT : colors.text.secondary} />
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}
