import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from '@/shared/ui';

/** 4 s al inhalar, 4 s al exhalar */
export const BREATH_PHASE_MS = 4000;

interface Props {
  size: number;
  /** Anima solo si está activo y el sistema no pide reducir movimiento */
  active: boolean;
  reduceMotion: boolean;
  children?: ReactNode;
}

/**
 * Anillo de respiración lenta. Con "reducir movimiento" queda quieto y la guía
 * se da en texto. El contenido (el reloj) va en el centro y no se escala.
 */
export function BreathingRing({ size, active, reduceMotion, children }: Props) {
  const { colors, spacing } = useTheme();
  const progress = useRef(new Animated.Value(0)).current;
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const animate = active && !reduceMotion;

  useEffect(() => {
    if (!animate) {
      progress.stopAnimation();
      Animated.timing(progress, { toValue: 0, duration: 600, useNativeDriver: Platform.OS !== 'web' }).start();
      setPhase('in');
      return;
    }
    let cancelled = false;
    const run = (toValue: 0 | 1) => {
      if (cancelled) return;
      setPhase(toValue === 1 ? 'in' : 'out');
      Animated.timing(progress, {
        toValue,
        duration: BREATH_PHASE_MS,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: Platform.OS !== 'web',
      }).start(({ finished }) => {
        if (finished) run(toValue === 1 ? 0 : 1);
      });
    };
    run(1);
    return () => {
      cancelled = true;
      progress.stopAnimation();
    };
  }, [animate, progress]);

  const haloScale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] });
  const haloOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] });

  const guide = !active
    ? ' '
    : reduceMotion
      ? 'Respira despacio: 4 segundos al entrar, 4 al salir'
      : phase === 'in'
        ? 'Inhala…'
        : 'Exhala…';

  return (
    <View style={{ alignItems: 'center', gap: spacing.md }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.brand.primarySoft,
            opacity: haloOpacity,
            transform: [{ scale: haloScale }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.78,
            height: size * 0.78,
            borderRadius: size,
            borderWidth: 3,
            borderColor: colors.brand.primary,
            backgroundColor: colors.bg.base,
          }}
        />
        {children}
      </View>
      <AppText variant="bodyMedium" tone="brand" align="center" accessibilityLiveRegion="none">
        {guide}
      </AppText>
    </View>
  );
}
