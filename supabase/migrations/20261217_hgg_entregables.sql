-- Entregables con notas por página (17 dic 2026).
--
-- Decidido con Holman:
--   · Lo que se le entrega a un cliente (manual de marca, propuesta, maqueta)
--     ya no va por WhatsApp en PDF: se sube a su «Mi proceso», el cliente lo
--     ve página por página y a la derecha deja sus notas.
--   · El equipo lee las notas en Torre → Clientes → ficha → Entregables, las
--     marca resueltas y sube la versión nueva. Las notas viejas se quedan con
--     su versión.
--   · Un entregable con varias versiones a la vez (claro / oscuro) son dos
--     filas con el mismo título y distinta «version».
--   · El cliente puede aprobar una versión. Nada más se cambia desde su lado.
--
-- El PDF va al bucket privado «procesos» (<programa_id>/<archivo>.pdf), el
-- mismo de las actas: el cliente ya lo puede leer por su policy.
--
-- Se puede correr más de una vez.

create table if not exists hgg_entregables (
  id           text primary key default gen_random_uuid()::text,
  programa_id  text not null references hgg_programas (id) on delete cascade,
  titulo       text not null,
  -- «Versión clara», «Borrador 2»… Se muestra como pestaña.
  version      text not null default 'Versión 1',
  archivo_path text not null,
  paginas      int,
  -- revision: el cliente puede dejar notas · aprobado: lo aprobó · archivado: queda de historial
  estado       text not null default 'revision' check (estado in ('revision', 'aprobado', 'archivado')),
  aprobado_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists hgg_entregables_prog_idx on hgg_entregables (programa_id, created_at);

create table if not exists hgg_entregable_notas (
  id            text primary key default gen_random_uuid()::text,
  entregable_id text not null references hgg_entregables (id) on delete cascade,
  programa_id   text not null references hgg_programas (id) on delete cascade,
  pagina        int not null default 1 check (pagina >= 1),
  texto         text not null check (length(trim(texto)) > 0),
  -- cliente: la escribió el cliente · equipo: respuesta de Holman o su equipo
  autor         text not null default 'cliente' check (autor in ('cliente', 'equipo')),
  autor_nombre  text,
  resuelta      boolean not null default false,
  created_at    timestamptz not null default now()
);
create index if not exists hgg_entregable_notas_idx on hgg_entregable_notas (entregable_id, pagina);

alter table hgg_entregables      enable row level security;
alter table hgg_entregable_notas enable row level security;

-- Holman y los admins: todo.
drop policy if exists hgg_entregables_admin on hgg_entregables;
create policy hgg_entregables_admin on hgg_entregables for all using (is_admin()) with check (is_admin());
drop policy if exists hgg_entregable_notas_admin on hgg_entregable_notas;
create policy hgg_entregable_notas_admin on hgg_entregable_notas for all using (is_admin()) with check (is_admin());

-- El cliente: ve sus entregables (los archivados no) y todas sus notas.
drop policy if exists hgg_entregables_cliente on hgg_entregables;
create policy hgg_entregables_cliente on hgg_entregables for select
  using (estado <> 'archivado' and hgg_es_mi_programa(programa_id));

drop policy if exists hgg_entregable_notas_cliente_lee on hgg_entregable_notas;
create policy hgg_entregable_notas_cliente_lee on hgg_entregable_notas for select
  using (hgg_es_mi_programa(programa_id));

-- Escribe, corrige y borra solo sus propias notas, y solo mientras la versión
-- está en revisión. La nota tiene que ser del mismo programa que el entregable.
drop policy if exists hgg_entregable_notas_cliente_escribe on hgg_entregable_notas;
create policy hgg_entregable_notas_cliente_escribe on hgg_entregable_notas for insert
  with check (
    autor = 'cliente' and resuelta = false and hgg_es_mi_programa(programa_id)
    and exists (select 1 from hgg_entregables e where e.id = entregable_id and e.programa_id = hgg_entregable_notas.programa_id and e.estado = 'revision')
  );
drop policy if exists hgg_entregable_notas_cliente_cambia on hgg_entregable_notas;
create policy hgg_entregable_notas_cliente_cambia on hgg_entregable_notas for update
  using (autor = 'cliente' and resuelta = false and hgg_es_mi_programa(programa_id))
  with check (autor = 'cliente' and resuelta = false and hgg_es_mi_programa(programa_id));
drop policy if exists hgg_entregable_notas_cliente_borra on hgg_entregable_notas;
create policy hgg_entregable_notas_cliente_borra on hgg_entregable_notas for delete
  using (autor = 'cliente' and resuelta = false and hgg_es_mi_programa(programa_id));

-- El cliente aprueba una versión.
create or replace function hgg_entregable_aprobar(p_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update hgg_entregables set estado = 'aprobado', aprobado_at = now()
  where id = p_id and estado = 'revision' and hgg_es_mi_programa(programa_id);
  if not found then raise exception 'Esta versión ya no está en revisión.'; end if;
end;
$$;
revoke all on function hgg_entregable_aprobar(text) from public, anon;
grant execute on function hgg_entregable_aprobar(text) to authenticated;
