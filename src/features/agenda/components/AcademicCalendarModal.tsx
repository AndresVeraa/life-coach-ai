/**
 * Configuración del semestre: nombre, inicio, fin y semana de evaluaciones
 * de cada corte. Validación en línea bajo cada campo.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import type { ColorPalette } from '@/theme/tokens';
import { isDateKey, parseDateKey, toLocalDateKey, todayKey } from '@/shared/utils/date';
import { useUniversityStore } from '../university.store';
import {
  AcademicCalendarConfig,
  CUT_LABELS,
  CUT_PERIODS,
  CalendarField,
  buildDefaultAcademicCalendar,
  validateAcademicCalendar,
} from '../academicCalendar';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function formatKey(key: string): string {
  if (!isDateKey(key)) return 'Elegir fecha';
  const d = parseDateKey(key);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function AcademicCalendarModal({ visible, onClose }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const saved = useUniversityStore((s) => s.academicCalendar);
  const setAcademicCalendar = useUniversityStore((s) => s.setAcademicCalendar);

  const [draft, setDraft] = useState<AcademicCalendarConfig>(() => saved ?? buildDefaultAcademicCalendar(todayKey()));
  const [picking, setPicking] = useState<CalendarField | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    if (visible) {
      setDraft(saved ?? buildDefaultAcademicCalendar(todayKey()));
      setShowErrors(false);
      setPicking(null);
    }
  }, [visible, saved]);

  const errors = validateAcademicCalendar(draft);
  const visibleErrors = showErrors ? errors : {};

  const getValue = (field: CalendarField): string => {
    switch (field) {
      case 'name':
        return draft.name;
      case 'semesterStart':
        return draft.semesterStart;
      case 'semesterEnd':
        return draft.semesterEnd;
      default: {
        const i = Number(field[4]);
        return field.endsWith('Start') ? draft.evaluations[i].start : draft.evaluations[i].end;
      }
    }
  };

  const setValue = (field: CalendarField, value: string) => {
    setDraft((prev) => {
      if (field === 'name' || field === 'semesterStart' || field === 'semesterEnd') {
        return { ...prev, [field]: value };
      }
      const i = Number(field[4]);
      const evaluations = prev.evaluations.map((ev, idx) =>
        idx === i ? { ...ev, [field.endsWith('Start') ? 'start' : 'end']: value } : ev
      ) as AcademicCalendarConfig['evaluations'];
      return { ...prev, evaluations };
    });
  };

  const handleSave = () => {
    if (Object.keys(errors).length > 0) {
      setShowErrors(true);
      return;
    }
    if (setAcademicCalendar(draft)) onClose();
  };

  const renderDateField = (field: CalendarField, label: string) => {
    const value = getValue(field);
    const error = visibleErrors[field];
    return (
      <View style={styles.field} key={field}>
        <Text style={styles.label}>{label}</Text>
        {Platform.OS === 'web' ? (
          <TextInput
            value={value}
            onChangeText={(t) => setValue(field, t.trim())}
            placeholder="AAAA-MM-DD"
            placeholderTextColor={colors.text.tertiary}
            style={[styles.input, error && styles.inputError]}
            accessibilityLabel={label}
          />
        ) : (
          <Pressable
            onPress={() => setPicking(field)}
            style={[styles.input, error && styles.inputError]}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${formatKey(value)}. Cambiar`}
          >
            <Text style={styles.inputText}>{formatKey(value)}</Text>
          </Pressable>
        )}
        {error ? (
          <Text style={styles.errorText} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}
        >
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              Fechas del semestre
            </Text>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sin guardar"
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>
            Copia las fechas del calendario académico de tu universidad. Los cortes se calculan solos a partir de
            cada semana de evaluaciones.
          </Text>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
            <View style={styles.field}>
              <Text style={styles.label}>Nombre del semestre</Text>
              <TextInput
                value={draft.name}
                onChangeText={(t) => setValue('name', t)}
                placeholder="Ej: 2027-1"
                placeholderTextColor={colors.text.tertiary}
                style={[styles.input, visibleErrors.name && styles.inputError]}
                accessibilityLabel="Nombre del semestre"
                maxLength={20}
              />
              {visibleErrors.name ? <Text style={styles.errorText}>{visibleErrors.name}</Text> : null}
            </View>

            <View style={styles.row}>
              <View style={styles.col}>{renderDateField('semesterStart', 'Inicio de clases')}</View>
              <View style={styles.col}>{renderDateField('semesterEnd', 'Fin del semestre')}</View>
            </View>

            {CUT_PERIODS.map((cut, i) => (
              <View key={cut} style={styles.cutCard}>
                <Text style={styles.cutTitle}>Evaluaciones · {CUT_LABELS[cut]}</Text>
                <View style={styles.row}>
                  <View style={styles.col}>{renderDateField(`eval${i}Start` as CalendarField, 'Desde')}</View>
                  <View style={styles.col}>{renderDateField(`eval${i}End` as CalendarField, 'Hasta')}</View>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={styles.actions}>
            <Pressable onPress={onClose} style={[styles.button, styles.buttonGhost]} accessibilityRole="button">
              <Text style={styles.buttonGhostText}>Cancelar</Text>
            </Pressable>
            <Pressable onPress={handleSave} style={[styles.button, styles.buttonPrimary]} accessibilityRole="button">
              <Text style={styles.buttonPrimaryText}>Guardar fechas</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>

      {picking && picking !== 'name' && Platform.OS !== 'web' && (
        <DateTimePicker
          mode="date"
          value={isDateKey(getValue(picking)) ? parseDateKey(getValue(picking)) : new Date()}
          onChange={(event, date) => {
            const field = picking;
            setPicking(null);
            if (event.type === 'set' && date) setValue(field, toLocalDateKey(date));
          }}
        />
      )}
    </Modal>
  );
}

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    overlay: { flex: 1, backgroundColor: colors.bg.overlay, justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: colors.bg.surface1,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingHorizontal: 20,
      paddingTop: 16,
      maxHeight: '92%',
    },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    title: { fontSize: 20, fontWeight: '700', color: colors.text.primary },
    closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    closeText: { fontSize: 20, color: colors.text.secondary },
    hint: { fontSize: 13, lineHeight: 18, color: colors.text.secondary, marginBottom: 12 },
    row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
    col: { flex: 1, minWidth: 130 },
    field: { marginBottom: 12 },
    label: { fontSize: 13, fontWeight: '600', color: colors.text.primary, marginBottom: 6 },
    input: {
      minHeight: 48,
      justifyContent: 'center',
      backgroundColor: colors.bg.surface2,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border.default,
      paddingHorizontal: 12,
      fontSize: 15,
      color: colors.text.primary,
    },
    inputText: { fontSize: 15, color: colors.text.primary },
    inputError: { borderColor: colors.danger.DEFAULT },
    errorText: { marginTop: 4, fontSize: 12, color: colors.danger.text },
    cutCard: {
      borderWidth: 1,
      borderColor: colors.border.default,
      borderRadius: 12,
      padding: 12,
      marginBottom: 12,
    },
    cutTitle: { fontSize: 14, fontWeight: '700', color: colors.text.primary, marginBottom: 8 },
    actions: { flexDirection: 'row', gap: 12, paddingTop: 12 },
    button: { flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    buttonGhost: { backgroundColor: colors.bg.surface2 },
    buttonGhostText: { fontSize: 15, fontWeight: '600', color: colors.text.primary },
    buttonPrimary: { backgroundColor: colors.brand.primary },
    buttonPrimaryText: { fontSize: 15, fontWeight: '700', color: colors.on.brand },
  });
