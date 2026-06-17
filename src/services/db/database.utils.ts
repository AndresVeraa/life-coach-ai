import { getSupabaseClient } from './supabaseClient';
import type { UserProfile, TaskRecord, HabitRecord, HabitLogRecord, SleepRecord, CoachConversation, AuditSession, DistractionRecord, UniversitySemester, SubjectRecord, SubjectSchedule, SyncMetadata } from './database.types';

/**
 * Helper genérico para operaciones CRUD en Supabase.
 * Incluye logging de errores y manejo de user_id para RLS.
 */
export class SupabaseTable<T extends Record<string, any>> {
  constructor(private tableName: string) {}

  private get client() {
    return getSupabaseClient();
  }

  /** Obtener todos los registros del usuario actual */
  async getAll(userId: string): Promise<T[]> {
    const { data, error } = await this.client
      .from(this.tableName)
      .select('*')
      .eq('user_id', userId);

    if (error) {
      console.error(`[Supabase] Error getAll ${this.tableName}:`, error);
      throw error;
    }
    return data as T[];
  }

  /** Obtener un registro por ID */
  async getById(id: string): Promise<T | null> {
    const { data, error } = await this.client
      .from(this.tableName)
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      console.error(`[Supabase] Error getById ${this.tableName}:`, error);
      throw error;
    }
    return data as T;
  }

  /** Insertar un nuevo registro */
  async insert(record: Omit<T, 'id'> & { id: string }): Promise<T> {
    const { data, error } = await this.client
      .from(this.tableName)
      .insert(record)
      .select()
      .single();

    if (error) {
      console.error(`[Supabase] Error insert ${this.tableName}:`, error);
      throw error;
    }
    return data as T;
  }

  /** Insertar múltiples registros */
  async insertMany(records: (Omit<T, 'id'> & { id: string })[]): Promise<T[]> {
    const { data, error } = await this.client
      .from(this.tableName)
      .insert(records)
      .select();

    if (error) {
      console.error(`[Supabase] Error insertMany ${this.tableName}:`, error);
      throw error;
    }
    return data as T[];
  }

  /** Actualizar un registro por ID */
  async update(id: string, updates: Partial<T>): Promise<T> {
    const { data, error } = await this.client
      .from(this.tableName)
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error(`[Supabase] Error update ${this.tableName}:`, error);
      throw error;
    }
    return data as T;
  }

  /** Upsert (insert o update) un registro */
  async upsert(record: T, conflictColumns?: string[]): Promise<T> {
    const { data, error } = await this.client
      .from(this.tableName)
      .upsert(record, conflictColumns ? { onConflict: conflictColumns.join(',') } : undefined)
      .select()
      .single();

    if (error) {
      console.error(`[Supabase] Error upsert ${this.tableName}:`, error);
      throw error;
    }
    return data as T;
  }

  /** Eliminar un registro por ID */
  async delete(id: string): Promise<void> {
    const { error } = await this.client.from(this.tableName).delete().eq('id', id);

    if (error) {
      console.error(`[Supabase] Error delete ${this.tableName}:`, error);
      throw error;
    }
  }
}

// ── Instances para cada tabla ─────────────────────────────
export const db = {
  userProfiles: new SupabaseTable<UserProfile>('user_profiles'),
  tasks: new SupabaseTable<TaskRecord>('tasks'),
  habits: new SupabaseTable<HabitRecord>('habits'),
  habitLogs: new SupabaseTable<HabitLogRecord>('habit_logs'),
  sleepRecords: new SupabaseTable<SleepRecord>('sleep_records'),
  coachConversations: new SupabaseTable<CoachConversation>('coach_conversations'),
  auditSessions: new SupabaseTable<AuditSession>('audit_sessions'),
  distractions: new SupabaseTable<DistractionRecord>('distractions'),
  semesters: new SupabaseTable<UniversitySemester>('university_semesters'),
  subjects: new SupabaseTable<SubjectRecord>('subjects'),
  schedules: new SupabaseTable<SubjectSchedule>('subject_schedules'),
  syncMetadata: new SupabaseTable<SyncMetadata>('sync_metadata'),
};

export type DatabaseTables = typeof db;
