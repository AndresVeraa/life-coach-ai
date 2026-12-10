import React, { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { AppText } from './AppText';
import { UI_ICONS } from './icons';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Pie fijo (botones principales), fuera del scroll */
  footer?: ReactNode;
  /** Muestra "Atrás" junto al título (pasos internos de una misma hoja); el Atrás del sistema también lo usa */
  onBack?: () => void;
}

/**
 * Hoja inferior común: velo que cierra al tocarlo, asa, título con botón Cerrar
 * de 48 px, contenido con scroll y pie fijo sobre la zona segura.
 */
export const BottomSheet = ({ visible, onClose, title, subtitle, children, footer, onBack }: BottomSheetProps) => {
  const { colors, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onBack ?? onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end' }}
      >
        <Pressable
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.bg.overlay }}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
        />
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: '90%',
            backgroundColor: colors.bg.surface1,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            paddingBottom: Math.max(insets.bottom, spacing.lg),
          }}
        >
          <View style={{ alignItems: 'center', paddingTop: spacing.sm }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border.strong }} />
          </View>
          {title ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: onBack ? spacing.xs : spacing.lg,
                paddingRight: spacing.xs,
              }}
            >
              {onBack ? (
                <Pressable
                  onPress={onBack}
                  accessibilityRole="button"
                  accessibilityLabel="Atrás"
                  style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name={UI_ICONS.back} size={24} color={colors.text.secondary} />
                </Pressable>
              ) : null}
              <View style={{ flex: 1, paddingVertical: spacing.sm }}>
                <AppText variant="h3" accessibilityRole="header" numberOfLines={2}>
                  {title}
                </AppText>
                {subtitle ? (
                  <AppText variant="caption" tone="secondary">
                    {subtitle}
                  </AppText>
                ) : null}
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name={UI_ICONS.close} size={24} color={colors.text.secondary} />
              </Pressable>
            </View>
          ) : null}
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
