import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/theme/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';

interface LoginScreenProps {
  onNavigateToSignup?: () => void;
}

export const LoginScreen = ({ onNavigateToSignup }: LoginScreenProps) => {
  const { login, isLoading, error, clearError } = useAuth();
  const { colors, shadows, rs, radius, spacing, typography } = useTheme();
  const { width } = useResponsive();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const buttonScale = useRef(new Animated.Value(1)).current;

  const animatePress = (toValue: number) => {
    Animated.spring(buttonScale, {
      toValue,
      useNativeDriver: true,
      speed: 30,
      bounciness: 6,
    }).start();
  };

  const validateEmail = (value: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  };

  const handleLogin = useCallback(async () => {
    setValidationError('');
    clearError();

    if (!email.trim()) {
      setValidationError('Por favor ingresa tu email');
      return;
    }

    if (!validateEmail(email)) {
      setValidationError('Email no válido');
      return;
    }

    if (!password) {
      setValidationError('Por favor ingresa tu contraseña');
      return;
    }

    if (password.length < 6) {
      setValidationError('La contraseña debe tener al menos 6 caracteres');
      return;
    }

    const { success, error: loginError } = await login(email, password);

    if (!success) {
      setValidationError(loginError || 'Error al iniciar sesión');
    }
  }, [email, password, login, clearError]);

  const errorMessage = error || validationError;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.base }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: width > 480 ? rs(48) : spacing.xl,
              paddingVertical: rs(28),
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View
              style={[
                styles.logoBubble,
                {
                  backgroundColor: colors.bg.surface2,
                  borderColor: colors.border.default,
                  width: rs(88),
                  height: rs(88),
                  borderRadius: rs(999) / 2,
                },
              ]}
            >
              <Text style={[styles.logo, { fontSize: rs(42) }]}>🤖</Text>
            </View>
            <Text style={[styles.title, { color: colors.text.primary, ...typography.h1 }]}>
              Life Coach AI
            </Text>
            <Text style={[styles.subtitle, { color: colors.text.secondary }]}>
              Inicia sesión para continuar
            </Text>
          </View>

          {/* Form */}
          <View
            style={[
              styles.formCard,
              {
                backgroundColor: colors.bg.surface1,
                borderColor: colors.border.subtle,
                borderRadius: radius.lg,
                padding: width > 480 ? rs(24) : spacing.lg,
              },
            ]}
          >
            {errorMessage ? (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: colors.danger.soft,
                    borderColor: colors.danger.DEFAULT,
                  },
                ]}
              >
                <Text style={[styles.errorText, { color: colors.danger.DEFAULT }]}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Email Field */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.text.primary, ...typography.label }]}>
                Email
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bg.surface2,
                    borderColor: focusedField === 'email' ? colors.brand.primary : colors.border.subtle,
                    borderRadius: radius.md,
                    color: colors.text.primary,
                    fontSize: typography.body.fontSize,
                  },
                ]}
                placeholder="tu@email.com"
                placeholderTextColor={colors.text.tertiary}
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!isLoading}
                value={email}
                onChangeText={setEmail}
                onFocus={() => {
                  setFocusedField('email');
                  setValidationError('');
                }}
                onBlur={() => setFocusedField(null)}
              />
            </View>

            {/* Password Field */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.text.primary, ...typography.label }]}>
                Contraseña
              </Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  style={[
                    styles.input,
                    styles.passwordInput,
                    {
                      backgroundColor: colors.bg.surface2,
                      borderColor: focusedField === 'password' ? colors.brand.primary : colors.border.subtle,
                      borderRadius: radius.md,
                      color: colors.text.primary,
                      fontSize: typography.body.fontSize,
                    },
                  ]}
                  placeholder="••••••••"
                  placeholderTextColor={colors.text.tertiary}
                  secureTextEntry={!showPassword}
                  editable={!isLoading}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => {
                    setFocusedField('password');
                    setValidationError('');
                  }}
                  onBlur={() => setFocusedField(null)}
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowPassword(!showPassword)}
                  activeOpacity={0.7}
                >
                  <Text style={{ fontSize: rs(20) }}>{showPassword ? '🙈' : '👁️'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Login Button */}
            <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
              <TouchableOpacity
                onPress={handleLogin}
                disabled={isLoading}
                activeOpacity={0.9}
                onPressIn={() => animatePress(0.96)}
                onPressOut={() => animatePress(1)}
              >
                <LinearGradient
                  colors={[colors.brand.primary, colors.brand.accent]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={[styles.primaryButton, { borderRadius: radius.pill }]}
                >
                  {isLoading ? (
                    <ActivityIndicator color={colors.text.inverse} />
                  ) : (
                    <Text
                      style={[
                        styles.primaryButtonText,
                        { color: colors.text.inverse, fontSize: typography.h4.fontSize },
                      ]}
                    >
                      Iniciar sesión
                    </Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>

            {/* Footer */}
            <View style={styles.footerRow}>
              <Text style={[styles.secondaryText, { color: colors.text.secondary }]}>
                ¿No tienes cuenta?
              </Text>
              <TouchableOpacity onPress={onNavigateToSignup} activeOpacity={0.7}>
                <Text style={[styles.linkText, { color: colors.brand.primary }]}>Crear una</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 26,
  },
  logoBubble: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  logo: {
    fontSize: 42,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
  },
  formCard: {
    borderWidth: 1,
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: {
    fontWeight: '600',
    fontSize: 13,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  label: {
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  passwordWrap: {
    position: 'relative',
  },
  passwordInput: {
    paddingRight: 44,
  },
  eyeButton: {
    position: 'absolute',
    right: 10,
    top: 10,
    padding: 4,
  },
  primaryButton: {
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryButtonText: {
    fontWeight: '800',
  },
  footerRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryText: {
    fontSize: 13,
  },
  linkText: {
    fontWeight: '700',
    fontSize: 13,
  },
});
