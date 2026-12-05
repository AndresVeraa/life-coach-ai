import React, { useEffect, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Platform,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StateView } from '@/shared/ui/StateView';
import { useAnalyticsStore } from '../analytics.store';
import {
  formatDuration,
  getAppCategory,
  getAppIcon,
  getCategoryColor,
} from '@/services/deviceUsage/usageMapper';
import { useTheme } from '@/theme/ThemeContext';
import type { ColorPalette } from '@/theme/tokens';

const DAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

const getProgressColor = (colors: ColorPalette, progress: number): string => {
  if (progress < 50) return colors.success.DEFAULT;
  if (progress < 80) return colors.warning.DEFAULT;
  return colors.danger.DEFAULT;
};

const toPercent = (value: number, max: number): number => {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, (value / max) * 100));
};

const msToHours = (ms: number): string => `${(ms / 3600000).toFixed(1)}h`;

export const AnalyticsScreen = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const {
    hasPermission,
    isLoadingUsage,
    usageError,
    totalScreenTimeToday,
    totalScreenTimeWeek,
    weeklyComparison,
    topApps,
    screenTimeLimit,
    limitExceeded,
    deviceUsageWeek,
    checkPermission,
    requestPermission,
    fetchUsageData,
    setScreenTimeLimit,
  } = useAnalyticsStore();

  const progressAnim = useRef(new Animated.Value(0)).current;
  const itemAnims = useRef(Array.from({ length: 5 }, () => new Animated.Value(0))).current;

  const progressPercent = useMemo(
    () => toPercent(totalScreenTimeToday, screenTimeLimit),
    [totalScreenTimeToday, screenTimeLimit]
  );

  const dailyTotals = useMemo(
    () => deviceUsageWeek.map((day) => day.reduce((sum, item) => sum + item.totalTime, 0)),
    [deviceUsageWeek]
  );

  const maxDay = useMemo(() => Math.max(1, ...dailyTotals), [dailyTotals]);

  const dateLabel = useMemo(() => {
    return new Date().toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    });
  }, []);

  useEffect(() => {
    checkPermission();
  }, [checkPermission]);

  useEffect(() => {
    if (hasPermission) {
      fetchUsageData();
    }
  }, [hasPermission, fetchUsageData]);

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progressPercent,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [progressAnim, progressPercent]);

  useEffect(() => {
    itemAnims.forEach((anim) => anim.setValue(0));
    const animations = itemAnims.map((anim) =>
      Animated.timing(anim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      })
    );
    Animated.stagger(50, animations).start();
  }, [itemAnims, topApps]);

  const onChangeLimit = (delta: number) => {
    const currentHours = Math.round(screenTimeLimit / 3600000);
    const next = Math.max(1, Math.min(10, currentHours + delta));
    setScreenTimeLimit(next);
  };

  if (Platform.OS !== 'android') {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <StateView
          variant="empty"
          icon="📱"
          title="Disponible solo en Android"
          message="El tiempo de pantalla se lee con las estadísticas de uso de Android. En este dispositivo no está disponible."
        />
      </SafeAreaView>
    );
  }

  if (!hasPermission) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <View style={styles.permissionContainer}>
          <View style={styles.lockGlow}>
            <Text style={styles.lockIcon}>🔒</Text>
          </View>

          <Text style={styles.permissionTitle}>Activa las estadísticas de uso</Text>
          <Text style={styles.permissionDescription}>
            Necesitamos permiso de uso para leer tu tiempo real de pantalla en Android.
          </Text>

          <View style={styles.stepsCard}>
            <View style={styles.stepRow}>
              <Text style={styles.stepNumber}>1</Text>
              <Text style={styles.stepText}>Toca “Abrir Ajustes”</Text>
            </View>
            <View style={styles.stepRow}>
              <Text style={styles.stepNumber}>2</Text>
              <Text style={styles.stepText}>Selecciona “Life Coach AI”</Text>
            </View>
            <View style={styles.stepRow}>
              <Text style={styles.stepNumber}>3</Text>
              <Text style={styles.stepText}>Activa acceso a estadísticas de uso</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.fullWidth} activeOpacity={0.9} onPress={requestPermission}>
            <LinearGradient
              colors={[colors.brand.primary, colors.brand.primary]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Abrir Ajustes</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryButton} activeOpacity={0.85} onPress={checkPermission}>
            <Text style={styles.secondaryButtonText}>Ya lo activé</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const topTime = Math.max(1, topApps[0]?.totalTime || 1);

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerDate}>{dateLabel}</Text>
          </View>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={fetchUsageData}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Actualizar datos de uso"
          >
            {isLoadingUsage ? (
              <ActivityIndicator size="small" color={colors.brand.primary} />
            ) : (
              <Text style={styles.refreshText}>🔄</Text>
            )}
          </TouchableOpacity>
        </View>

        {usageError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>⚠️ {usageError}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Tiempo de pantalla hoy</Text>
          <Text style={styles.mainNumber}>{formatDuration(totalScreenTimeToday)}</Text>
          <Text style={styles.sectionSubtitle}>Tiempo de pantalla hoy</Text>

          <View style={styles.progressBackground}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  width: progressAnim.interpolate({
                    inputRange: [0, 100],
                    outputRange: ['0%', '100%'],
                  }),
                  backgroundColor: getProgressColor(colors, progressPercent),
                },
              ]}
            />
          </View>

          <Text style={styles.limitInfo}>Límite: {Math.round(screenTimeLimit / 3600000)}h diarias</Text>

          {limitExceeded ? (
            <View style={styles.limitWarning}>
              <Text style={styles.limitWarningText}>⚠️ Superaste tu límite</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Apps más usadas hoy</Text>

          {topApps.length === 0 ? (
            <Text style={styles.emptyText}>Sin datos de apps para hoy.</Text>
          ) : (
            topApps.map((app, index) => {
              const category = getAppCategory(app.packageName);
              const barColor = getCategoryColor(category);
              const width = toPercent(app.totalTime, topTime);

              return (
                <Animated.View
                  key={`${app.packageName}-${index}`}
                  style={[
                    styles.appItem,
                    {
                      opacity: itemAnims[index] || 1,
                      transform: [
                        {
                          translateY: (itemAnims[index] || new Animated.Value(1)).interpolate({
                            inputRange: [0, 1],
                            outputRange: [8, 0],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <View style={styles.appHeaderRow}>
                    <Text style={styles.appName}>
                      {getAppIcon(app.packageName)} {app.appName}
                    </Text>
                    <Text style={styles.appTime}>{formatDuration(app.totalTime)}</Text>
                  </View>

                  <View style={styles.appChipRow}>
                    <View style={[styles.categoryChip, { borderColor: `${barColor}66` }]}>
                      <Text style={[styles.categoryChipText, { color: barColor }]}>{category}</Text>
                    </View>
                  </View>

                  <View style={styles.appBarBackground}>
                    <View style={[styles.appBarFill, { width: `${width}%`, backgroundColor: barColor }]} />
                  </View>
                </Animated.View>
              );
            })
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Esta semana vs semana pasada</Text>

          <View style={styles.comparisonRow}>
            <View style={styles.comparisonCard}>
              <Text style={styles.comparisonLabel}>Esta semana</Text>
              <Text style={styles.comparisonValue}>{msToHours(weeklyComparison.thisWeek)}</Text>
            </View>
            <View style={styles.comparisonCard}>
              <Text style={styles.comparisonLabel}>Sem. pasada</Text>
              <Text style={styles.comparisonValue}>{msToHours(weeklyComparison.lastWeek)}</Text>
            </View>
          </View>

          <View
            style={[
              styles.deltaBadge,
              { backgroundColor: weeklyComparison.isImproving ? colors.success.soft : colors.danger.soft },
            ]}
          >
            <Text
              style={[
                styles.deltaText,
                { color: weeklyComparison.isImproving ? colors.success.text : colors.danger.text },
              ]}
            >
              {weeklyComparison.isImproving ? '↓' : '↑'}{' '}
              {Math.abs(weeklyComparison.changePercent).toFixed(1)}%
              {' '}
              {weeklyComparison.isImproving ? 'menos' : 'más'}
            </Text>
          </View>

          <View style={styles.weekBarsRow}>
            {dailyTotals.map((value, index) => {
              const barHeight = Math.max(6, (value / maxDay) * 90);
              return (
                <View key={`${index}-${value}`} style={styles.weekBarColumn}>
                  <View style={styles.weekBarTrack}>
                    <View style={[styles.weekBarFill, { height: barHeight }]} />
                  </View>
                  <Text style={styles.weekBarLabel}>{DAYS[index]}</Text>
                </View>
              );
            })}
          </View>

          <Text style={styles.weekTotalText}>Total semana: {formatDuration(totalScreenTimeWeek)}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Límite diario</Text>

          <View style={styles.limitRow}>
            <TouchableOpacity style={styles.circleButton} onPress={() => onChangeLimit(-1)}>
              <Text style={styles.circleButtonText}>−</Text>
            </TouchableOpacity>

            <Text style={styles.limitDisplay}>{Math.round(screenTimeLimit / 3600000)}h por día</Text>

            <TouchableOpacity style={styles.circleButton} onPress={() => onChangeLimit(1)}>
              <Text style={styles.circleButtonText}>+</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.limitHint}>Te avisaremos cuando llegues al límite</Text>
        </View>

        <Text style={styles.footerNote}>
          Los datos se obtienen del sistema Android.{"\n"}
          En modo desarrollo se muestran datos de ejemplo.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.base,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  headerRow: {
    marginTop: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerDate: {
    color: colors.text.secondary,
    fontSize: 13,
    marginTop: 2,
    textTransform: 'capitalize',
  },
  refreshButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.bg.surface1,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshText: {
    fontSize: 18,
  },
  card: {
    backgroundColor: colors.bg.surface1,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  sectionTitle: {
    color: colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 10,
  },
  mainNumber: {
    color: colors.text.primary,
    fontSize: 42,
    fontWeight: '800',
  },
  sectionSubtitle: {
    marginTop: 4,
    marginBottom: 10,
    color: colors.text.secondary,
    fontSize: 12,
  },
  progressBackground: {
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.bg.surface2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  limitInfo: {
    marginTop: 8,
    color: colors.text.secondary,
    fontSize: 12,
  },
  limitWarning: {
    marginTop: 10,
    backgroundColor: colors.danger.soft,
    borderWidth: 1,
    borderColor: colors.danger.DEFAULT,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  limitWarningText: {
    color: colors.danger.text,
    fontSize: 12,
    fontWeight: '700',
  },
  appItem: {
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  appHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  appName: {
    flex: 1,
    color: colors.text.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  appTime: {
    color: colors.text.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  appChipRow: {
    marginTop: 6,
    marginBottom: 6,
    flexDirection: 'row',
  },
  categoryChip: {
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: colors.bg.surface2,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  categoryChipText: {
    textTransform: 'capitalize',
    fontSize: 12,
    fontWeight: '700',
  },
  appBarBackground: {
    height: 7,
    borderRadius: 999,
    backgroundColor: colors.bg.surface2,
    overflow: 'hidden',
  },
  appBarFill: {
    height: 7,
    borderRadius: 999,
  },
  comparisonRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  comparisonCard: {
    flex: 1,
    backgroundColor: colors.bg.surface2,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 12,
    padding: 10,
  },
  comparisonLabel: {
    color: colors.text.secondary,
    fontSize: 12,
  },
  comparisonValue: {
    color: colors.text.primary,
    marginTop: 4,
    fontSize: 24,
    fontWeight: '800',
  },
  deltaBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 10,
  },
  deltaText: {
    fontSize: 12,
    fontWeight: '800',
  },
  weekBarsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  weekBarColumn: {
    alignItems: 'center',
    width: 32,
  },
  weekBarTrack: {
    width: 18,
    height: 92,
    borderRadius: 7,
    backgroundColor: colors.bg.surface2,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  weekBarFill: {
    width: '100%',
    borderRadius: 7,
    backgroundColor: colors.brand.primary,
  },
  weekBarLabel: {
    marginTop: 6,
    color: colors.text.secondary,
    fontSize: 12,
    fontWeight: '600',
  },
  weekTotalText: {
    marginTop: 10,
    color: colors.text.secondary,
    fontSize: 12,
  },
  limitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  circleButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.bg.surface2,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleButtonText: {
    color: colors.text.primary,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
  },
  limitDisplay: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  limitHint: {
    color: colors.text.secondary,
    fontSize: 12,
  },
  footerNote: {
    marginTop: 4,
    textAlign: 'center',
    color: colors.text.secondary,
    fontSize: 12,
    lineHeight: 16,
  },
  errorBanner: {
    marginBottom: 10,
    backgroundColor: colors.danger.soft,
    borderWidth: 1,
    borderColor: colors.danger.DEFAULT,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  errorText: {
    color: colors.danger.text,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyText: {
    color: colors.text.secondary,
    fontSize: 13,
  },
  permissionContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  lockGlow: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.brand.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 10,
    marginBottom: 14,
  },
  lockIcon: {
    fontSize: 44,
  },
  permissionTitle: {
    color: colors.text.primary,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },
  permissionDescription: {
    marginTop: 8,
    color: colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  stepsCard: {
    width: '100%',
    marginTop: 18,
    marginBottom: 14,
    backgroundColor: colors.bg.surface1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border.default,
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 10,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: colors.text.primary,
    backgroundColor: colors.brand.primarySoft,
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: '800',
  },
  stepText: {
    color: colors.text.primary,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  fullWidth: {
    width: '100%',
  },
  primaryButton: {
    width: '100%',
    borderRadius: 24,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: colors.on.brand,
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryButton: {
    marginTop: 10,
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.brand.primary,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: colors.brand.primary,
    fontSize: 14,
    fontWeight: '700',
  },
});
