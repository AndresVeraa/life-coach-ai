import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useTheme } from '@/theme/ThemeContext';
import { AppHeader, AppText, AREA_ICONS, Button, CONCEPT_ICONS, SegmentedControl, UI_ICONS } from '@/shared/ui';
import { useToday } from '@/shared/hooks/useToday';
import { useTasksStore, type Category, type QuickHabit, type Task } from '@/features/tasks/tasks.store';
import { isRoutine, isRoutineDueOn } from '@/features/tasks/routines';
import { useGoalsStore } from './goals.store';
import { goalProgress, nextStep } from './goals.logic';
import { completedGoals, sortActiveGoals } from './goalsView';
import { GoalCard } from './components/GoalCard';
import { RoutineRow } from './components/RoutineRow';
import { RoutineIdeas } from './components/RoutineIdeas';
import { RoutineEditSheet } from './components/RoutineEditSheet';
import { CreateSheet, type CreateKind, type CreatePreset } from './components/CreateSheet';
import { areaLabel, IconChip } from './components/goalFormParts';
import type { Step } from './goals.types';

export type Segment = 'metas' | 'rutinas';

/** Parámetros de la pestaña: Hoy la abre en Rutinas con la hoja de crear */
export type MetasTabParams = { segment?: Segment; create?: boolean } | undefined;

const SEGMENTS = [
  { value: 'metas' as const, label: 'Metas grandes' },
  { value: 'rutinas' as const, label: 'Rutinas diarias' },
];

/** Hora propuesta: la próxima media hora (05:00–23:30) */
const nextHalfHour = () => {
  const d = new Date();
  const m = Math.min(23 * 60 + 30, Math.max(5 * 60, Math.ceil((d.getHours() * 60 + d.getMinutes() + 1) / 30) * 30));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${m % 60 ? '30' : '00'}`;
};

/** Pestaña Metas: Metas grandes con sus pasos y Rutinas diarias con rachas. */
export function GoalsScreen() {
  const { colors, spacing, radius } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<{ MetasTab: MetasTabParams }, 'MetasTab'>>();
  const today = useToday().key;

  const goals = useGoalsStore((s) => s.goals);
  const steps = useGoalsStore((s) => s.steps);
  const tasks = useTasksStore((s) => s.tasks);

  const [segment, setSegment] = useState<Segment>('metas');
  const [area, setArea] = useState<Category | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [create, setCreate] = useState<{ visible: boolean; preset: CreatePreset }>({
    visible: false,
    preset: { kind: 'meta' },
  });
  const [editing, setEditing] = useState<Task | null>(null);

  // Rutinas con `completed` de ayer vuelven a estar pendientes
  useEffect(() => {
    useTasksStore.getState().checkDailyReset();
  }, [today]);

  // Llegada desde Hoy ("Crear una rutina a tu medida")
  useEffect(() => {
    const p = route.params;
    if (!p) return;
    if (p.segment) setSegment(p.segment);
    if (p.create) setCreate({ visible: true, preset: { kind: p.segment === 'rutinas' ? 'rutina' : 'meta' } });
    navigation.setParams({ segment: undefined, create: undefined });
  }, [route.params, navigation]);

  const routines = useMemo(() => tasks.filter(isRoutine), [tasks]);
  const active = useMemo(() => sortActiveGoals(goals), [goals]);
  const done = useMemo(() => completedGoals(goals), [goals]);

  // Áreas presentes en el segmento actual (solo esas se ofrecen como filtro)
  const areas = useMemo(() => {
    const set = new Set<Category>(
      segment === 'metas'
        ? [...active, ...done].map((g) => g.area).filter((a): a is Category => !!a)
        : routines.map((r) => r.category)
    );
    return (['cuerpo', 'mente', 'carrera', 'alma', 'deporte', 'cuidado', 'hidratacion'] as Category[]).filter((c) =>
      set.has(c)
    );
  }, [segment, active, done, routines]);

  // Si el área elegida ya no existe en este segmento, vuelve a Todas
  useEffect(() => {
    if (area && !areas.includes(area)) setArea(null);
  }, [area, areas]);

  const byArea = <T,>(list: T[], get: (x: T) => Category | null) => (area ? list.filter((x) => get(x) === area) : list);
  const shownGoals = byArea(active, (g) => g.area);
  const shownDone = byArea(done, (g) => g.area);
  const shownRoutines = useMemo(
    () =>
      byArea(routines, (r) => r.category).sort((a, b) => {
        const da = isRoutineDueOn(a, today) ? 0 : 1;
        const db = isRoutineDueOn(b, today) ? 0 : 1;
        if (da !== db) return da - db;
        return (a.reminderTime || '99:99').localeCompare(b.reminderTime || '99:99');
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routines, area, today]
  );

  const dueToday = routines.filter((r) => isRoutineDueOn(r, today));
  const doneToday = dueToday.filter((r) => (r.completions ?? []).includes(today)).length;
  const subtitle =
    segment === 'metas'
      ? active.length
        ? `${active.length} ${active.length === 1 ? 'meta activa' : 'metas activas'}`
        : 'Lo que quieres lograr'
      : dueToday.length
        ? `${doneToday} de ${dueToday.length} rutinas hechas hoy`
        : 'Lo que repites cada semana';

  const openCreate = (preset: CreatePreset) => setCreate({ visible: true, preset });

  const putInToday = (step: Step) => useGoalsStore.getState().scheduleStep(step.id, today, null);

  const pickIdea = (idea: QuickHabit) => {
    if (idea.frequency === 'daily') {
      useTasksStore.getState().addTask({
        title: idea.title,
        category: idea.category,
        frequency: 'daily',
        reminderTime: idea.reminderTime,
      });
    } else {
      openCreate({
        kind: 'rutina',
        title: idea.title,
        area: idea.category,
        frequency: 'custom',
        reminderTime: idea.reminderTime ?? null,
        startAtStep2: true,
      });
    }
  };

  const onCreated = (kind: CreateKind) => {
    setCreate((c) => ({ ...c, visible: false }));
    setSegment(kind === 'meta' ? 'metas' : 'rutinas');
    setArea(null);
  };

  const filters =
    areas.length > 1 ? (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}
        accessibilityLabel="Filtrar por área de vida"
      >
        <IconChip
          icon="apps-outline"
          label="Todas"
          role="button"
          selected={area === null}
          onPress={() => setArea(null)}
          accessibilityLabel="Todas las áreas"
        />
        {areas.map((c) => (
          <IconChip
            key={c}
            icon={AREA_ICONS[c]}
            label={areaLabel(c)}
            role="button"
            selected={area === c}
            onPress={() => setArea(area === c ? null : c)}
            accessibilityLabel={`Solo ${areaLabel(c)}`}
          />
        ))}
      </ScrollView>
    ) : null;

  const empty = (icon: React.ComponentProps<typeof Ionicons>['name'], title: string, text: string, cta: string, kind: CreateKind) => (
    <View
      style={{
        alignItems: 'center',
        gap: spacing.sm,
        padding: spacing.xl,
        marginHorizontal: spacing.lg,
        borderRadius: radius.xl,
        backgroundColor: colors.bg.surface1,
        borderWidth: 1,
        borderColor: colors.border.subtle,
      }}
    >
      <Ionicons name={icon} size={36} color={colors.brand.primary} />
      <AppText variant="h3" align="center">
        {title}
      </AppText>
      <AppText variant="body" tone="secondary" align="center">
        {text}
      </AppText>
      <Button label={cta} icon={UI_ICONS.add} onPress={() => openCreate({ kind })} style={{ marginTop: spacing.sm }} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg.base }}>
      <AppHeader title="Metas" subtitle={subtitle} onProfile={() => navigation.navigate('YoTab')} />

      <ScrollView contentContainerStyle={{ paddingBottom: 120, gap: spacing.lg }}>
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs }}>
          <SegmentedControl options={SEGMENTS} value={segment} onChange={setSegment} accessibilityLabel="Ver" />
        </View>

        {filters}

        {segment === 'metas' ? (
          <>
            {shownGoals.length ? (
              <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
                {shownGoals.map((g) => (
                  <GoalCard
                    key={g.id}
                    goal={g}
                    progress={goalProgress(steps, g.id)}
                    next={nextStep(steps, g.id)}
                    today={today}
                    onOpen={() => navigation.navigate('GoalDetail', { goalId: g.id })}
                    onPutInToday={putInToday}
                  />
                ))}
              </View>
            ) : active.length ? (
              <AppText variant="body" tone="secondary" align="center" style={{ paddingHorizontal: spacing.lg }}>
                No tienes metas activas en esta área.
              </AppText>
            ) : (
              empty(
                CONCEPT_ICONS.meta,
                'Aún no tienes metas',
                'Una meta es algo que quieres lograr. La partimos en pasos pequeños que pones en Hoy.',
                'Crear mi primera meta',
                'meta'
              )
            )}

            {shownDone.length ? (
              <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
                <Pressable
                  onPress={() => setShowDone((v) => !v)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showDone }}
                  accessibilityLabel={`Metas logradas: ${shownDone.length}`}
                  style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
                >
                  <Ionicons name="trophy-outline" size={20} color={colors.success.text} />
                  <AppText variant="bodyStrong" style={{ flex: 1 }}>
                    {`Logradas (${shownDone.length})`}
                  </AppText>
                  <Ionicons name={showDone ? 'chevron-up' : 'chevron-down'} size={20} color={colors.text.secondary} />
                </Pressable>
                {showDone
                  ? shownDone.map((g) => (
                      <GoalCard
                        key={g.id}
                        goal={g}
                        progress={goalProgress(steps, g.id)}
                        next={null}
                        today={today}
                        onOpen={() => navigation.navigate('GoalDetail', { goalId: g.id })}
                        onPutInToday={putInToday}
                      />
                    ))
                  : null}
              </View>
            ) : null}
          </>
        ) : (
          <>
            <RoutineIdeas routines={routines} area={area} onPick={pickIdea} />
            {shownRoutines.length ? (
              <View style={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}>
                <AppText variant="h4" accessibilityRole="header">
                  Tus rutinas
                </AppText>
                {shownRoutines.map((r) => (
                  <RoutineRow
                    key={r.id}
                    routine={r}
                    today={today}
                    onToggle={() =>
                      useTasksStore.getState().setRoutineDone(r.id, !(r.completions ?? []).includes(today))
                    }
                    onOpen={() => setEditing(r)}
                  />
                ))}
              </View>
            ) : routines.length ? null : (
              empty(
                CONCEPT_ICONS.rutina,
                'Aún no tienes rutinas',
                'Toca una idea rápida de arriba o crea la tuya. Cada día que la cumplas suma a tu racha.',
                'Crear una rutina',
                'rutina'
              )
            )}
          </>
        )}
      </ScrollView>

      {/* Botón único de crear */}
      <Pressable
        onPress={() => openCreate({ kind: segment === 'metas' ? 'meta' : 'rutina' })}
        accessibilityRole="button"
        accessibilityLabel={segment === 'metas' ? 'Crear una meta nueva' : 'Crear una rutina nueva'}
        style={({ pressed }) => ({
          position: 'absolute',
          right: spacing.lg,
          bottom: spacing.lg,
          minHeight: 56,
          paddingHorizontal: 20,
          borderRadius: 28,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          backgroundColor: colors.brand.primary,
          opacity: pressed ? 0.9 : 1,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.25,
          shadowRadius: 8,
          elevation: 6,
        })}
      >
        <Ionicons name={UI_ICONS.add} size={24} color={colors.on.brand} />
        <AppText variant="bodyStrong" color={colors.on.brand}>
          {segment === 'metas' ? 'Nueva meta' : 'Nueva rutina'}
        </AppText>
      </Pressable>

      <CreateSheet
        visible={create.visible}
        preset={create.preset}
        today={today}
        timeHint={nextHalfHour()}
        onClose={() => setCreate((c) => ({ ...c, visible: false }))}
        onCreated={onCreated}
      />
      <RoutineEditSheet routine={editing} onClose={() => setEditing(null)} />
    </View>
  );
}
