import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Animated, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/theme/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';

interface SignupScreenProps { onNavigateToLogin?: () => void; }

export const SignupScreen = ({ onNavigateToLogin }: SignupScreenProps) => {
  const { signup, isSigningUp, error, clearError } = useAuth();
  const { colors, rs, radius, spacing, typography } = useTheme();
  const { width } = useResponsive();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreeToTerms, setAgreeToTerms] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const buttonScale = useRef(new Animated.Value(1)).current;

  const animatePress = (toValue: number) => { Animated.spring(buttonScale, { toValue, useNativeDriver: true, speed: 30, bounciness: 6 }).start(); };
  const validateEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  const handleSignup = useCallback(async () => {
    setValidationError(''); clearError();
    if (!name.trim()) { setValidationError('Por favor ingresa tu nombre'); return; }
    if (!email.trim()) { setValidationError('Escribe tu correo electrónico'); return; }
    if (!validateEmail(email)) { setValidationError('Ese correo no parece válido. Revísalo'); return; }
    if (!password) { setValidationError('Por favor crea una contraseña'); return; }
    if (password.length < 6) { setValidationError('La contraseña debe tener al menos 6 caracteres'); return; }
    if (password !== confirmPassword) { setValidationError('Las contraseñas no coinciden'); return; }
    if (!agreeToTerms) { setValidationError('Debes aceptar los Términos de Servicio'); return; }
    const { success, error: signupError } = await signup(email, password, name);
    if (!success) setValidationError(signupError || 'Error al crear la cuenta');
  }, [name, email, password, confirmPassword, agreeToTerms, signup, clearError]);

  const errorMessage = error || validationError;
  const commonInput = (field: string, value: string, onChange: (v: string) => void, opts: any = {}) => (
    <View style={styles.fieldGroup}>
      <Text style={[styles.label, { color: colors.text.primary, ...typography.label }]}>{opts.label}</Text>
      <View style={styles.wrap}>
        <TextInput
          style={[styles.input, {
            backgroundColor: colors.bg.surface2,
            borderColor: focusedField === field ? colors.brand.primary : colors.border.subtle,
            borderRadius: radius.md, color: colors.text.primary, fontSize: typography.body.fontSize,
          }]}
          placeholder={opts.placeholder} placeholderTextColor={colors.text.tertiary}
          secureTextEntry={opts.secure || false} keyboardType={opts.keyboard || 'default'}
          autoCapitalize={opts.autoCapitalize || 'words'} editable={!isSigningUp}
          value={value} onChangeText={onChange}
          accessibilityLabel={opts.label}
          onFocus={() => { setFocusedField(field); setValidationError(''); }}
          onBlur={() => setFocusedField(null)}
        />
        {opts.hasEye && (
          <TouchableOpacity
            style={styles.eye}
            onPress={() => opts.toggle && opts.toggle()}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={opts.show ? `Ocultar ${String(opts.label).toLowerCase()}` : `Mostrar ${String(opts.label).toLowerCase()}`}
          >
            <Text style={{ fontSize: rs(20) }}>{opts.show ? '🙈' : '👁️'}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.bg.base }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingHorizontal: width > 480 ? rs(48) : spacing.xl, paddingVertical: rs(28) }]}>
          <View style={styles.header}>
            <View style={[styles.bubble, { backgroundColor: colors.bg.surface2, borderColor: colors.border.default, width:rs(88), height:rs(88), borderRadius:rs(88)/2 }]}>
              <Text style={{fontSize:rs(42)}}>🤖</Text>
            </View>
            <Text style={[styles.title, { color: colors.text.primary, ...typography.h1 }]}>Crear Cuenta</Text>
            <Text style={[styles.subtitle, { color: colors.text.secondary }]}>Únete a Life Coach AI</Text>
          </View>
          <View style={[styles.card, { backgroundColor: colors.bg.surface1, borderColor: colors.border.subtle, borderRadius: radius.lg, padding: width > 480 ? rs(24) : spacing.lg }]}>
            {!!errorMessage && (
              <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.errorBox, { backgroundColor: colors.danger.soft, borderColor: colors.danger.DEFAULT }]}>
                <Text style={[styles.errorText, { color: colors.danger.text }]}>{errorMessage}</Text>
              </View>
            )}
            {commonInput('name', name, setName, { label: 'Nombre', placeholder: 'Tu nombre' })}
            {commonInput('email', email, setEmail, { label: 'Correo electrónico', placeholder: 'tu@email.com', keyboard: 'email-address', autoCapitalize: 'none' })}
            {commonInput('password', password, setPassword, { label: 'Contraseña', placeholder: '••••••••', secure: !showPassword, hasEye: true, show: showPassword, toggle: () => setShowPassword(p => !p) })}
            {commonInput('confirm', confirmPassword, setConfirmPassword, { label: 'Confirmar contraseña', placeholder: '••••••••', secure: !showConfirmPassword, hasEye: true, show: showConfirmPassword, toggle: () => setShowConfirmPassword(p => !p) })}
            <TouchableOpacity
              style={styles.termsRow}
              onPress={() => setAgreeToTerms(!agreeToTerms)}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agreeToTerms }}
              accessibilityLabel="Acepto los Términos de Servicio y la Política de Privacidad"
            >
              <View style={[styles.checkbox, { borderColor: colors.border.default, backgroundColor: colors.bg.surface2 }, agreeToTerms && { backgroundColor: colors.brand.primary, borderColor: colors.brand.primary }]}>
                {agreeToTerms && <Text style={{ color: colors.text.inverse, fontSize: 13, fontWeight: '800' }}>✓</Text>}
              </View>
              <Text style={[styles.termsText, { color: colors.text.secondary }]}>Acepto los Términos de Servicio y Política de Privacidad</Text>
            </TouchableOpacity>
            <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
              <TouchableOpacity onPress={handleSignup} disabled={isSigningUp} activeOpacity={0.9} accessibilityRole="button" accessibilityLabel="Crear cuenta" accessibilityState={{ disabled: isSigningUp, busy: isSigningUp }} onPressIn={() => animatePress(0.96)} onPressOut={() => animatePress(1)}>
                <LinearGradient colors={[colors.brand.primary, colors.brand.accent]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={[styles.btn, { borderRadius: radius.pill }]}>
                  {isSigningUp ? <ActivityIndicator color={colors.text.inverse} /> : <Text style={[styles.btnText, { color: colors.text.inverse, fontSize: typography.h4.fontSize }]}>Crear cuenta</Text>}
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
            <View style={styles.footerRow}>
              <Text style={[styles.secondaryText, { color: colors.text.secondary }]}>¿Ya tienes cuenta?</Text>
              <TouchableOpacity onPress={onNavigateToLogin} activeOpacity={0.7} accessibilityRole="link" accessibilityLabel="Iniciar sesión" style={styles.linkTouch}>
                <Text style={[styles.linkText, { color: colors.brand.primary }]}>Iniciar sesión</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  header: { alignItems: 'center', marginTop: 20, marginBottom: 24 },
  bubble: { borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '600' },
  subtitle: { marginTop: 6, fontSize: 14 },
  card: { borderWidth: 1 },
  errorBox: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 14 },
  errorText: { fontWeight: '600', fontSize: 13 },
  fieldGroup: { marginBottom: 14 },
  label: { fontWeight: '600', marginBottom: 8 },
  wrap: { position: 'relative' },
  input: { minHeight: 48, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, paddingRight: 52 },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 48, alignItems: 'center', justifyContent: 'center' },
  termsRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
  linkTouch: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 4 },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  termsText: { flex: 1, fontSize: 12, lineHeight: 18 },
  btn: { minHeight: 48, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  btnText: { fontWeight: '800' },
  footerRow: { marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  secondaryText: { fontSize: 13 },
  linkText: { fontWeight: '700', fontSize: 13 },
});
