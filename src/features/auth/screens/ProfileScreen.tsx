import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Alert, Switch, StyleSheet } from 'react-native';
import { ScreenWrapper } from '@/shared/ui/ScreenWrapper';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/theme/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { cloudSync } from '@/services/sync/cloudSync';

export const ProfileScreen = () => {
  const { user, logout, isLoading, updateProfile } = useAuth();
  const { isDark, colors, toggleTheme, rs, radius, spacing, typography } = useTheme();
  const { width } = useResponsive();

  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(user?.name || '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveName = async () => {
    if (!editedName.trim()) { Alert.alert('Error', 'El nombre no puede estar vacío'); return; }
    try { setIsSaving(true); await updateProfile({ name: editedName }); setIsEditing(false); Alert.alert('Éxito', 'Perfil actualizado'); }
    catch { Alert.alert('Error', 'No se pudo actualizar el perfil'); }
    finally { setIsSaving(false); }
  };

  const handleLogout = async () => {
    // Intentar respaldar antes; si queda algo sin subir (p. ej. sin conexión), avisar
    await cloudSync.flush();
    const pending = await cloudSync.pendingKeys();
    if (pending.length > 0) {
      Alert.alert(
        'Hay cambios sin respaldar',
        'No pudimos subir tus últimos cambios (¿sin conexión?). Si cierras sesión ahora, se perderán de este teléfono.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Cerrar de todos modos', onPress: async () => { await logout(); }, style: 'destructive' },
        ]
      );
      return;
    }
    Alert.alert('Cerrar Sesión', '¿Estás seguro de que deseas cerrar sesión?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar Sesión', onPress: async () => { await logout(); }, style: 'destructive' },
    ]);
  };

  const isWide = width > 480;

  return (
    <ScreenWrapper edges={['bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.bg.base }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { paddingHorizontal: isWide ? rs(48) : spacing.xxl, paddingVertical: rs(32), backgroundColor: colors.brand.primarySoft }]}>
          <View style={[styles.avatar, { backgroundColor: colors.bg.surface2 }]}>
            <Text style={{ fontSize: rs(40) }}>👤</Text>
          </View>
          <Text style={[styles.name, { color: colors.text.primary }]}>{user?.name || 'Usuario'}</Text>
          <Text style={[styles.email, { color: colors.text.secondary }]}>{user?.email}</Text>
          <Text style={[styles.date, { color: colors.text.tertiary }]}>
            Miembro desde {user?.created_at ? new Date(user.created_at).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) : 'N/A'}
          </Text>
        </View>
        <View style={{ paddingHorizontal: isWide ? rs(48) : spacing.xl, paddingVertical: spacing.lg }}>
          <SectionTitle label="Información Personal" colors={colors} />
          <View style={[styles.card, { backgroundColor: colors.bg.surface1, borderColor: colors.border.subtle }]}>
            <Text style={[styles.fieldLabel, { color: colors.text.tertiary }]}>NOMBRE</Text>
            {isEditing ? (
              <View style={styles.editRow}>
                <TextInput style={[styles.input, { borderColor: colors.border.default, color: colors.text.primary }]} value={editedName} onChangeText={setEditedName} placeholder="Tu nombre" placeholderTextColor={colors.text.tertiary} />
                <Pressable onPress={handleSaveName} disabled={isSaving} style={[styles.actionBtn, { backgroundColor: colors.brand.primary }]}>
                  <Text style={{ color: colors.text.inverse, fontWeight: '600' }}>{isSaving ? '...' : '✓'}</Text>
                </Pressable>
                <Pressable onPress={() => setIsEditing(false)} style={[styles.actionBtn, { backgroundColor: colors.bg.surface3 }]}>
                  <Text style={{ color: colors.text.primary, fontWeight: '600' }}>✕</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.rowBetween}>
                <Text style={[styles.value, { color: colors.text.primary }]}>{user?.name || 'No asignado'}</Text>
                <Pressable onPress={() => setIsEditing(true)}><Text style={[styles.link, { color: colors.brand.primary }]}>Editar</Text></Pressable>
              </View>
            )}
          </View>
          <View style={[styles.card, { backgroundColor: colors.bg.surface1, borderColor: colors.border.subtle }]}>
            <Text style={[styles.fieldLabel, { color: colors.text.tertiary }]}>EMAIL</Text>
            <Text style={[styles.value, { color: colors.text.primary }]}>{user?.email}</Text>
            <Text style={[styles.verified, { color: colors.success.DEFAULT }]}>Verificado ✓</Text>
          </View>
          <SectionTitle label="Configuración" colors={colors} />
          <View style={[styles.card, { backgroundColor: colors.bg.surface1, borderColor: colors.border.subtle }]}>
            <SettingRow label="Modo oscuro" sub="Cambia entre día y noche" colors={colors} right={<Switch value={isDark} onValueChange={toggleTheme} thumbColor={colors.brand.primary} trackColor={{ false: colors.border.default, true: colors.brand.primarySoft }} />} />
            <SettingRow label="Notificaciones" sub="Gestiona alertas" colors={colors} />
            <SettingRow label="Privacidad" sub="Controlar datos" colors={colors} isLast />
          </View>
          <View style={[styles.dangerCard, { backgroundColor: colors.danger.soft, borderColor: colors.danger.soft }]}>
            <Text style={[styles.dangerTitle, { color: colors.danger.DEFAULT }]}>Zona Peligrosa</Text>
            <Pressable onPress={handleLogout} disabled={isLoading} style={[styles.logoutBtn, { backgroundColor: colors.danger.DEFAULT }]}>
              <Text style={{ color: colors.text.inverse, fontWeight: '700', fontSize: 16 }}>{isLoading ? 'Cerrando...' : 'Cerrar Sesión'}</Text>
            </Pressable>
            <Text style={[styles.dangerNote, { color: colors.text.tertiary }]}>Se eliminará la sesión local. Tus datos se mantienen en la nube.</Text>
          </View>
          <Text style={[styles.footer, { color: colors.text.tertiary }]}>Life Coach AI v1.0.0</Text>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
};

const SectionTitle = ({ label, colors }: { label: string; colors: any }) => (
  <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>{label}</Text>
);

const SettingRow = ({ label, sub, colors, right, isLast }: { label: string; sub: string; colors: any; right?: any; isLast?: boolean }) => (
  <View style={[styles.settingRow, !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border.subtle }]}>
    <View style={{ flex: 1 }}>
      <Text style={[styles.settingLabel, { color: colors.text.primary }]}>{label}</Text>
      <Text style={[styles.settingSub, { color: colors.text.secondary }]}>{sub}</Text>
    </View>
    {right || <Text style={{ color: colors.text.tertiary, fontSize: 18 }}>›</Text>}
  </View>
);

const styles = StyleSheet.create({
  header: { alignItems: 'center' },
  avatar: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  name: { fontSize: 20, fontWeight: '700', marginBottom: 4 },
  email: { fontSize: 14, marginBottom: 4 },
  date: { fontSize: 12 },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, marginBottom: 12 },
  fieldLabel: { fontSize: 11, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase' },
  value: { fontSize: 16, fontWeight: '600' },
  verified: { fontSize: 12, marginTop: 4 },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 16 },
  actionBtn: { width: 40, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { fontWeight: '700', fontSize: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12, marginTop: 8 },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  settingLabel: { fontSize: 15, fontWeight: '600' },
  settingSub: { fontSize: 12, marginTop: 2 },
  dangerCard: { borderWidth: 1, borderRadius: 12, padding: 16, marginBottom: 12 },
  dangerTitle: { fontWeight: '700', fontSize: 16, marginBottom: 12 },
  logoutBtn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  dangerNote: { fontSize: 12, marginTop: 8 },
  footer: { textAlign: 'center', paddingVertical: 16, fontSize: 12 },
});
