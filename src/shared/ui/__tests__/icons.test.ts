jest.mock('@/services/notifications/notificationService', () => ({
  scheduleTaskReminder: jest.fn(async () => null),
  cancelTaskReminder: jest.fn(async () => undefined),
}));

import { AREA_ICONS, CONCEPT_ICONS, UI_ICONS } from '../icons';
import { CATEGORY_CONFIG } from '@/features/tasks/tasks.store';
import { countLabel, CONCEPTS } from '@/shared/copy/vocabulary';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const glyphs: Record<string, number> = require('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json');

describe('iconos', () => {
  it('cada área de vida tiene icono', () => {
    Object.keys(CATEGORY_CONFIG).forEach((k) => {
      expect(AREA_ICONS[k as keyof typeof AREA_ICONS]).toBeTruthy();
    });
  });

  it('todos los nombres existen en Ionicons', () => {
    const all = [...Object.values(AREA_ICONS), ...Object.values(CONCEPT_ICONS), ...Object.values(UI_ICONS)];
    all.forEach((name) => expect(glyphs).toHaveProperty([name]));
  });
});

describe('vocabulario', () => {
  it('solo hay 4 conceptos', () => {
    expect(Object.keys(CONCEPTS).sort()).toEqual(['compromiso', 'meta', 'paso', 'rutina']);
  });

  it('countLabel usa singular y plural', () => {
    expect(countLabel(1, 'paso')).toBe('1 paso');
    expect(countLabel(3, 'meta')).toBe('3 metas');
    expect(countLabel(0, 'rutina')).toBe('0 rutinas');
  });
});
