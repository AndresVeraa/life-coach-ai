-- ============================================================
-- Life Coach AI — 003_user_state_sync.sql
-- Migración NO destructiva (no borra tablas ni datos).
-- Ejecutar en Supabase → SQL Editor después de 002.
-- ============================================================

-- ── 1. Respaldo de datos del usuario (usado por src/services/sync/cloudSync.ts) ──
-- Una fila por usuario y store local (tareas, salud, universidad, horario, coach, auditoría).
create table if not exists public.user_state (
  user_id     uuid not null references auth.users(id) on delete cascade,
  store_key   text not null,
  data        jsonb not null,
  updated_at  bigint not null,               -- epoch en milisegundos
  primary key (user_id, store_key),
  constraint user_state_store_key_chk check (store_key in (
    'tasks-v2-storage', 'health-v3-storage', 'university-storage',
    'schedule-storage', 'coach-chat-v2-storage', 'audit-analytics-v2-storage'
  )),
  constraint user_state_size_chk check (pg_column_size(data) < 2000000)  -- ~2 MB por store
);

alter table public.user_state enable row level security;

drop policy if exists "user_state_policy" on public.user_state;
create policy "user_state_policy" on public.user_state
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── 2. Endurecer la función del trigger de registro ──────────
-- security definer sin search_path fijo es un riesgo señalado por el linter de Supabase.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

-- ── 3. RLS: el padre también debe ser del mismo usuario ──────
-- Antes un usuario podía colgar un habit_log o una materia de un id ajeno.
drop policy if exists "habit_logs_policy" on public.habit_logs;
create policy "habit_logs_policy" on public.habit_logs
  for all using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.habits h where h.id = habit_logs.habit_id and h.user_id = auth.uid())
  );

drop policy if exists "subjects_policy" on public.subjects;
create policy "subjects_policy" on public.subjects
  for all using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.university_semesters s
      where s.id = subjects.semester_id and s.user_id = auth.uid()
    )
  );
