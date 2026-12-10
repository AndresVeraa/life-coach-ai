/**
 * Modo Atención Plena (fase 3): pantalla completa para una sola actividad.
 *
 * - Duración: la de la actividad si la trae; si no, 15 · 25 · 45 min o Libre.
 * - El reloj sale de marcas de tiempo reales: sigue bien tras bloquear la
 *   pantalla o pasar a segundo plano; la sesión se guarda en el teléfono.
 * - Pantalla encendida (expo-keep-awake) solo mientras corre el tiempo.
 * - Anillo de respiración 4 s / 4 s, quieto si el sistema pide reducir movimiento.
 * - Al terminar (≥ 1 min) los minutos van al historial de enfoque, con la Meta
 *   y el Paso, y se ofrece marcar la actividad como lista en Hoy.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useTheme } from '@/theme/ThemeContext';
import { AppText, Button, Card, UI_ICONS } from '@/shared/ui';
import { CONCEPTS } from '@/shared/copy/vocabulary';
import { useReduceMotion } from '@/shared/hooks/useReduceMotion';
import { todayKey } from '@/shared/utils/date';
import type { RootStackParamList } from './focus.types';
import {
  DURATION_CHOICES,
  MIN_SAVE_MINUTES,
  defaultPlannedMin,
  focusClock,
  formatClock,
  formatDuration,
  minutesFocused,
} from './focusSession';
import { sameTarget, useFocusSessionStore, type FocusResult } from './focusSession.store';
import { completeFocusTarget, isFocusTargetDone } from './focusCompletion';
import { BreathingRing } from './BreathingRing';

const KEEP_AWAKE_TAG = 'focus-session';

/** Espera a que la sesión guardada en el teléfono esté cargada */
function useSessionHydrated(): boolean {
  const [hydrated, setHydrated] = useState(() => useFocusSessionStore.persist.hasHydrated());
  useEffect(() => {
    if (hydrated) return;
    const unsub = useFocusSessionStore.persist.onFinishHydration(() => setHydrated(true));
    if (useFocusSessionStore.persist.hasHydrated()) setHydrated(true);
    return unsub;
  }, [hydrated]);
  return hydrated;
}

export function FocusScreen() {
  const { colors, spacing, radius, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params: target } = useRoute<RouteProp<RootStackParamList, 'Focus'>>();
  const reduceMotion = useReduceMotion();
  const hydrated = useSessionHydrated();

  const session = useFocusSessionStore((s) => s.session);
  const mine = session && sameTarget(session.target, target) ? session : null;
  const planned = defaultPlannedMin(target);
  const dateKey = target.dateKey ?? todayKey();

  const [choice, setChoice] = useState<number | null>(25);
  const [confirmExit, setConfirmExit] = useState(false);
  const [result, setResult] = useState<FocusResult | null>(null);
  const [markedDone, setMarkedDone] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const leavingRef = useRef(false);

  // Al entrar: retoma la sesión abierta de esta actividad, o arranca con su duración
  useEffect(() => {
    if (!hydrated) return;
    const st = useFocusSessionStore.getState();
    if (st.session && sameTarget(st.session.target, target)) return;
    if (planned !== undefined) st.start(target, planned, dateKey);
    // Solo una vez, al estar lista la sesión guardada
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const clock = mine ? focusClock(mine, now) : null;
  const running = !!clock && !clock.paused;

  // Reloj: un tick por segundo mientras corre y al volver de segundo plano
  useEffect(() => {
    setNow(Date.now());
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setNow(Date.now());
    });
    if (!running) return () => sub.remove();
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [running, mine?.runningSince]);

  // Al cumplirse el tiempo se detiene (y se cancela el aviso pendiente)
  useEffect(() => {
    if (clock?.finished && mine?.runningSince !== null) useFocusSessionStore.getState().pause();
  }, [clock?.finished, mine?.runningSince]);

  // Pantalla encendida solo mientras corre el tiempo
  useEffect(() => {
    if (running) activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    else releaseKeepAwake();
  }, [running]);
  useEffect(() => () => releaseKeepAwake(), []);

  const leave = useCallback(() => {
    leavingRef.current = true;
    navigation.goBack();
  }, [navigation]);

  // Atrás del sistema con una sesión abierta: preguntar en vez de perder minutos
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        if (leavingRef.current) return;
        const s = useFocusSessionStore.getState().session;
        if (!s || !sameTarget(s.target, target)) return;
        e.preventDefault();
        setConfirmExit(true);
      }),
    [navigation, target]
  );

  const finish = () => {
    const r = useFocusSessionStore.getState().finish();
    setConfirmExit(false);
    if (r) setResult(r);
    else leave();
  };

  const requestExit = () => {
    if (mine && clock && minutesFocused(clock.elapsedMs) >= MIN_SAVE_MINUTES) {
      setConfirmExit(true);
      return;
    }
    if (mine) useFocusSessionStore.getState().discard();
    leave();
  };

  const discardAndLeave = () => {
    useFocusSessionStore.getState().discard();
    leave();
  };

  const ringSize = Math.max(180, Math.min(width - spacing.xl * 2, height * 0.4, 300));

  // ── Encabezado común ─────────────────────────────────────
  const header = (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -spacing.md }}>
        {result ? (
          <View style={{ width: 48, height: 48 }} />
        ) : (
          <Pressable
            onPress={requestExit}
            accessibilityRole="button"
            accessibilityLabel="Salir del modo enfoque"
            hitSlop={4}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name={UI_ICONS.close} size={26} color={colors.text.secondary} />
          </Pressable>
        )}
        <AppText variant="overline" tone="secondary" style={{ flex: 1, textAlign: 'center', marginRight: 48 - spacing.md }}>
          Modo Atención Plena
        </AppText>
      </View>
      <View style={{ alignItems: 'center', gap: 2 }}>
        {target.goalTitle ? (
          <AppText variant="captionMedium" tone="brand" align="center" numberOfLines={1}>
            {CONCEPTS.meta.singular}: {target.goalTitle}
          </AppText>
        ) : null}
        <AppText variant="h2" align="center" accessibilityRole="header" numberOfLines={3}>
          {target.title}
        </AppText>
      </View>
    </View>
  );

  let body: React.ReactNode;
  let footer: React.ReactNode = null;

  if (result) {
    // ── Resumen y cierre conectado ─────────────────────────
    const done = isFocusTargetDone(result.target, result.dateKey);
    const canMark = done === false && !markedDone;
    body = (
      <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl }}>
        <Ionicons
          name={result.saved ? UI_ICONS.doneCircle : 'leaf-outline'}
          size={64}
          color={result.saved ? colors.success.DEFAULT : colors.brand.primary}
        />
        <AppText variant="h3" align="center" accessibilityLiveRegion="polite">
          {result.saved ? `Guardaste ${formatDuration(result.minutes)} de enfoque` : 'Fue menos de 1 minuto'}
        </AppText>
        <AppText variant="body" tone="secondary" align="center">
          {result.saved
            ? result.target.goalTitle
              ? `Suman a tu meta «${result.target.goalTitle}».`
              : 'Quedaron en tu historial de enfoque.'
            : 'No se guardó en tu historial. Las sesiones cuentan desde 1 minuto.'}
        </AppText>
        {markedDone ? (
          <Card tone="success" style={{ alignSelf: 'stretch' }}>
            <AppText variant="bodyStrong" tone="success" align="center" accessibilityLiveRegion="polite">
              Listo. Ya aparece como completado en Hoy.
            </AppText>
          </Card>
        ) : null}
      </View>
    );
    footer = (
      <View style={{ gap: spacing.sm }}>
        {canMark ? (
          <Button
            label="Marcar como listo en Hoy"
            icon={UI_ICONS.done}
            size="lg"
            fullWidth
            onPress={() => {
              if (completeFocusTarget(result.target, result.dateKey)) setMarkedDone(true);
            }}
          />
        ) : null}
        <Button label="Volver a Hoy" variant={canMark ? 'secondary' : 'primary'} size="lg" fullWidth onPress={leave} />
      </View>
    );
  } else if (confirmExit && mine && clock) {
    // ── Salir con minutos sin guardar ──────────────────────
    body = (
      <View style={{ gap: spacing.sm, paddingVertical: spacing.xl }}>
        <AppText variant="h3" align="center" accessibilityLiveRegion="polite">
          Llevas {formatDuration(minutesFocused(clock.elapsedMs))} de enfoque
        </AppText>
        <AppText variant="body" tone="secondary" align="center">
          ¿Los guardamos antes de salir?
        </AppText>
      </View>
    );
    footer = (
      <View style={{ gap: spacing.sm }}>
        <Button label="Terminar y guardar" icon={UI_ICONS.done} size="lg" fullWidth onPress={finish} />
        <Button label="Seguir enfocado" variant="secondary" size="lg" fullWidth onPress={() => setConfirmExit(false)} />
        <Button label="Salir sin guardar" variant="ghost" size="lg" fullWidth onPress={discardAndLeave} />
      </View>
    );
  } else if (mine && clock) {
    // ── Sesión en curso ────────────────────────────────────
    const minutesLeft = clock.remainingMs !== null ? Math.ceil(clock.remainingMs / 60_000) : null;
    const clockLabel = clock.finished
      ? 'Tiempo cumplido'
      : minutesLeft !== null
        ? `Quedan ${minutesLeft} ${minutesLeft === 1 ? 'minuto' : 'minutos'}${clock.paused ? ', en pausa' : ''}`
        : `${minutesFocused(clock.elapsedMs)} minutos de enfoque${clock.paused ? ', en pausa' : ''}`;
    const caption = clock.finished
      ? 'tiempo cumplido'
      : clock.paused
        ? 'en pausa'
        : clock.remainingMs !== null
          ? `de ${formatDuration(mine.plannedMin ?? 0)}`
          : 'enfocado';
    const message = clock.finished
      ? 'Buen trabajo. Guarda tus minutos.'
      : clock.paused
        ? 'En pausa. Respira y vuelve cuando quieras.'
        : 'Solo esto, ahora. Si te distraes, nótalo sin juzgarte y vuelve con calma.';

    body = (
      <View style={{ alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.lg }}>
        <BreathingRing size={ringSize} active={running} reduceMotion={reduceMotion}>
          <View accessible accessibilityRole="timer" accessibilityLabel={clockLabel} style={{ alignItems: 'center' }}>
            <AppText
              variant="display"
              style={{
                fontSize: typography.display.fontSize * 1.6,
                lineHeight: typography.display.lineHeight * 1.6,
                fontVariant: ['tabular-nums'],
              }}
              maxFontSizeMultiplier={1.2}
            >
              {clock.remainingMs !== null ? formatClock(clock.remainingMs, true) : formatClock(clock.elapsedMs)}
            </AppText>
            <AppText variant="caption" tone="secondary">
              {caption}
            </AppText>
          </View>
        </BreathingRing>
        <AppText variant="body" tone="secondary" align="center" style={{ maxWidth: 420 }}>
          {message}
        </AppText>
      </View>
    );
    footer = (
      <View style={{ gap: spacing.sm }}>
        {!clock.finished ? (
          <Button
            label={clock.paused ? 'Reanudar' : 'Pausar'}
            icon={clock.paused ? UI_ICONS.play : UI_ICONS.pause}
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => (clock.paused ? useFocusSessionStore.getState().resume() : useFocusSessionStore.getState().pause())}
          />
        ) : null}
        <Button label="Terminar y guardar" icon={UI_ICONS.done} size="lg" fullWidth onPress={finish} />
      </View>
    );
  } else if (hydrated && planned === undefined) {
    // ── Elegir duración ────────────────────────────────────
    body = (
      <View style={{ gap: spacing.md, paddingVertical: spacing.xl }}>
        <AppText variant="h3" align="center" nativeID="focusDurationLabel">
          ¿Cuánto tiempo?
        </AppText>
        <View accessibilityRole="radiogroup" accessibilityLabelledBy="focusDurationLabel" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {DURATION_CHOICES.map((d) => {
            const selected = d === choice;
            return (
              <Pressable
                key={d ?? 'libre'}
                onPress={() => setChoice(d)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={d === null ? 'Libre, sin límite de tiempo' : `${d} minutos`}
                style={{
                  flexGrow: 1,
                  flexBasis: '45%',
                  minHeight: 64,
                  borderRadius: radius.lg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: selected ? colors.brand.primary : colors.bg.surface2,
                  borderWidth: 1,
                  borderColor: selected ? colors.brand.primary : colors.border.default,
                }}
              >
                <AppText variant="h4" color={selected ? colors.on.brand : colors.text.primary}>
                  {d === null ? 'Libre' : `${d} min`}
                </AppText>
                {d === null ? (
                  <AppText variant="caption" color={selected ? colors.on.brand : colors.text.secondary}>
                    sin límite
                  </AppText>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    );
    footer = (
      <Button
        label="Empezar"
        icon={UI_ICONS.play}
        size="lg"
        fullWidth
        onPress={() => useFocusSessionStore.getState().start(target, choice, dateKey)}
      />
    );
  } else {
    body = null;
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg.base }}
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: 'space-between',
        paddingTop: insets.top + spacing.sm,
        paddingBottom: insets.bottom + spacing.lg,
        paddingHorizontal: spacing.xl,
        width: '100%',
        maxWidth: 560,
        alignSelf: 'center',
      }}
    >
      {header}
      {body}
      {footer}
    </ScrollView>
  );
}

function releaseKeepAwake() {
  try {
    const r = deactivateKeepAwake(KEEP_AWAKE_TAG) as unknown;
    if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {});
  } catch {
    // No estaba activa
  }
}
