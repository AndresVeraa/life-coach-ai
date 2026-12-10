import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, Button, Card, UI_ICONS } from '@/shared/ui';
import type { DayItem } from '../dayAgenda';
import { DayItemCard } from './DayItemCard';

interface Props {
  items: DayItem[];
  onToggle: (item: DayItem) => void;
  onFocus: (item: DayItem) => void;
  onOpen: (item: DayItem) => void;
  /** Sin materias: ofrece configurar Universidad en el estado vacío */
  onSetupUniversity?: () => void;
  /** Mostrar "Enfocarme" (solo en el día de hoy) */
  canFocus?: boolean;
}

/** Vista Lista de Hoy: Pendientes y Completados, sin filas vacías de horas. */
export function DayList({ items, onToggle, onFocus, onOpen, onSetupUniversity, canFocus = true }: Props) {
  const { colors, spacing } = useTheme();
  // Clases y bloques sin marcar que ya terminaron no son "pendientes": no se marcan
  const pending = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);

  if (!items.length) {
    return (
      <Card>
        <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md }}>
          <Ionicons name="sunny-outline" size={32} color={colors.text.secondary} />
          <AppText variant="h4" align="center">
            Tu día está libre
          </AppText>
          <AppText variant="body" tone="secondary" align="center">
            Agrega un paso, una rutina o un compromiso con el botón +.
          </AppText>
          {onSetupUniversity ? (
            <Button
              label="Configurar mi horario de clases"
              icon={UI_ICONS.university}
              variant="ghost"
              onPress={onSetupUniversity}
            />
          ) : null}
        </View>
      </Card>
    );
  }

  const section = (title: string, list: DayItem[]) =>
    list.length ? (
      <View style={{ gap: spacing.sm }}>
        <AppText variant="h4" accessibilityRole="header">
          {title} <AppText variant="body" tone="secondary">({list.length})</AppText>
        </AppText>
        {list.map((item) => (
          <DayItemCard key={item.key} item={item} onToggle={onToggle} onFocus={onFocus} onOpen={onOpen} canFocus={canFocus} />
        ))}
      </View>
    ) : null;

  return (
    <View style={{ gap: spacing.xl }}>
      {section('Pendientes', pending)}
      {section('Completados', done)}
    </View>
  );
}
