/**
 * useAuth Hook
 *
 * Hook personalizado para acceder a funcionalidad de autenticación
 * Wrapper conveniente alrededor de useAuthStore
 */

import { useAuthStore } from '@/features/auth/auth.store';

/**
 * Hook para usar autenticación en componentes
 */
export const useAuth = () => {
  const {
    user,
    session,
    isAuthenticated,
    isLoading,
    isSigningUp,
    error,
    initialize,
    login,
    signup,
    logout,
    clearError,
    updateProfile,
  } = useAuthStore();

  return {
    // Estado
    user,
    session,
    isLoading,
    isSigningUp,
    error,
    isAuthenticated,
    initialize,

    // Métodos
    login,
    signup,
    logout,
    clearError,
    updateProfile,
  };
};
