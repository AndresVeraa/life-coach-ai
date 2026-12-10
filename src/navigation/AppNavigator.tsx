import React, { useEffect, useMemo } from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme, Theme } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';

import Home from '../screens/index';
import Health from '../screens/health';
import Coach from '../screens/coach';
import Audit from '../screens/audit';
import { AnalyticsScreen } from '../features/analytics/screens/AnalyticsScreen';
import { UniversityScheduleScreen } from '../features/agenda/screens/UniversityScheduleScreen';
import { ProfileScreen } from '../features/auth/screens/ProfileScreen';
import { YoScreen, YoStackParamList } from '../features/profile/YoScreen';
import { FocusScreen } from '../features/focus/FocusScreen';
import { GoalsScreen } from '../features/goals/GoalsScreen';
import { GoalDetailScreen } from '../features/goals/GoalDetailScreen';
import type { RootStackParamList } from '../features/focus/focus.types';
import { startLooseTaskMigration } from '../features/goals/looseTaskMigration';

const Stack = createNativeStackNavigator<RootStackParamList>();
const YoStack = createNativeStackNavigator<YoStackParamList>();
const Tab = createBottomTabNavigator();

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

// ── Pestañas (spec UX 4: 4 fijas, 80 px cada una a 320 px) ──
const TAB_ITEMS: Record<string, { label: string; icon: IoniconName; iconActive: IoniconName; a11y: string }> = {
  HoyTab: { label: 'Hoy', icon: 'today-outline', iconActive: 'today', a11y: 'Hoy, tu agenda del día' },
  MetasTab: { label: 'Metas', icon: 'flag-outline', iconActive: 'flag', a11y: 'Metas y rutinas' },
  CoachTab: { label: 'Coach', icon: 'chatbubble-ellipses-outline', iconActive: 'chatbubble-ellipses', a11y: 'Coach IA' },
  YoTab: { label: 'Yo', icon: 'person-circle-outline', iconActive: 'person-circle', a11y: 'Yo: perfil, salud y ajustes' },
};

function FixedTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors, typography } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: colors.bg.surface1,
        borderTopWidth: 1,
        borderTopColor: colors.border.subtle,
        paddingBottom: Math.max(insets.bottom, 8),
      }}
    >
      {state.routes.map((route, index) => {
        const item = TAB_ITEMS[route.name];
        const focused = state.index === index;
        const color = focused ? colors.brand.primary : colors.text.tertiary;

        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={item?.a11y ?? route.name}
            style={{ flex: 1, height: 56, alignItems: 'center', justifyContent: 'center' }}
          >
            <View
              style={{
                width: 56,
                height: 32,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: focused ? colors.brand.primarySoft : 'transparent',
              }}
            >
              <Ionicons name={focused ? item.iconActive : item.icon} size={24} color={color} />
            </View>
            <Text
              style={[typography.label, { color, marginTop: 2 }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {item?.label ?? route.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStackHeaderOptions = (): NativeStackNavigationOptions => {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      headerShown: true,
      headerBackTitle: 'Atrás',
      headerTintColor: colors.brand.primary,
      headerStyle: { backgroundColor: colors.bg.surface1 },
      headerTitleStyle: { fontWeight: '600', color: colors.text.primary },
      contentStyle: { backgroundColor: colors.bg.base },
    }),
    [colors]
  );
};

// ── Stack de "Yo" ──
function YoNavigator() {
  const headerOptions = useStackHeaderOptions();
  return (
    <YoStack.Navigator screenOptions={headerOptions}>
      <YoStack.Screen name="YoHome" component={YoScreen} options={{ headerShown: false }} />
      <YoStack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Editar perfil' }} />
      <YoStack.Screen name="Health" component={Health} options={{ title: 'Descanso y sueño' }} />
      <YoStack.Screen name="Analytics" component={AnalyticsScreen} options={{ title: 'Tiempo de pantalla' }} />
      <YoStack.Screen name="Audit" component={Audit} options={{ title: 'Índice de atención' }} />
    </YoStack.Navigator>
  );
}

// ── Tabs ──
function TabNavigator() {
  return (
    <Tab.Navigator tabBar={(props) => <FixedTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="HoyTab" component={Home} />
      <Tab.Screen name="MetasTab" component={GoalsScreen} />
      <Tab.Screen name="CoachTab" component={Coach} />
      <Tab.Screen name="YoTab" component={YoNavigator} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { colors, isDark } = useTheme();
  const headerOptions = useStackHeaderOptions();

  // Tareas de una sola vez → Pasos sueltos (también las que lleguen después)
  useEffect(() => startLooseTaskMigration(), []);

  // Tema de navegación alineado con los tokens (fondos, cabeceras nativas, bordes)
  const navTheme = useMemo<Theme>(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.brand.primary,
        background: colors.bg.base,
        card: colors.bg.surface1,
        text: colors.text.primary,
        border: colors.border.subtle,
        notification: colors.danger.DEFAULT,
      },
    };
  }, [colors, isDark]);

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Root" component={TabNavigator} />
        {/* Única pantalla de Universidad: se abre desde Hoy y desde Yo, y "Atrás" vuelve a donde estabas */}
        <Stack.Screen
          name="UniversitySchedule"
          component={UniversityScheduleScreen}
          options={{ ...headerOptions, title: 'Universidad' }}
        />
        <Stack.Screen name="GoalDetail" component={GoalDetailScreen} options={{ ...headerOptions, title: 'Meta' }} />
        {/* Modo Atención Plena: pantalla completa, sin pestañas */}
        <Stack.Screen
          name="Focus"
          component={FocusScreen}
          options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
