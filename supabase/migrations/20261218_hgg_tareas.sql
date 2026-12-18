-- Pendientes del equipo (18 dic 2026).
--
-- Decidido con Holman:
--   · Holman y Sol necesitan un solo lugar para ponerse de acuerdo en lo que
--     falta entregarle a cada cliente (p. ej. Arelis Visión), quién lo lleva
--     y en qué va. Algo como el tablero de Flow en DelegaWork, pero en la
--     plataforma.
--   · Holman lo ve en la Torre (Clientes → Pendientes); Sol en su panel del
--     club (Perfil → Pendientes del equipo). Es el mismo tablero.
--   · Estados: pendiente → en curso → en revisión → hecho.
--   · El cliente es texto libre: hay clientes sin programa en la base (los de
--     DelegaWork), y Sol no lee hgg_programas.
--   · Quién ve el tablero además de los admins: hgg_tablero_equipo (por
--     correo, igual que el equipo de redes). Se arranca con Sol.
--
-- Se puede correr más de una vez.

-- 1. Quién ve el tablero ------------------------------------------------------
create table if not exists hgg_tablero_equipo (
  email       text primary key,
  nombre      text not null,
  created_at  timestamptz not null default now()
);

create or replace function hgg_es_del_tablero()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select is_admin() or exists (
    select 1 from hgg_tablero_equipo
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function hgg_es_del_tablero() from public, anon;
grant execute on function hgg_es_del_tablero() to authenticated;

-- 2. Tareas y su conversación ---------------------------------------------------
create table if not exists hgg_tareas (
  id            text primary key default gen_random_uuid()::text,
  titulo        text not null check (length(trim(titulo)) > 0),
  detalle       text,
  -- «Arelis Visión», «Interno»… Texto libre.
  cliente       text,
  estado        text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'revision', 'hecho')),
  prioridad     text not null default 'normal' check (prioridad in ('alta', 'normal', 'baja')),
  -- Nombre de quien la lleva («Holman», «Sol»). Vacío = sin asignar.
  responsable   text,
  fecha_limite  date,
  creado_por    text,
  hecho_at      timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists hgg_tareas_estado_idx on hgg_tareas (estado, fecha_limite);

create table if not exists hgg_tarea_notas (
  id          text primary key default gen_random_uuid()::text,
  tarea_id    text not null references hgg_tareas (id) on delete cascade,
  texto       text not null check (length(trim(texto)) > 0),
  autor       text,
  created_at  timestamptz not null default now()
);
create index if not exists hgg_tarea_notas_idx on hgg_tarea_notas (tarea_id, created_at);

-- Fecha de cambio y fecha en que se terminó, solas.
create or replace function hgg_tareas_tocar()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if new.estado = 'hecho' and (tg_op = 'INSERT' or old.estado is distinct from 'hecho') then
    new.hecho_at := now();
  elsif new.estado <> 'hecho' then
    new.hecho_at := null;
  end if;
  return new;
end;
$$;
drop trigger if exists hgg_tareas_tocar on hgg_tareas;
create trigger hgg_tareas_tocar before insert or update on hgg_tareas
  for each row execute function hgg_tareas_tocar();

-- 3. Seguridad -----------------------------------------------------------------
alter table hgg_tablero_equipo enable row level security;
alter table hgg_tareas         enable row level security;
alter table hgg_tarea_notas    enable row level security;

drop policy if exists hgg_tablero_equipo_admin on hgg_tablero_equipo;
create policy hgg_tablero_equipo_admin on hgg_tablero_equipo for all using (is_admin()) with check (is_admin());
-- El equipo ve quiénes son (para asignar tareas).
drop policy if exists hgg_tablero_equipo_lee on hgg_tablero_equipo;
create policy hgg_tablero_equipo_lee on hgg_tablero_equipo for select using (hgg_es_del_tablero());

drop policy if exists hgg_tareas_equipo on hgg_tareas;
create policy hgg_tareas_equipo on hgg_tareas for all using (hgg_es_del_tablero()) with check (hgg_es_del_tablero());
drop policy if exists hgg_tarea_notas_equipo on hgg_tarea_notas;
create policy hgg_tarea_notas_equipo on hgg_tarea_notas for all using (hgg_es_del_tablero()) with check (hgg_es_del_tablero());

-- 4. Sol entra al tablero con el correo con el que abre el club ----------------
insert into hgg_tablero_equipo (email, nombre)
select lower(coalesce(nullif(correo_panel, ''), correo)), 'Sol'
from hgg_agenda_anfitriones
where id = 'sol' and coalesce(nullif(correo_panel, ''), correo) is not null
on conflict (email) do nothing;
