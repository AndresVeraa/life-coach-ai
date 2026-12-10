/* global jest */
process.env.TZ = 'America/Bogota';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// expo-crypto usa un módulo nativo; en Node basta con crypto.randomUUID
jest.mock('expo-crypto', () => ({
  randomUUID: () => require('crypto').randomUUID(),
}));
