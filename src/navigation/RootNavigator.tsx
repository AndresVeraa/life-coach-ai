import React, { useEffect, useMemo, useState } from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { useTheme } from '@/theme/ThemeContext';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AppNavigator from './AppNavigator';
import { LoginScreen } from '@/features/auth/screens/LoginScreen';
import { SignupScreen } from '@/features/auth/screens/SignupScreen';
import { useAuthStore } from '@/features/auth/auth.store';
import { AppSplash } from '@/shared/ui/AppSplash';

type AuthStackParamList = {
  Login: undefined;
  Signup: undefined;
};

const AuthStack = createNativeStackNavigator<AuthStackParamList>();

const AuthNavigator = () => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const { colors, isDark } = useTheme();
  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: colors.bg.base, primary: colors.brand.primary } };
  }, [colors, isDark]);

  const screen = useMemo(() => {
    if (mode === 'signup') {
      return <SignupScreen onNavigateToLogin={() => setMode('login')} />;
    }

    return <LoginScreen onNavigateToSignup={() => setMode('signup')} />;
  }, [mode]);

  return (
    <NavigationContainer theme={navTheme}>
      <AuthStack.Navigator screenOptions={{ headerShown: false }}>
        {mode === 'signup' ? (
          <AuthStack.Screen name="Signup">{() => screen}</AuthStack.Screen>
        ) : (
          <AuthStack.Screen name="Login">{() => screen}</AuthStack.Screen>
        )}
      </AuthStack.Navigator>
    </NavigationContainer>
  );
};

// ThemeProvider vive en App.tsx (lo comparten splash, errores y navegación)
export const RootNavigator = () => <RootNavigatorContent />;

const RootNavigatorContent = () => {
  const initialize = useAuthStore((state) => state.initialize);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    initialize();
  }, [initialize]);

  // Válvula de seguridad: si después de 10s seguimos en loading, forzar avance
  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(() => {
      const currentState = useAuthStore.getState();
      if (currentState.isLoading) {
        console.warn('[RootNavigator] Safety timeout — forzando avance desde splash');
        useAuthStore.setState({ isLoading: false, isAuthenticated: false });
      }
    }, 10000);
    return () => clearTimeout(timer);
  }, [isLoading]);

  if (isLoading) {
    return <AppSplash onRetry={() => initialize()} />;
  }

  if (!isAuthenticated) {
    return <AuthNavigator />;
  }

  return <AppNavigator />;
};

