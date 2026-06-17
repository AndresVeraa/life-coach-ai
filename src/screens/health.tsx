import React from 'react';
import { View } from 'react-native';
import { HealthScreen } from '../features/health/HealthScreen';
import { colors } from '@/theme/tokens';

export default function Health() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg.base }}>
      <HealthScreen />
    </View>
  );
}
