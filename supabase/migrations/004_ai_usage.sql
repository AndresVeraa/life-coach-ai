-- ============================================================
-- Life Coach AI — 004_ai_usage.sql  (NO destructiva)
-- Contador diario de mensajes al Coach IA, usado por la Edge Function coach-ai
-- para limitar el gasto por usuario.
-- ============================================================

create table if not exists public.ai_usage (
  user_id  uuid not null references auth.users(id) on delete cascade,
  day      date not null default (now() at time zone 'America/Bogota')::date,
  count    integer not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

-- El usuario puede ver su propio consumo; solo la función lo incrementa
drop policy if exists "ai_usage_select_own" on public.ai_usage;
create policy "ai_usage_select_own" on public.ai_usage
  for select using (auth.uid() = user_id);

-- Incrementa y devuelve el conteo del día para el usuario autenticado
create or replace function public.increment_ai_usage()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'America/Bogota')::date;
  new_count integer;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  insert into public.ai_usage (user_id, day, count)
  values (uid, today, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count into new_count;

  return new_count;
end;
$$;

revoke all on function public.increment_ai_usage() from public, anon;
grant execute on function public.increment_ai_usage() to authenticated;
