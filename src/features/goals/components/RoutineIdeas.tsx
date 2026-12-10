import React, { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, AREA_ICONS, UI_ICONS } from '@/shared/ui';
import { getCategoryConfig, QUICK_HABITS, type Category, type QuickHabit, type Task } from '@/features/tasks/tasks.store';

interface Props {
  routines: Task[];
  /** Filtro de área activo (null = todas) */
  area: Category | null;
  /** Ideas diarias se crean al tocar; las de algunos días abren la hoja para elegir días */
  onPick: (idea: QuickHabit) => void;
}

/** Carrusel de ideas rápidas: las que ya tienes no aparecen. */
export function RoutineIdeas({ routines, area, onPick }: Props) {
  const { colors, spacing, radius, isDark } = useTheme();
  const areas = getCategoryConfig(isDark);
  const ideas = useMemo(() => {
    const have = new Set(routines.map((r) => r.title.trim().toLowerCase()));
    return QUICK_HABITS.filter((h) => !have.has(h.title.toLowerCase()) && (!area || h.category === area));
  }, [routines, area]);

  if (!ideas.length) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="h4" accessibilityRole="header" style={{ paddingHorizontal: spacing.lg }}>
        Ideas rápidas
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}
      >
        {ideas.map((h) => {
          const a = areas[h.category];
          const daily = h.frequency === 'daily';
          return (
            <Pressable
              key={h.title}
              onPress={() => onPick(h)}
              accessibilityRole="button"
              accessibilityLabel={`Agregar rutina ${h.title}, ${daily ? 'todos los días' : 'eliges los días'}${
                h.reminderTime ? `, a las ${h.reminderTime}` : ''
              }`}
              style={({ pressed }) => ({
                width: 148,
                minHeight: 112,
                padding: spacing.md,
                borderRadius: radius.lg,
                backgroundColor: pressed ? colors.bg.surface3 : colors.bg.surface1,
                borderWidth: 1,
                borderColor: colors.border.subtle,
                justifyContent: 'space-between',
                gap: spacing.sm,
              })}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: a.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={AREA_ICONS[h.category]} size={18} color={a.color} />
                </View>
                <Ionicons name={UI_ICONS.add} size={22} color={colors.brand.primary} />
              </View>
              <View>
                <AppText variant="bodyStrong" numberOfLines={2}>
                  {h.title}
                </AppText>
                <AppText variant="caption" tone="secondary" numberOfLines={1}>
                  {daily ? `Diaria${h.reminderTime ? ` · ${h.reminderTime}` : ''}` : 'Eliges los días'}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
