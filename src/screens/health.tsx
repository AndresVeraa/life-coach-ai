import React from 'react';
import { View } from 'react-native';
import { HealthScreen } from '../features/health/HealthScreen';
import { useTheme } from '@/theme/ThemeContext';

export default function Health() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg.base }}>
      <HealthScreen />
    </View>
  );
}
