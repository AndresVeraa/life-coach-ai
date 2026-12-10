import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, Button, CONCEPT_ICONS, UI_ICONS, type IconName } from '@/shared/ui';
import { useGoalsStore } from '@/features/goals/goals.store';
import { useTasksStore } from '@/features/tasks/tasks.store';
import { useScheduleStore } from '@/store/schedule.store';
import { whenLabel, type ActionResult } from '../coachTools';

/** Encabezado de la tarjeta según lo que hizo el Coach */
function heading(a: ActionResult): string {
  switch (a.entityType) {
    case 'meta':
      return 'Meta creada';
    case 'paso':
      return a.previous ? 'Paso acomodado' : 'Paso agregado';
    case 'rutina':
      return 'Rutina creada';
    case 'compromiso':
      return 'Compromiso agendado';
    default:
      return 'Listo';
  }
}

/** Dónde se ve lo creado: Hoy (pasos y compromisos) o Metas (metas y rutinas) */
export type ActionDestination = { screen: 'hoy'; date?: string } | { screen: 'meta'; goalId: string } | { screen: 'rutinas' };

export function destinationOf(a: ActionResult): ActionDestination | null {
  if (!a.entityId) return null;
  switch (a.entityType) {
    case 'meta':
      return { screen: 'meta', goalId: a.entityId };
    case 'rutina':
      return { screen: 'rutinas' };
    case 'paso':
    case 'compromiso':
      return { screen: 'hoy', date: a.date };
    default:
      return null;
  }
}

/** ¿Sigue existiendo? Se actualiza si el usuario lo borra desde otra pantalla */
function useTargetExists(a: ActionResult): boolean {
  const id = a.entityId;
  const goalsOk = useGoalsStore((s) =>
    a.entityType === 'meta' ? s.goals.some((g) => g.id === id) : a.entityType === 'paso' ? s.steps.some((st) => st.id === id) : true
  );
  const tasksOk = useTasksStore((s) => (a.entityType === 'rutina' ? s.tasks.some((t) => t.id === id) : true));
  const blocksOk = useScheduleStore((s) => (a.entityType === 'compromiso' ? s.blocks.some((b) => b.id === id) : true));
  return !!id && goalsOk && tasksOk && blocksOk;
}

interface Props {
  action: ActionResult;
  today: string;
  onOpen: (dest: ActionDestination) => void;
  onUndo: () => void;
}

/**
 * Tarjeta de una acción del Coach dentro del chat: qué creó y para cuándo, con
 * "Ver en Hoy →" / "Ver en Metas →" y "Deshacer" (48 px).
 */
export function ActionCard({ action, today, onOpen, onUndo }: Props) {
  const { colors, spacing, radius } = useTheme();
  const exists = useTargetExists(action);

  if (!action.success) {
    return (
      <View
        accessibilityRole="alert"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          marginTop: spacing.sm,
          padding: spacing.md,
          borderRadius: radius.lg,
          backgroundColor: colors.danger.soft,
        }}
      >
        <Ionicons name={UI_ICONS.alert} size={22} color={colors.danger.text} />
        <AppText variant="body" color={colors.danger.text} style={{ flex: 1 }}>
          {action.label}
        </AppText>
      </View>
    );
  }

  const icon: IconName = action.entityType ? CONCEPT_ICONS[action.entityType] : UI_ICONS.doneCircle;
  const title = action.title ?? action.label;
  // En una meta, la línea ya dice cuándo va el primer paso
  const when = action.entityType === 'meta' ? null : whenLabel(action.date, action.time, today);
  const info = [when, action.detail].filter(Boolean).join(' · ');
  const dest = destinationOf(action);
  const inactive = action.undone || !exists;
  const status = action.undone ? 'Acción deshecha' : !exists ? 'Ya no está en la app' : null;

  return (
    <View
      style={{
        marginTop: spacing.sm,
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: inactive ? colors.border.subtle : colors.brand.primary,
        backgroundColor: inactive ? colors.bg.surface2 : colors.bg.surface1,
      }}
    >
      <View
        accessible
        accessibilityLabel={`${status ?? heading(action)}: ${title}${info ? `. ${info}` : ''}`}
        style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: inactive ? colors.bg.surface3 : colors.brand.primarySoft,
          }}
        >
          <Ionicons
            name={action.undone ? 'arrow-undo-outline' : icon}
            size={22}
            color={inactive ? colors.text.secondary : colors.brand.primary}
          />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="overline" tone="secondary">
            {status ?? heading(action)}
          </AppText>
          <AppText
            variant="bodyStrong"
            tone={inactive ? 'secondary' : 'primary'}
            style={action.undone ? { textDecorationLine: 'line-through' } : undefined}
          >
            {title}
          </AppText>
          {info ? (
            <AppText variant="caption" tone="secondary">
              {info}
            </AppText>
          ) : null}
        </View>
      </View>

      {!inactive && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md }}>
          {dest ? (
            <Button
              label={dest.screen === 'hoy' ? 'Ver en Hoy →' : 'Ver en Metas →'}
              accessibilityLabel={`${dest.screen === 'hoy' ? 'Ver en Hoy' : 'Ver en Metas'}: ${title}`}
              variant="secondary"
              onPress={() => onOpen(dest)}
              style={{ flexGrow: 1, flexBasis: 150 }}
            />
          ) : null}
          <Button
            label="Deshacer"
            accessibilityLabel={`Deshacer: ${title}`}
            accessibilityHint={action.previous ? 'Lo devuelve a donde estaba' : 'Lo elimina de la app'}
            variant="ghost"
            icon="arrow-undo-outline"
            onPress={onUndo}
            style={{ flexShrink: 0 }}
          />
        </View>
      )}
    </View>
  );
}
