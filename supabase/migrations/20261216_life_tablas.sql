-- =============================================================================
-- ECOS Life dentro del club (app ECOS). Fase 1 del plan docs/app-ecos/plan-union.md
--
-- Trae las tablas de ECOS Life (que hoy viven en el Supabase holman-rpg) a la
-- base del club, con prefijo life_ para no chocar con lo que ya existe
-- (sobre todo `profiles`, que en el club guarda el rol).
--
-- Reglas:
--  - Cada fila es de su dueño (user_id = auth.uid()); nadie más la ve, ni el admin.
--  - NO hay trigger sobre auth.users: el perfil de ECOS Life lo crea la app la
--    primera vez que la persona abre «Hoy». El trigger handle_new_user del club
--    (rol member + ecos_inscribir) no se toca.
--  - NO se trae delete_my_account: en el club borrar la cuenta pide cancelar
--    antes la suscripción de Stripe (irá en una función del servidor aparte).
--  - Se puede correr más de una vez sin romper nada.
-- =============================================================================

-- 1. PERFIL DE ECOS LIFE -------------------------------------------------------
create table if not exists public.life_profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  nombre              text not null default '',
  ocupacion           text check (ocupacion is null or char_length(ocupacion) <= 80),
  tema                text not null default 'sistema'
                        check (tema in ('oscuro', 'claro', 'sistema')),
  areas               text[] not null default '{}'
                        check (areas <@ array['salud', 'espiritualidad', 'finanzas',
                                              'relaciones', 'crecimiento', 'trabajo']::text[]),
  plan_biblico        boolean not null default false,
  plan_lectura        text not null default 'variado'
                        check (plan_lectura in ('variado', 'anual', 'capitulo', 'israel', 'congregacion')),
  plan_inicio         integer,
  onboarding_completo boolean not null default false,
  creado_en           timestamptz not null default now()
);
comment on table public.life_profiles is 'ECOS Life: perfil de cada persona (nombre, tema, áreas activas, plan de lectura).';

-- 2. HÁBITOS -------------------------------------------------------------------
create table if not exists public.life_habits (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id      text not null
                 check (area_id in ('salud', 'espiritualidad', 'finanzas',
                                    'relaciones', 'crecimiento', 'trabajo')),
  nombre       text not null,
  xp           integer not null default 0 check (xp >= 0),
  dias         smallint[] not null default '{}'
                 check (dias <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  cuenta_racha boolean not null default false,
  momento      text check (momento in ('manana', 'tarde', 'noche', 'cualquiera')),
  por_dia      jsonb,
  archivado    boolean not null default false,
  orden        integer not null default 0,
  creado_en    timestamptz not null default now(),
  constraint life_habits_id_user_id_key unique (id, user_id)
);
create index if not exists life_habits_user_id_idx on public.life_habits (user_id);
comment on table public.life_habits is 'ECOS Life: hábitos con días de la semana, momento del día y XP.';

create table if not exists public.life_habit_logs (
  habit_id  uuid not null,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha     date not null,
  creado_en timestamptz not null default now(),
  constraint life_habit_logs_pkey primary key (habit_id, fecha),
  constraint life_habit_logs_habit_fkey foreign key (habit_id, user_id)
    references public.life_habits (id, user_id) on delete cascade
);
create index if not exists life_habit_logs_user_id_idx on public.life_habit_logs (user_id);
comment on table public.life_habit_logs is 'ECOS Life: qué hábitos se cumplieron y en qué fecha.';

-- 3. METAS ---------------------------------------------------------------------
create table if not exists public.life_goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id       text not null
                  check (area_id in ('salud', 'espiritualidad', 'finanzas',
                                     'relaciones', 'crecimiento', 'trabajo')),
  titulo        text not null,
  descripcion   text not null default '',
  tipo          text not null check (tipo in ('numerica', 'pasos')),
  objetivo      numeric,
  actual        numeric not null default 0,
  unidad        text not null default '',
  pasos         jsonb not null default '[]'::jsonb check (jsonb_typeof(pasos) = 'array'),
  fecha_limite  date,
  xp            integer not null default 0 check (xp >= 0),
  completada_en timestamptz,
  creado_en     timestamptz not null default now()
);
create index if not exists life_goals_user_id_idx on public.life_goals (user_id);
comment on table public.life_goals is 'ECOS Life: metas numéricas o por pasos.';

-- 4. DIARIO --------------------------------------------------------------------
create table if not exists public.life_journal_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha         date not null,
  gratitud      text not null default '',
  mejor_del_dia text not null default '',
  aprendizaje   text not null default '',
  energia       smallint not null check (energia between 1 and 5),
  creado_en     timestamptz not null default now()
);
create index if not exists life_journal_entries_user_id_idx on public.life_journal_entries (user_id);
comment on table public.life_journal_entries is 'ECOS Life: diario (gratitud, lo mejor del día, aprendizaje, energía).';

-- 5. FINANZAS PERSONALES -------------------------------------------------------
create table if not exists public.life_movements (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo      text not null check (tipo in ('ingreso', 'gasto')),
  monto     numeric(14, 2) not null check (monto > 0),
  categoria text not null default '',
  nota      text not null default '',
  fecha     date not null,
  creado_en timestamptz not null default now()
);
create index if not exists life_movements_user_id_idx on public.life_movements (user_id);
comment on table public.life_movements is 'ECOS Life: ingresos y gastos personales de cada miembro (no son las finanzas de la Torre).';

-- 6. LECTURA BÍBLICA -----------------------------------------------------------
create table if not exists public.life_bible_readings (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key      text not null
             check (key ~ '^([0-9]{1,3}_[0-9]|[ac]:[0-9]{1,4}|l:[0-9]{1,2}(:[0-9]{1,3})?)$'),
  leida_en timestamptz not null default now(),
  constraint life_bible_readings_pkey primary key (user_id, key)
);
comment on table public.life_bible_readings is 'ECOS Life: lecturas del plan bíblico marcadas como leídas.';

-- 7. LOGROS --------------------------------------------------------------------
create table if not exists public.life_achievements (
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  logro_id        text not null,
  desbloqueado_en timestamptz not null default now(),
  constraint life_achievements_pkey primary key (user_id, logro_id)
);
comment on table public.life_achievements is 'ECOS Life: logros desbloqueados y cuándo.';

-- 8. MI ESTUDIO PERSONAL -------------------------------------------------------
create table if not exists public.life_study_entries (
  id        uuid primary key,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha     date not null,
  titulo    text not null check (char_length(titulo) between 1 and 120),
  notas     text not null default '' check (char_length(notas) <= 10000),
  links     text[] not null default '{}',
  imagenes  text[] not null default '{}',
  creado_en timestamptz not null default now()
);
create index if not exists life_study_entries_user_fecha on public.life_study_entries (user_id, fecha desc);
comment on table public.life_study_entries is 'ECOS Life: estudio personal (notas, enlaces y fotos en el bucket life-estudio).';

-- 9. RECORDATORIOS (web push, mientras la app no esté en las tiendas) ----------
create table if not exists public.life_push_subscriptions (
  endpoint       text primary key,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh         text not null,
  auth           text not null,
  tz             text not null default 'America/Bogota',
  anticipacion   int not null default 0 check (anticipacion in (0, 15, 30, 60)),
  avisar_habitos boolean not null default true,
  avisar_racha   boolean not null default true,
  avisar_biblia  boolean not null default true,
  creado_en      timestamptz not null default now()
);
create index if not exists life_push_subscriptions_user on public.life_push_subscriptions (user_id);
comment on table public.life_push_subscriptions is 'ECOS Life: suscripciones de web push para recordatorios de hábitos, racha y Biblia.';

-- Registro de avisos ya enviados: solo lo usa la función del servidor.
create table if not exists public.life_notif_enviadas (
  user_id uuid not null references auth.users (id) on delete cascade,
  clave   text not null,
  fecha   date not null,
  constraint life_notif_enviadas_pkey primary key (user_id, clave, fecha)
);

-- 10. SEGURIDAD: cada fila es de su dueño ------------------------------------
do $$
declare
  t text;
  col text;
begin
  foreach t in array array[
    'life_profiles', 'life_habits', 'life_habit_logs', 'life_goals',
    'life_journal_entries', 'life_movements', 'life_bible_readings',
    'life_achievements', 'life_study_entries', 'life_push_subscriptions'
  ] loop
    col := case when t = 'life_profiles' then 'id' else 'user_id' end;
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_dueno', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (%I = (select auth.uid())) with check (%I = (select auth.uid()))',
      t || '_dueno', t, col, col);
  end loop;
end $$;

alter table public.life_notif_enviadas enable row level security;
revoke all on table public.life_notif_enviadas from anon, authenticated;

-- 11. FOTOS DEL ESTUDIO: bucket privado, carpeta por persona ------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('life-estudio', 'life-estudio', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists life_estudio_ver on storage.objects;
drop policy if exists life_estudio_subir on storage.objects;
drop policy if exists life_estudio_borrar on storage.objects;
create policy life_estudio_ver on storage.objects for select to authenticated
  using (bucket_id = 'life-estudio' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy life_estudio_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'life-estudio' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy life_estudio_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'life-estudio' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Comprobación: debe devolver 11 tablas con RLS activo.
select tablename, rowsecurity
from pg_tables
where schemaname = 'public' and tablename like 'life\_%'
order by tablename;
