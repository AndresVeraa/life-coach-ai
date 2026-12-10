import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, BottomSheet, CONCEPT_ICONS, UI_ICONS, type IconName } from '@/shared/ui';
import { CONCEPTS } from '@/shared/copy/vocabulary';
import { StepForm } from './StepForm';
import { RoutinePicker } from './RoutinePicker';
import { CommitmentForm } from './CommitmentForm';

export type AddChoice = 'paso' | 'rutina' | 'compromiso';
type Mode = 'menu' | AddChoice;

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Día en que se agrega (YYYY-MM-DD) y cómo se nombra ("hoy", "vie 11 dic") */
  dateKey: string;
  dateLabel: string;
  /** Hora cercana a ahora (HH:mm) para abrir los selectores de hora */
  timeHint: string;
  /** Lleva a la pantalla de rutinas para crear una a medida */
  onCustomRoutine: () => void;
}

const OPTIONS: { key: AddChoice; icon: IconName; title: string; hint: string }[] = [
  { key: 'paso', icon: CONCEPT_ICONS.paso, title: CONCEPTS.paso.singular, hint: 'Una acción concreta, suelta o de una meta' },
  { key: 'rutina', icon: CONCEPT_ICONS.rutina, title: 'Rutina rápida', hint: 'Algo que repites, como tomar agua o leer' },
  { key: 'compromiso', icon: CONCEPT_ICONS.compromiso, title: 'Compromiso con hora', hint: 'Clase, reunión o cita con hora fija' },
];

const TITLES: Record<Mode, string> = {
  menu: 'Agregar',
  paso: CONCEPTS.paso.newLabel,
  rutina: 'Rutina rápida',
  compromiso: CONCEPTS.compromiso.newLabel,
};

/**
 * Hoja única del botón +. Las tres opciones y sus formularios viven dentro de
 * la misma hoja (cambia de contenido por dentro), así nunca se cierra un modal
 * para abrir otro: en iOS eso puede dejar el segundo sin mostrarse.
 */
export function AddSheet({ visible, onClose, dateKey, dateLabel, timeHint, onCustomRoutine }: Props) {
  const { colors, spacing, radius } = useTheme();
  const [mode, setMode] = useState<Mode>('menu');

  // Cada vez que se abre empieza en las tres opciones
  useEffect(() => {
    if (visible) setMode('menu');
  }, [visible]);

  const subtitle =
    mode === 'rutina' ? 'Todos los días, con recordatorio a la hora indicada' : `Para ${dateLabel}`;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onBack={mode === 'menu' ? undefined : () => setMode('menu')}
      title={TITLES[mode]}
      subtitle={subtitle}
    >
      {mode === 'menu' ? (
        <View style={{ gap: spacing.sm, paddingBottom: spacing.sm }}>
          {OPTIONS.map((o) => (
            <Pressable
              key={o.key}
              onPress={() => setMode(o.key)}
              accessibilityRole="button"
              accessibilityLabel={`${o.title}. ${o.hint}`}
              style={({ pressed }) => ({
                minHeight: 64,
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                padding: spacing.md,
                borderRadius: radius.lg,
                backgroundColor: pressed ? colors.bg.surface3 : colors.bg.surface2,
              })}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: colors.brand.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name={o.icon} size={22} color={colors.brand.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyStrong">{o.title}</AppText>
                <AppText variant="caption" tone="secondary">
                  {o.hint}
                </AppText>
              </View>
              <Ionicons name={UI_ICONS.next} size={20} color={colors.text.tertiary} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {mode === 'paso' ? <StepForm dateKey={dateKey} timeHint={timeHint} onDone={onClose} /> : null}
      {mode === 'rutina' ? <RoutinePicker onDone={onClose} onCustom={onCustomRoutine} /> : null}
      {mode === 'compromiso' ? <CommitmentForm dateKey={dateKey} startHint={timeHint} onDone={onClose} /> : null}
    </BottomSheet>
  );
}
