import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from '@/shared/ui';

/** 05:00 … 23:30 cada 30 min */
export const HALF_HOUR_TIMES: string[] = Array.from({ length: 38 }, (_, i) => {
  const m = 5 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${m % 60 ? '30' : '00'}`;
});

interface Props {
  value: string | null;
  onChange: (value: string | null) => void;
  /** Hora con la que se abre el carrusel si no hay valor */
  scrollToHint?: string;
  /** Ofrecer "Sin hora" (por defecto sí) */
  allowNone?: boolean;
}

/** Selector de hora opcional: "Sin hora" y medias horas en un carrusel de chips de 48 px. */
export function TimeChips({ value, onChange, scrollToHint, allowNone = true }: Props) {
  const { colors, spacing, radius } = useTheme();
  const ref = useRef<ScrollView>(null);
  const options: (string | null)[] = allowNone ? [null, ...HALF_HOUR_TIMES] : HALF_HOUR_TIMES;

  useEffect(() => {
    const target = value ?? scrollToHint;
    const idx = target ? options.indexOf(target) : 0;
    if (idx > 1) setTimeout(() => ref.current?.scrollTo({ x: (idx - 1) * 84, animated: false }), 50);
    // Solo al abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
      {options.map((t) => {
        const selected = t === value;
        return (
          <Pressable
            key={t ?? 'none'}
            onPress={() => onChange(t)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={t ?? 'Sin hora'}
            style={{
              minHeight: 48,
              minWidth: 76,
              paddingHorizontal: spacing.md,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: selected ? colors.brand.primary : colors.bg.surface2,
              borderWidth: 1,
              borderColor: selected ? colors.brand.primary : colors.border.default,
            }}
          >
            <AppText variant="bodyMedium" color={selected ? colors.on.brand : colors.text.primary}>
              {t ?? 'Sin hora'}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
