-- Agenda individual de Sol con su Google Meet (2 dic 2026).
--
-- Sol atiende a sus clientes personales por Meet. Además de las citas con
-- Holman (/agendar?con=sol, con el Zoom de Holman), tiene su enlace
-- individual: /agendar?con=sol&individual=1 → solo sus horas y su sala fija
-- (`zoom_fijo`, que ahora acepta Zoom, Google Meet o Zoho Meeting). Ella misma
-- pega su enlace en el club → «Mi agenda» (hoy usa Zoho Meeting).
--
-- Requiere 20261202_hgg_agenda_cita_conjunta.sql. Se puede correr más de una vez.

-- «Mi agenda» también le devuelve su sala fija.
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
    'junto_a_nombre', (select j.nombre from hgg_agenda_anfitriones j where j.id = f.junto_a),
    'sala', f.zoom_fijo
  )
  from hgg_agenda_anfitriones f
  where f.id <> 'holman'
    and lower(coalesce(f.correo_panel, f.correo)) = lower(coalesce(auth.jwt() ->> 'email', ''))
  limit 1;
$$;

-- Guarda su sala fija (Google Meet, Zoho Meeting o Zoom); vacío la quita.
create or replace function hgg_mi_sala_guardar(p_url text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text := nullif(trim(coalesce(p_url, '')), '');
begin
  if v_url is not null and v_url !~* '^https://(meet\.google\.com/|meet\.zoho\.[a-z.]+/|meeting\.zoho\.[a-z.]+/|([a-z0-9-]+\.)?zoom\.us/)' then
    raise exception 'El enlace debe ser de Zoho Meeting, Google Meet o Zoom.';
  end if;
  update hgg_agenda_anfitriones
     set zoom_fijo = v_url
   where id <> 'holman' and lower(coalesce(correo_panel, correo)) = lower(coalesce(auth.jwt() ->> 'email', ''));
  return found;
end;
$$;

revoke all on function hgg_mi_anfitrion() from public, anon;
revoke all on function hgg_mi_sala_guardar(text) from public, anon;
grant execute on function hgg_mi_anfitrion() to authenticated;
grant execute on function hgg_mi_sala_guardar(text) to authenticated;
