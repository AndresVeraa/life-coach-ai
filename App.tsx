import React, { useEffect, useState, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { AppSplash, AppErrorView } from './src/shared/ui/AppSplash';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { validateAppConfig, getConfig, isEASBuild } from './src/utils/configValidator';
import {
  requestPermissions,
  scheduleDailyCoachTip,
  setupNotificationListeners,
} from './src/services/notifications/notificationService';
import { registerBackgroundSync } from './src/services/background/backgroundSync';
import { cloudSync } from './src/services/sync/cloudSync';
import { useAuthStore } from './src/features/auth/auth.store';

interface StartupErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

class StartupErrorBoundary extends React.Component<
  { children: React.ReactNode },
  StartupErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: null,
    };
  }

  static getDerivedStateFromError(error: Error): StartupErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Error inesperado al iniciar la app',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('[StartupErrorBoundary] Crash capturado:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <AppErrorView
          title="La app encontró un error"
          message={this.state.errorMessage}
          hint="Si persiste, cierra y vuelve a abrir la app."
          onRetry={() => this.setState({ hasError: false, errorMessage: null })}
        />
      );
    }

    return this.props.children;
  }
}

export default function App() {
  const [configStatus, setConfigStatus] = useState<{
    checking: boolean;
    isValid: boolean;
    errorMessage: string | null;
  }>({
    checking: true,
    isValid: false,
    errorMessage: null,
  });

  const appState = useRef(AppState.currentState);
  const cleanupListenersRef = useRef<(() => void) | null>(null);
  const unsubscribeAuthRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    // Validar configuración al startup
    const result = validateAppConfig();
    const config = getConfig();
    const inEASBuild = isEASBuild();

    // En EAS builds, mostrar info de debug
    if (inEASBuild || config.env.DEBUG_MODE) {
      console.log('[App] ========================================');
      console.log('[App] Environment:', inEASBuild ? 'EAS Build' : 'Development');
      console.log('[App] Config validation:', result.isValid ? '✓ Valid' : '✗ Invalid');
      console.log('[App] Supabase URL:', config.env.SUPABASE_URL ? '✓ present' : '✗ missing');
      console.log('[App] Supabase Key:', config.env.SUPABASE_ANON_KEY ? '✓ present' : '✗ missing');
      console.log('[App] ========================================');
    }

    if (result.warnings.length > 0 && config.env.DEBUG_MODE) {
      console.warn('⚠️ Configuration Warnings:');
      result.warnings.forEach((w) => console.warn(`  ${w}`));
    }

    // En EAS builds, ser más permisivo
    const shouldShowError = !result.isValid && !inEASBuild;

    setConfigStatus({
      checking: false,
      isValid: result.isValid || inEASBuild, // En EAS builds, asumir válido
      errorMessage: shouldShowError ? result.errors.join('\n') : null,
    });

    // Si config es válida (o estamos en EAS build), inicializar servicios
    if (result.isValid || inEASBuild) {
      initializeApp();
    }

    return () => {
      // Cleanup notification listeners
      if (cleanupListenersRef.current) {
        cleanupListenersRef.current();
      }
      // Destruir sync manager
      cloudSync.stop();
      unsubscribeAuthRef.current?.();
    };
  }, []);

  const initializeApp = async () => {
    const config = getConfig();

    try {
      // 1. Respaldo en la nube: arrancar cuando haya usuario (y en cada cambio de usuario)
      if (config.env.SUPABASE_URL && config.env.SUPABASE_ANON_KEY) {
        unsubscribeAuthRef.current = useAuthStore.subscribe((state, prev) => {
          if (state.user?.id && state.user.id !== prev.user?.id) {
            void cloudSync.start();
          }
        });
        if (useAuthStore.getState().user?.id) {
          void cloudSync.start();
        }
      } else {
        console.log('[App] Sync en la nube desactivada (faltan credenciales Supabase)');
      }
      
      // 2. Solicitar permisos de notificaciones
      const notificationGranted = await requestPermissions();
      
      if (notificationGranted) {
        // 3. Programar tip diario del coach (9:00 AM)
        await scheduleDailyCoachTip(9, 0);
        
        if (config.env.DEBUG_MODE) {
          console.log('[App] Notificaciones configuradas');
        }
      }

      // 4. Registrar background sync
      await registerBackgroundSync();
      
      if (config.env.DEBUG_MODE) {
        console.log('[App] Background sync registrado');
      }

      // 5. Configurar listeners de notificaciones (seguro para Expo Go)
      cleanupListenersRef.current = setupNotificationListeners({
        onNotificationReceived: (notification) => {
          if (config.env.DEBUG_MODE) {
            console.log('[App] Notificación recibida:', notification.request.content.title);
          }
        },
        onNotificationResponse: (response) => {
          if (config.env.DEBUG_MODE) {
            console.log('[App] Notificación tocada:', response.notification.request.content.data);
          }
          handleNotificationResponse(response);
        },
      });

      // 6. Listener para cambios de estado de la app
      const subscription = AppState.addEventListener('change', handleAppStateChange);
      
      return () => {
        subscription.remove();
      };
    } catch (err) {
      console.error('[App] Error inicializando:', err);
    }
  };

  const handleAppStateChange = (nextAppState: AppStateStatus) => {
    const config = getConfig();
    
    if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
      // App vuelve al foreground
      if (config.env.DEBUG_MODE) {
        console.log('[App] App activa, sincronizando...');
      }
      
      // Traer cambios hechos en otro dispositivo
      if (config.env.SUPABASE_URL && config.env.SUPABASE_ANON_KEY && useAuthStore.getState().user?.id) {
        void cloudSync.start();
      }
    } else if (nextAppState.match(/inactive|background/)) {
      // Subir lo pendiente antes de que el sistema suspenda la app
      void cloudSync.flush();
    }
    
    appState.current = nextAppState;
  };

  const handleNotificationResponse = (response: { notification: { request: { content: { data?: Record<string, unknown> } } } }) => {
    const data = response.notification.request.content.data;
    
    // Manejar navegación según tipo de notificación
    if (data?.type === 'task_reminder' && data?.taskId) {
      // Navegar a la tarea (implementar navegación si es necesario)
      console.log('[App] Navegar a tarea:', data.taskId);
    } else if (data?.type === 'coach_tip') {
      // Navegar al coach
      console.log('[App] Navegar al coach');
    }
  };

  // Un único splash con el tema (el de auth lo continúa en RootNavigator)
  let content: React.ReactNode;
  if (configStatus.checking) {
    content = <AppSplash />;
  } else if (!configStatus.isValid && configStatus.errorMessage) {
    // Error de configuración (solo en desarrollo local)
    content = (
      <AppErrorView
        title="Error de configuración"
        message={configStatus.errorMessage}
        hint="Revisa tu archivo .env (ver .env.example) y reinicia el servidor de Expo."
      />
    );
  } else {
    content = (
      <StartupErrorBoundary>
        <RootNavigator />
      </StartupErrorBoundary>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedStatusBar />
        {content}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/** Barra de estado según el tema activo */
const ThemedStatusBar = () => {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
};
