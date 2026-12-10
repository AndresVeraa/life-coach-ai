import React from 'react';
import { Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  accessibilityLabel?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Etiqueta del grupo para lector de pantalla */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Selector de 2–4 opciones con segmentos de 48 px de alto; con letra grande la etiqueta pasa a 2 líneas en vez de cortarse. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  style,
}: SegmentedControlProps<T>) {
  const { colors, radius } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[
        { flexDirection: 'row', backgroundColor: colors.bg.surface2, borderRadius: radius.lg, padding: 4, gap: 4 },
        style,
      ]}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 8,
              paddingVertical: 4,
              backgroundColor: selected ? colors.bg.surface1 : 'transparent',
              borderWidth: selected ? 1 : 0,
              borderColor: colors.border.default,
            }}
          >
            <AppText
              variant={selected ? 'bodyStrong' : 'bodyMedium'}
              tone={selected ? 'primary' : 'secondary'}
              numberOfLines={2}
              style={{ textAlign: 'center' }}
            >
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
