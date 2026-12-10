import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from '@/shared/ui';

export interface WeekDay {
  key: string; // YYYY-MM-DD
  short: string; // "Jue"
  long: string; // "Jueves"
  dayOfMonth: number;
  isToday: boolean;
  hasCommitments: boolean;
}

interface Props {
  days: WeekDay[];
  selectedKey: string;
  onSelect: (key: string) => void;
}

/** Tira Dom–Sáb: el día elegido en color de marca y un punto si hay compromisos. */
export function WeekStrip({ days, selectedKey, onSelect }: Props) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Días de la semana"
      style={{ flexDirection: 'row', paddingHorizontal: spacing.sm, paddingBottom: spacing.sm, gap: 2 }}
    >
      {days.map((d) => {
        const selected = d.key === selectedKey;
        const fg = selected ? colors.on.brand : d.isToday ? colors.brand.primary : colors.text.secondary;
        return (
          <Pressable
            key={d.key}
            onPress={() => onSelect(d.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`${d.long} ${d.dayOfMonth}${d.isToday ? ', hoy' : ''}${d.hasCommitments ? ', con compromisos' : ''}`}
            style={{
              flex: 1,
              minHeight: 56,
              borderRadius: radius.lg,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: selected ? colors.brand.primary : 'transparent',
              borderWidth: d.isToday && !selected ? 1 : 0,
              borderColor: colors.brand.primary,
            }}
          >
            <AppText variant="label" color={fg} maxFontSizeMultiplier={1.2}>
              {d.short}
            </AppText>
            <AppText variant="bodyStrong" color={selected ? colors.on.brand : colors.text.primary} maxFontSizeMultiplier={1.2}>
              {d.dayOfMonth}
            </AppText>
            <View
              style={{
                width: 5,
                height: 5,
                borderRadius: 3,
                marginTop: 2,
                backgroundColor: d.hasCommitments ? (selected ? colors.on.brand : colors.brand.primary) : 'transparent',
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
