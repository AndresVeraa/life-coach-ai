-- ============================================================
-- Life Coach AI — Migración limpia completa
-- 002_full_schema.sql
-- Ejecutar en Supabase SQL Editor
-- ============================================================

-- ⚠️  ADVERTENCIA: este bloque BORRA todas las tablas y sus datos.
-- Solo para instalar desde cero. NUNCA lo vuelvas a ejecutar en un proyecto con usuarios.
-- Para cambios posteriores usa migraciones nuevas (003+) que no borren datos.
-- ── 0. Limpiar esquema anterior ────────────────────────────
drop table if exists public.sync_metadata cascade;
drop table if exists public.audit_sessions cascade;
drop table if exists public.distractions cascade;
drop table if exists public.coach_conversations cascade;
drop table if exists public.sleep_records cascade;
drop table if exists public.habit_logs cascade;
drop table if exists public.habits cascade;
drop table if exists public.tasks cascade;
drop table if exists public.subject_schedules cascade;
drop table if exists public.subjects cascade;
drop table if exists public.university_semesters cascade;
drop table if exists public.user_profiles cascade;

-- ── 1. user_profiles ───────────────────────────────────────
create table public.user_profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  name        text,
  avatar_url  text,
  created_at  timestamptz default now()
);

-- ── 2. tasks ───────────────────────────────────────────────
create table public.tasks (
  id                   text primary key,
  user_id              uuid not null references auth.users(id) on delete cascade,
  title                text not null,
  description          text,
  completed            boolean default false,
  category             text,
  priority             text check (priority in ('low','medium','high')),
  frequency            text check (frequency in ('once','daily','weekly','monthly')),
  reminder_time        text,
  scheduled_timestamp  bigint,
  created_at           bigint,
  updated_at           bigint
);

-- ── 3. habits ──────────────────────────────────────────────
-- Separamos hábitos de tareas: los hábitos son recurrentes y
-- tienen su propio log diario de cumplimiento.
create table public.habits (
  id             text primary key,
  user_id        uuid not null references auth.users(id) on delete cascade,
  title          text not null,
  category       text,                          -- Cuerpo, Mente, Salud, Carrera...
  frequency      text check (frequency in ('daily','weekly','monthly')),
  reminder_time  text,
  icon           text,
  active         boolean default true,
  created_at     bigint,
  updated_at     bigint
);

-- ── 4. habit_logs ──────────────────────────────────────────
create table public.habit_logs (
  id         text primary key,
  habit_id   text not null references public.habits(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  date       text not null,                     -- 'YYYY-MM-DD'
  completed  boolean default false,
  logged_at  bigint,
  unique (habit_id, date)                       -- un log por hábito por día
);

-- ── 5. sleep_records ───────────────────────────────────────
create table public.sleep_records (
  id         text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  date       text not null,
  bed_time   text,
  wake_time  text,
  duration   numeric,
  quality    text check (quality in ('malo','regular','bueno','excelente')),
  notes      text
);

-- ── 6. coach_conversations ─────────────────────────────────
create table public.coach_conversations (
  id          text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  session_id  text,
  role        text check (role in ('user','assistant','system')),
  content     text,
  created_at  timestamptz default now()
);

-- ── 7. audit_sessions ──────────────────────────────────────
create table public.audit_sessions (
  id          text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  date        text,
  total_time  integer,
  data        jsonb
);

-- ── 8. distractions ────────────────────────────────────────
create table public.distractions (
  id           text primary key,
  user_id      uuid not null references auth.users(id) on delete cascade,
  category     text,
  description  text,
  date         text,
  duration     integer
);

-- ── 9. university_semesters ────────────────────────────────
create table public.university_semesters (
  id          text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,                    -- 'Semestre 2026-1'
  start_date  text,
  end_date    text,
  active      boolean default true,
  created_at  bigint
);

-- ── 10. subjects ───────────────────────────────────────────
create table public.subjects (
  id           text primary key,
  semester_id  text not null references public.university_semesters(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  code         text,                            -- '157406'
  name         text not null,
  credits      integer,
  type         text check (type in ('tecnica','matematica','teorica','humanistica','laboratorio')),
  color        text,
  teacher      text,
  created_at   bigint
);

-- ── 11. subject_schedules ──────────────────────────────────
create table public.subject_schedules (
  id          text primary key,
  subject_id  text not null references public.subjects(id) on delete cascade,
  day         text check (day in ('lun','mar','mie','jue','vie','sab')),
  start_time  text,                             -- '09:00'
  end_time    text,                             -- '11:59'
  room        text
);

-- ── 12. sync_metadata ──────────────────────────────────────
create sequence if not exists sync_metadata_id_seq;

create table public.sync_metadata (
  id                bigint primary key default nextval('sync_metadata_id_seq'),
  user_id           uuid not null references auth.users(id) on delete cascade,
  table_name        text not null,
  record_id         text not null,
  last_synced_at    timestamptz,
  server_updated_at timestamptz,
  unique (user_id, table_name, record_id)
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

alter table public.user_profiles        enable row level security;
alter table public.tasks                enable row level security;
alter table public.habits               enable row level security;
alter table public.habit_logs           enable row level security;
alter table public.sleep_records        enable row level security;
alter table public.coach_conversations  enable row level security;
alter table public.audit_sessions       enable row level security;
alter table public.distractions         enable row level security;
alter table public.university_semesters enable row level security;
alter table public.subjects             enable row level security;
alter table public.subject_schedules    enable row level security;
alter table public.sync_metadata        enable row level security;

-- Política especial para user_profiles (usa `id` como FK a auth.users)
create policy "user_profiles_policy" on public.user_profiles
  for all using (
    auth.uid() = id
  ) with check (
    auth.uid() = id
  );

-- Políticas: cada usuario solo ve y modifica sus propios datos
do $$
declare
  t text;
begin
  foreach t in array array[
    'tasks','habits','habit_logs','sleep_records',
    'coach_conversations','audit_sessions','distractions',
    'university_semesters','subjects','sync_metadata'
  ]
  loop
    execute format('
      create policy "%s_policy" on public.%s
      for all using (
        auth.uid() = user_id
      ) with check (
        auth.uid() = user_id
      );', t, t);
  end loop;
end $$;

-- subject_schedules: acceso vía subject_id → subjects → user_id
create policy "subject_schedules_policy" on public.subject_schedules
  for all using (
    exists (
      select 1 from public.subjects s
      where s.id = subject_schedules.subject_id
        and s.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.subjects s
      where s.id = subject_schedules.subject_id
        and s.user_id = auth.uid()
    )
  );

-- ============================================================
-- ÍNDICES DE RENDIMIENTO
-- ============================================================

create index tasks_user_id_idx             on public.tasks(user_id);
create index tasks_scheduled_idx           on public.tasks(user_id, scheduled_timestamp);
create index habits_user_id_idx            on public.habits(user_id);
create index habit_logs_habit_date_idx     on public.habit_logs(habit_id, date);
create index habit_logs_user_date_idx      on public.habit_logs(user_id, date);
create index sleep_records_user_date_idx   on public.sleep_records(user_id, date);
create index coach_session_idx             on public.coach_conversations(user_id, session_id);
create index audit_user_date_idx           on public.audit_sessions(user_id, date);
create index subjects_semester_idx         on public.subjects(semester_id);
create index schedules_subject_idx         on public.subject_schedules(subject_id);
create index sync_user_table_idx           on public.sync_metadata(user_id, table_name);

-- ============================================================
-- TRIGGER: crear user_profile automáticamente al registrarse
-- ============================================================

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
