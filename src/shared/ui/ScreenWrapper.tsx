import { View, StyleProp, ViewStyle } from 'react-native';
import { SafeAreaView, Edge } from 'react-native-safe-area-context';
import { ReactNode } from 'react';

interface ScreenWrapperProps {
  children: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  /** Bordes con safe area; omite 'top' si la pantalla ya tiene header de navegación */
  edges?: Edge[];
}

export const ScreenWrapper = ({ children, className = '', style, edges }: ScreenWrapperProps) => {
  return (
    <SafeAreaView className="flex-1" style={style} edges={edges}>
      <View className={`flex-1 ${className}`}>
        {children}
      </View>
    </SafeAreaView>
  );
};
