import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, AREA_ICONS, type IconName } from '@/shared/ui';
import { CATEGORIES, CATEGORY_CONFIG, type Category } from '@/features/tasks/tasks.store';
import { ChoiceChip } from '@/features/home/components/formParts';
import { parseDateKey, toLocalDateKey, type DateKey } from '@/shared/utils/date';
import { DAY_SHORT, TARGET_PRESETS, presetDate, targetDateText } from '../goalsView';

/** Nombre corto del área ("Cuidado Personal" → "Cuidado") para chips */
export const areaLabel = (c: Category): string => (c === 'cuidado' ? 'Cuidado' : CATEGORY_CONFIG[c].label);

/** Chip de 48 px con icono (filtros y áreas) */
export function IconChip({
  icon,
  label,
  selected,
  onPress,
  role = 'radio',
  accessibilityLabel,
}: {
  icon?: IconName;
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'radio' | 'tab' | 'button';
  accessibilityLabel?: string;
}) {
  const { colors, spacing, radius } = useTheme();
  const fg = selected ? colors.on.brand : colors.text.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={{
        minHeight: 48,
        paddingHorizontal: spacing.md,
        borderRadius: radius.pill,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: selected ? colors.brand.primary : colors.bg.surface2,
        borderWidth: 1,
        borderColor: selected ? colors.brand.primary : colors.border.default,
      }}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <AppText variant="bodyMedium" color={fg} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Área de vida opcional (toca otra vez para quitarla) */
export function AreaPicker({ value, onChange }: { value: Category | null; onChange: (c: Category | null) => void }) {
  const { spacing } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: spacing.sm }}
      accessibilityRole="radiogroup"
      accessibilityLabel="Área de vida"
    >
      {CATEGORIES.map((c) => (
        <IconChip
          key={c}
          icon={AREA_ICONS[c]}
          label={areaLabel(c)}
          selected={value === c}
          onPress={() => onChange(value === c ? null : c)}
        />
      ))}
    </ScrollView>
  );
}

/** Días de la semana, de lunes a domingo (0 = domingo) */
export function DaysPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  const { colors, radius } = useTheme();
  const order = [1, 2, 3, 4, 5, 6, 0];
  const LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessibilityLabel="Días de la semana">
      {order.map((d) => {
        const on = value.includes(d);
        return (
          <Pressable
            key={d}
            onPress={() => onChange(on ? value.filter((x) => x !== d) : [...value, d].sort((a, b) => a - b))}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={LONG[d]}
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? colors.brand.primary : colors.bg.surface2,
              borderWidth: 1,
              borderColor: on ? colors.brand.primary : colors.border.default,
            }}
          >
            <AppText variant="label" color={on ? colors.on.brand : colors.text.primary}>
              {DAY_SHORT[d]}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Fecha objetivo con plazos rápidos (1, 3, 6 meses, 1 año, sin fecha).
 * Una fecha que no coincide con un plazo (meta antigua o del Coach) se
 * conserva como opción propia.
 */
export function TargetDatePicker({
  value,
  onChange,
  today,
  allowExact,
}: {
  value: DateKey | null;
  onChange: (d: DateKey | null) => void;
  today: DateKey;
  /** Ofrece "Elegir día exacto" con el calendario del teléfono (al editar una meta) */
  allowExact?: boolean;
}) {
  const { spacing } = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  // El calendario nativo no existe en web
  const canPickExact = allowExact && Platform.OS !== 'web';
  const presets = TARGET_PRESETS.map((p) => ({ label: p.label, date: presetDate(p.months, today) }));
  const custom = value && !presets.some((p) => p.date === value) ? value : null;
  const text = targetDateText(value, today);
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }} accessibilityRole="radiogroup">
        {custom ? (
          <ChoiceChip label={targetDateText(custom, today)!.absolute} selected onPress={() => onChange(custom)} />
        ) : null}
        {presets.map((p) => (
          <ChoiceChip
            key={p.label}
            label={p.label}
            selected={p.date === value}
            onPress={() => onChange(p.date)}
            accessibilityLabel={p.date ? `${p.label}, ${targetDateText(p.date, today)!.absolute}` : p.label}
          />
        ))}
        {canPickExact ? (
          <IconChip
            icon="calendar-outline"
            label="Elegir día exacto"
            selected={false}
            role="button"
            onPress={() => setPickerOpen(true)}
          />
        ) : null}
      </View>
      {pickerOpen ? (
        <DateTimePicker
          mode="date"
          value={parseDateKey(value ?? today)}
          minimumDate={parseDateKey(today)}
          onChange={(event, date) => {
            setPickerOpen(false);
            if (event.type === 'set' && date) onChange(toLocalDateKey(date));
          }}
        />
      ) : null}
      {text ? (
        <AppText variant="caption" tone="secondary" style={{ marginTop: spacing.sm }} accessibilityLiveRegion="polite">
          {`${text.relative} · ${text.absolute}`}
        </AppText>
      ) : null}
    </View>
  );
}

/** Barra de progreso de 10 px con su valor para lector de pantalla */
export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const { colors, radius } = useTheme();
  const p = Math.max(0, Math.min(100, percent));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: p }}
      style={{ height: 10, borderRadius: radius.pill, backgroundColor: colors.bg.surface3, overflow: 'hidden' }}
    >
      <View
        style={{
          width: `${p}%`,
          height: '100%',
          borderRadius: radius.pill,
          backgroundColor: p === 100 ? colors.success.DEFAULT : colors.brand.primary,
        }}
      />
    </View>
  );
}
