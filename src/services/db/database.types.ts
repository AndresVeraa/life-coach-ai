/**
 * Tipos TypeScript para el esquema de Supabase.
 * Basado en la migración 002_full_schema.sql
 */

// ── user_profiles ─────────────────────────────────────────
export interface UserProfile {
  id: string;
  email: string | null;
  name: string | null;
  avatar_url: string | null;
  created_at: string;
}

// ── tasks ─────────────────────────────────────────────────
export interface TaskRecord {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  completed: boolean;
  category: string | null;
  priority: 'low' | 'medium' | 'high' | null;
  frequency: 'once' | 'daily' | 'weekly' | 'monthly' | null;
  reminder_time: string | null;
  scheduled_timestamp: number | null;
  created_at: number | null;
  updated_at: number | null;
}

// ── habits ────────────────────────────────────────────────
export interface HabitRecord {
  id: string;
  user_id: string;
  title: string;
  category: string | null;
  frequency: 'daily' | 'weekly' | 'monthly' | null;
  reminder_time: string | null;
  icon: string | null;
  active: boolean;
  created_at: number | null;
  updated_at: number | null;
}

// ── habit_logs ────────────────────────────────────────────
export interface HabitLogRecord {
  id: string;
  habit_id: string;
  user_id: string;
  date: string; // 'YYYY-MM-DD'
  completed: boolean;
  logged_at: number | null;
}

// ── sleep_records ─────────────────────────────────────────
export interface SleepRecord {
  id: string;
  user_id: string;
  date: string;
  bed_time: string | null;
  wake_time: string | null;
  duration: number | null;
  quality: 'malo' | 'regular' | 'bueno' | 'excelente' | null;
  notes: string | null;
}

// ── coach_conversations ──────────────────────────────────
export interface CoachConversation {
  id: string;
  user_id: string;
  session_id: string | null;
  role: 'user' | 'assistant' | 'system';
  content: string | null;
  created_at: string;
}

// ── audit_sessions ────────────────────────────────────────
export interface AuditSession {
  id: string;
  user_id: string;
  date: string | null;
  total_time: number | null;
  data: Record<string, unknown> | null;
}

// ── distractions ────────────────────────────────────────
export interface DistractionRecord {
  id: string;
  user_id: string;
  category: string | null;
  description: string | null;
  date: string | null;
  duration: number | null;
}

// ── university_semesters ──────────────────────────────────
export interface UniversitySemester {
  id: string;
  user_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  active: boolean;
  created_at: number | null;
}

// ── subjects ──────────────────────────────────────────────
export interface SubjectRecord {
  id: string;
  semester_id: string;
  user_id: string;
  code: string | null;
  name: string;
  credits: number | null;
  type: 'tecnica' | 'matematica' | 'teorica' | 'humanistica' | 'laboratorio' | null;
  color: string | null;
  teacher: string | null;
  created_at: number | null;
}

// ── subject_schedules ─────────────────────────────────────
export interface SubjectSchedule {
  id: string;
  subject_id: string;
  day: 'lun' | 'mar' | 'mie' | 'jue' | 'vie' | 'sab' | null;
  start_time: string | null; // 'HH:MM'
  end_time: string | null;   // 'HH:MM'
  room: string | null;
}

// ── sync_metadata ─────────────────────────────────────────
export interface SyncMetadata {
  id: number;
  user_id: string;
  table_name: string;
  record_id: string;
  last_synced_at: string | null;
  server_updated_at: string | null;
}
