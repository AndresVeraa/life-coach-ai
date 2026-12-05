import { View, StyleProp, ViewStyle } from 'react-native';
import { SafeAreaView, Edge } from 'react-native-safe-area-context';
import { ReactNode } from 'react';
import { useTheme } from '@/theme/ThemeContext';

interface ScreenWrapperProps {
  children: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  /** Bordes con safe area. Por defecto solo 'top'; omítelo si la pantalla ya tiene header de navegación */
  edges?: Edge[];
}

export const ScreenWrapper = ({ children, className = '', style, edges = ['top'] }: ScreenWrapperProps) => {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: colors.bg.base }, style]} edges={edges}>
      <View className={`flex-1 ${className}`}>{children}</View>
    </SafeAreaView>
  );
};
