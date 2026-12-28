-- Cuaderno de sesión: los apuntes de Holman mientras atiende a un cliente.
--
-- Son privados. A diferencia de hgg_programa_sesiones (que el cliente ve en
-- «Mi progreso»), aquí no hay policy para el cliente ni para el equipo de
-- redes: solo los administradores leen y escriben.
--
-- Se puede correr más de una vez.

create table if not exists hgg_apuntes_sesion (
  id           text primary key default gen_random_uuid()::text,
  programa_id  text not null references hgg_programas (id) on delete cascade,
  fecha        date not null default current_date,
  titulo       text not null,
  estado       text not null default 'abierto' check (estado in ('abierto', 'terminado')),
  -- Plantilla, líneas por sección y preguntas (tipo Contenido en src/lib/apuntes.ts).
  contenido    jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists hgg_apuntes_sesion_prog_idx on hgg_apuntes_sesion (programa_id, fecha);

drop trigger if exists hgg_apuntes_sesion_updated_at on hgg_apuntes_sesion;
create trigger hgg_apuntes_sesion_updated_at before update on hgg_apuntes_sesion
  for each row execute function set_updated_at();

alter table hgg_apuntes_sesion enable row level security;
revoke all on hgg_apuntes_sesion from anon;

drop policy if exists hgg_apuntes_sesion_admin on hgg_apuntes_sesion;
create policy hgg_apuntes_sesion_admin on hgg_apuntes_sesion
  for all to authenticated using (is_admin()) with check (is_admin());
