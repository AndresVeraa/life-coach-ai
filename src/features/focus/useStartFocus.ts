import { useCallback } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { FocusTarget, RootStackParamList } from './focus.types';

/** Abre Modo Atención Plena a pantalla completa para esa actividad */
export function useStartFocus() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return useCallback((target: FocusTarget) => navigation.navigate('Focus', target), [navigation]);
}
