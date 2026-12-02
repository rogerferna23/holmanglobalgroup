-- Citas conjuntas: Sol + Holman (2 dic 2026).
--
-- Sol, Directora Comercial, agenda Sesiones de Claridad en las que están ella
-- y Holman. Su enlace (/agendar?con=sol) muestra solo las horas en las que
-- LOS DOS están libres: su horario (lo pone ella en «Mi agenda» del club)
-- cruzado con el de Holman. La cita queda a nombre de Holman (su Zoom, que es
-- el ilimitado, y su agenda) con Sol de acompañante: bloquea a ambos y a los
-- dos les llega el aviso con la invitación de calendario.
--
-- `junto_a` en la ficha del anfitrión = «mis citas siempre son con él». Un
-- anfitrión así no se ofrece solo en la agenda general (/agendar). Si algún día
-- Sol quiere su agenda individual con su propio Zoom, se le quita `junto_a` en
-- Torre → Agenda → Equipo y funciona como Zack.
--
-- Requiere 20261031_hgg_agenda_anfitriones.sql y 20261101_hgg_anfitrion_zona.sql.
-- Se puede correr más de una vez.

alter table hgg_agenda_anfitriones add column if not exists junto_a text
  references hgg_agenda_anfitriones (id) on delete set null;
alter table hgg_agenda_anfitriones drop constraint if exists hgg_agenda_anfitriones_junto_a_check;
alter table hgg_agenda_anfitriones add constraint hgg_agenda_anfitriones_junto_a_check
  check (junto_a is null or junto_a <> id);

-- Dos correos por anfitrión: `correo` = a donde le llegan los avisos de cada
-- cita; `correo_panel` = con el que entra a ECOS (abre su «Mi agenda»).
-- null = el mismo (como Zack).
alter table hgg_agenda_anfitriones add column if not exists correo_panel text;

-- Quién acompaña la cita además de quien la da (y su Zoom).
alter table hgg_citas add column if not exists acompanante text
  references hgg_agenda_anfitriones (id);
create index if not exists hgg_citas_acompanante_idx on hgg_citas (acompanante, inicio)
  where acompanante is not null;

-- Tampoco la acompañante puede quedar en dos citas a la vez.
alter table hgg_citas drop constraint if exists hgg_citas_acompanante_sin_choque;
alter table hgg_citas add constraint hgg_citas_acompanante_sin_choque
  exclude using gist (acompanante with =, tstzrange(inicio, bloque_fin) with &&)
  where (estado <> 'cancelada' and acompanante is not null);

-- Sol entra activa, con el horario vacío: hasta que ponga sus horas en
-- «Mi agenda», su enlace no ofrece nada. Avisos a su correo de HGG; entra al
-- club con su cuenta de siempre: ese correo (correo_panel) se pone en Torre →
-- Agenda → Equipo («Entra al club con»), no aquí, para no dejarlo en el repo.
insert into hgg_agenda_anfitriones (id, nombre, correo, tipos, horario, orden, activo, junto_a)
values ('sol', 'Sol', 'sol@holmanglobalgroup.com', array['claridad'], '{}'::jsonb, 3, true, 'holman')
on conflict (id) do nothing;

-- --------------------------------------------------------------------------
-- «Mi agenda» del club: también las citas que acompaña
-- --------------------------------------------------------------------------
create or replace function hgg_mi_anfitrion()
returns json
language sql
security definer
set search_path = public
stable
as $$
  select json_build_object(
    'id', f.id, 'nombre', f.nombre, 'correo', f.correo, 'tipos', f.tipos,
    'horario', coalesce(f.horario, '{}'::jsonb), 'activo', f.activo,
    'zona', coalesce(f.zona, (select zona from hgg_agenda_ajustes where id = 1)),
    'tipos_cfg', (select tipos from hgg_agenda_ajustes where id = 1),
    'junto_a', f.junto_a,
    'junto_a_nombre', (select j.nombre from hgg_agenda_anfitriones j where j.id = f.junto_a)
  )
  from hgg_agenda_anfitriones f
  where f.id <> 'holman'
    and lower(coalesce(f.correo_panel, f.correo)) = lower(coalesce(auth.jwt() ->> 'email', ''))
  limit 1;
$$;

create or replace function hgg_mis_citas()
returns setof json
language sql
security definer
set search_path = public
stable
as $$
  select json_build_object(
    'id', c.id, 'tipo', c.tipo, 'inicio', c.inicio, 'fin', c.fin,
    'nombre', c.nombre, 'email', c.email, 'whatsapp', c.whatsapp,
    'zona_cliente', c.zona_cliente, 'motivo', c.motivo, 'ref_code', c.ref_code,
    'estado', c.estado, 'etapa', c.etapa, 'notas', c.notas, 'zoom_url', c.zoom_url,
    'anfitrion', c.anfitrion, 'acompanante', c.acompanante, 'created_at', c.created_at
  )
  from hgg_citas c
  join hgg_agenda_anfitriones f on f.id = c.anfitrion or f.id = c.acompanante
  where f.id <> 'holman'
    and lower(coalesce(f.correo_panel, f.correo)) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and c.inicio > now() - interval '60 days'
  order by c.inicio;
$$;

create or replace function hgg_mi_cita_actualizar(p_id uuid, p_estado text, p_etapa text, p_notas text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text;
begin
  select f.id into v_id from hgg_agenda_anfitriones f
  where f.id <> 'holman' and lower(coalesce(f.correo_panel, f.correo)) = lower(coalesce(auth.jwt() ->> 'email', ''));
  if v_id is null then
    raise exception 'No eres anfitrión de la agenda';
  end if;
  if p_estado not in ('agendada', 'asistio', 'no_asistio') then
    raise exception 'Estado no válido';
  end if;
  if p_etapa not in ('nuevo', 'propuesta', 'cliente', 'descartado') then
    raise exception 'Etapa no válida';
  end if;
  update hgg_citas
     set estado = p_estado, etapa = p_etapa, notas = nullif(trim(coalesce(p_notas, '')), '')
   where id = p_id and (anfitrion = v_id or acompanante = v_id) and estado <> 'cancelada';
  return found;
end;
$$;

-- Su horario semanal (lo guarda desde «Mi agenda»).
create or replace function hgg_mi_horario_guardar(p_horario jsonb)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if jsonb_typeof(p_horario) <> 'object' then
    raise exception 'Horario no válido';
  end if;
  update hgg_agenda_anfitriones
     set horario = p_horario
   where id <> 'holman' and lower(coalesce(correo_panel, correo)) = lower(coalesce(auth.jwt() ->> 'email', ''));
  return found;
end;
$$;

revoke all on function hgg_mi_horario_guardar(jsonb) from public, anon;
grant execute on function hgg_mi_horario_guardar(jsonb) to authenticated;
revoke all on function hgg_mi_anfitrion() from public, anon;
revoke all on function hgg_mis_citas() from public, anon;
revoke all on function hgg_mi_cita_actualizar(uuid, text, text, text) from public, anon;
grant execute on function hgg_mi_anfitrion() to authenticated;
grant execute on function hgg_mis_citas() to authenticated;
grant execute on function hgg_mi_cita_actualizar(uuid, text, text, text) to authenticated;

-- Para revisar
select id, nombre, correo, correo_panel, tipos, activo, junto_a, orden from hgg_agenda_anfitriones order by orden;
