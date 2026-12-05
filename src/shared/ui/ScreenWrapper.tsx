import { View, StyleProp, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReactNode } from 'react';

interface ScreenWrapperProps {
  children: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

export const ScreenWrapper = ({ children, className = '', style }: ScreenWrapperProps) => {
  return (
    <SafeAreaView className="flex-1" style={style}>
      <View className={`flex-1 ${className}`}>
        {children}
      </View>
    </SafeAreaView>
  );
};
