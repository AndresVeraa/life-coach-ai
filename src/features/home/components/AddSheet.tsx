import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, BottomSheet, CONCEPT_ICONS, UI_ICONS, type IconName } from '@/shared/ui';
import { CONCEPTS } from '@/shared/copy/vocabulary';

export type AddChoice = 'paso' | 'rutina' | 'compromiso';

interface Props {
  visible: boolean;
  dateLabel: string;
  onClose: () => void;
  onChoose: (choice: AddChoice) => void;
}

const OPTIONS: { key: AddChoice; icon: IconName; title: string; hint: string }[] = [
  { key: 'paso', icon: CONCEPT_ICONS.paso, title: CONCEPTS.paso.singular, hint: 'Una acción concreta, suelta o de una meta' },
  { key: 'rutina', icon: CONCEPT_ICONS.rutina, title: 'Rutina rápida', hint: 'Algo que repites, como tomar agua o leer' },
  { key: 'compromiso', icon: CONCEPT_ICONS.compromiso, title: 'Compromiso con hora', hint: 'Clase, reunión o cita con hora fija' },
];

/** Hoja del botón +: tres opciones claras. */
export function AddSheet({ visible, dateLabel, onClose, onChoose }: Props) {
  const { colors, spacing, radius } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Agregar" subtitle={`Para ${dateLabel}`}>
      <View style={{ gap: spacing.sm, paddingBottom: spacing.sm }}>
        {OPTIONS.map((o) => (
          <Pressable
            key={o.key}
            onPress={() => onChoose(o.key)}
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
    </BottomSheet>
  );
}
