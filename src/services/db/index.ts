/**
 * Punto de entrada único para todas las utilidades de base de datos.
 *
 * Ejemplo de uso:
 *   import { db } from '@/services/db';
 *   import type { TaskRecord } from '@/services/db';
 */

export { getSupabaseClient, getAnonSupabaseClient, isAuthenticated, getCurrentUserId } from './supabaseClient';
export type { SupabaseClientOptions } from './supabaseClient';
export { getSyncMetadata, updateSyncMetadata } from './supabaseClient';

export type {
  UserProfile,
  TaskRecord,
  HabitRecord,
  HabitLogRecord,
  SleepRecord,
  CoachConversation,
  AuditSession,
  DistractionRecord,
  UniversitySemester,
  SubjectRecord,
  SubjectSchedule,
  SyncMetadata,
} from './database.types';

export { SupabaseTable, db } from './database.utils';
