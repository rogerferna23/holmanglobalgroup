-- ECOS Life: paso de las probadoras de la app vieja (Supabase holman-rpg) a la app ECOS.
--
-- Cómo funciona:
--   1. En el proyecto viejo (holman-rpg) se corre docs/app-ecos/exportar-probadoras.sql:
--      devuelve un JSON con los datos de cada persona, por correo.
--   2. Aquí se carga con:  select life_cargar_migracion($json$ <JSON> $json$::jsonb);
--      Queda guardado en life_migracion, sin tocar a nadie todavía.
--   3. Cuando la persona entra al panel con ese mismo correo, ECOS Life llama a
--      life_reclamar(): sus datos pasan a su cuenta (perfil, hábitos, marcas, metas,
--      diario, finanzas, lectura bíblica, logros y estudio). Una sola vez.
--
-- Si la persona ya empezó ECOS Life en el panel (tiene perfil), no se pisa nada:
-- queda pendiente y se resuelve a mano.
-- Las fotos del estudio se quedan en la app vieja (se pasan solo los textos) y los
-- recordatorios se vuelven a activar en la Fase 3.

create table if not exists public.life_migracion (
  email         text primary key,
  datos         jsonb not null,
  cargado_en    timestamptz not null default now(),
  reclamado_por uuid references auth.users (id) on delete set null,
  reclamado_en  timestamptz
);
comment on table public.life_migracion is 'ECOS Life: datos de la app vieja esperando a su dueño (se reclaman por correo con life_reclamar).';

alter table public.life_migracion enable row level security;
-- Sin policies: nadie la lee desde el navegador. Solo las funciones de abajo.
revoke all on public.life_migracion from anon, authenticated;

-- Carga (o vuelve a cargar) el JSON del export. Solo desde el SQL Editor.
-- Una ficha ya reclamada no se toca; una pendiente se actualiza con los datos nuevos.
create or replace function public.life_cargar_migracion(p jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  e jsonb;
  n integer := 0;
begin
  for e in select * from jsonb_array_elements(p) loop
    insert into public.life_migracion (email, datos)
    values (lower(trim(e->>'email')), e)
    on conflict (email) do update
      set datos = excluded.datos, cargado_en = now()
      where public.life_migracion.reclamado_en is null;
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.life_cargar_migracion(jsonb) from public, anon, authenticated;

-- Pasa los datos de la app vieja a la cuenta de quien llama (por su correo).
-- Devuelve true si pasó algo.
create or replace function public.life_reclamar()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  correo text;
  d jsonb;
begin
  if uid is null then return false; end if;
  select lower(email) into correo from auth.users where id = uid;
  if correo is null then return false; end if;

  select datos into d from public.life_migracion
   where email = correo and reclamado_en is null
   for update;
  if d is null then return false; end if;

  -- Ya empezó ECOS Life en el panel: no se pisa nada.
  if exists (select 1 from public.life_profiles where id = uid) then return false; end if;

  insert into public.life_profiles
  select * from jsonb_populate_record(null::public.life_profiles, (d->'profile') || jsonb_build_object('id', uid));

  insert into public.life_habits
  select * from jsonb_populate_recordset(null::public.life_habits,
    (select jsonb_agg(x || jsonb_build_object('user_id', uid)) from jsonb_array_elements(coalesce(d->'habits', '[]')) x))
  on conflict do nothing;

  insert into public.life_habit_logs
  select * from jsonb_populate_recordset(null::public.life_habit_logs,
    (select jsonb_agg(x || jsonb_build_object('user_id', uid)) from jsonb_array_elements(coalesce(d->'habit_logs', '[]')) x))
  where habit_id in (select id from public.life_habits where user_id = uid)
  on conflict do nothing;

  insert into public.life_goals
  select * from jsonb_populate_recordset(null::public.life_goals,
    (select jsonb_agg(x || jsonb_build_object('user_id', uid)) from jsonb_array_elements(coalesce(d->'goals', '[]')) x))
  on conflict do nothing;

  insert into public.life_journal_entries
  select * from jsonb_populate_recordset(null::public.life_journal_entries,
    (select jsonb_agg(x || jsonb_build_object('user_id', uid)) from jsonb_array_elements(coalesce(d->'journal_entries', '[]')) x))
  on conflict do nothing;

  insert into public.life_movements
  select * from jsonb_populate_recordset(null::public.life_movements,
    (select jsonb_agg(x || jsonb_build_object('user_id', uid)) from jsonb_array_elements(coalesce(d->'movements', '[]')) x))
  on conflict do nothing;

  insert into public.life_bible_readings
  select * from jsonb_populate_recordset(null::public.life_bible_readings,
    (select jsonb_agg(x || jsonb_build_object('user_id', uid)) from jsonb_array_elements(coalesce(d->'bible_readings', '[]')) x))
  on conflict do nothing;

  insert into public.life_achievements
  select * from jsonb_populate_recordset(null::public.life_achievements,
    (select jsonb_agg(x || jsonb_build_object('user_id', uid)) from jsonb_array_elements(coalesce(d->'achievements', '[]')) x))
  on conflict do nothing;

  -- Estudio: los textos y enlaces; las fotos se quedan en la app vieja.
  insert into public.life_study_entries
  select * from jsonb_populate_recordset(null::public.life_study_entries,
    (select jsonb_agg(x || jsonb_build_object('user_id', uid, 'imagenes', '[]'::jsonb)) from jsonb_array_elements(coalesce(d->'study_entries', '[]')) x))
  on conflict do nothing;

  update public.life_migracion set reclamado_por = uid, reclamado_en = now() where email = correo;
  return true;
end;
$$;
revoke all on function public.life_reclamar() from public, anon;
grant execute on function public.life_reclamar() to authenticated;

-- Revisión: quién está cargado y quién ya pasó.
select email, cargado_en, reclamado_en is not null as ya_paso from public.life_migracion order by email;
