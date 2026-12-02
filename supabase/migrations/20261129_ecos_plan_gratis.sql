-- Plan gratis de ECOS (29 nov 2026, idea de Sol, Holman la aprobó).
--
-- Toda cuenta sin acceso al club (pasó su prueba sin activar, canceló o se le
-- cayó el pago) queda en el plan gratis: entra a su panel, ve las CLASES
-- ABIERTAS (open_to_guests: la masterclass del mes y una clase de regalo al
-- mes, a mitad de mes) y el grupo de WhatsApp del plan gratis. Lo demás sigue con candado y
-- no tiene comisión (eso ya lo decidía tieneBeneficios: solo activo,
-- profesor o cortesía).
--
-- «Clase abierta» es una sola marca para todo: la ven los invitados de
-- /ecos/invitado y las cuentas del plan gratis. Se cambia en Torre → ECOS →
-- Clases (casilla «Clase abierta»).
--
-- Al mes: la masterclass (primera semana) y una clase de regalo a mitad de mes
-- (días 15 a 21), así hay algo en vivo cada ~15 días. La clase de regalo rota
-- cada mes entre los cuatro días del horario fijo (mes mod 4): 0 lunes ventas,
-- 1 martes oratoria, 2 jueves oratoria, 3 viernes marketing. Dic 2026 → lun 21
-- (Zack), ene → mar 19 (Julio), feb → jue 18 (Holman), mar → vie 19 (Ingrid).
--
-- Se puede correr más de una vez.

-- 1. Las cuentas del plan gratis leen las clases abiertas -----------------
drop policy if exists "ecos_sessions_abiertas_read" on ecos_sessions;
create policy "ecos_sessions_abiertas_read" on ecos_sessions
  for select to authenticated using (published and open_to_guests);

-- 2. Y los dos ajustes que necesitan (nada del Zoom general) --------------
insert into ecos_settings (key, value) values ('grupo_gratis_url', '')
on conflict (key) do nothing;

drop policy if exists "ecos_settings_gratis_read" on ecos_settings;
create policy "ecos_settings_gratis_read" on ecos_settings
  for select to authenticated using (key in ('horario', 'grupo_gratis_url'));

-- 3. Entrar a una clase abierta desde el panel -----------------------------
-- Devuelve el Zoom solo desde 15 min antes hasta 3 h después (la misma
-- ventana que ecos-entrar) y cuenta la asistencia. Con Zoom propio de la clase
-- se usa ese; si no, el general del club (cambia de código cada mes).
create or replace function ecos_entrar_abierta(p_session text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  s ecos_sessions; z text;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para entrar'; end if;
  select * into s from ecos_sessions where id = p_session and published and open_to_guests;
  if s.id is null then raise exception 'Esta clase no es abierta'; end if;
  if now() < s.starts_at - interval '15 minutes' then
    return json_build_object('ok', false, 'motivo', 'temprano');
  end if;
  if now() > s.starts_at + interval '3 hours' then
    return json_build_object('ok', false, 'motivo', 'termino');
  end if;
  z := coalesce(nullif(trim(s.zoom_url), ''), (select nullif(trim(value), '') from ecos_settings where key = 'zoom_url'));
  if z is null then return json_build_object('ok', false, 'motivo', 'sin_zoom'); end if;
  begin
    perform ecos_registrar_asistencia(auth.uid(), s.id);
  exception when others then null; -- sin ficha o ya marcada: igual entra
  end;
  return json_build_object('ok', true, 'zoom', z);
end;
$$;

revoke all on function ecos_entrar_abierta(text) from public, anon;
grant execute on function ecos_entrar_abierta(text) to authenticated;

-- 4. El horario fijo abre una clase al mes ----------------------------
create or replace function ecos_programar_clases(desde date, hasta date)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  insert into ecos_sessions (id, starts_at, kind, subject, title, teacher, published, open_to_guests)
  select to_char(d, 'YYYY-MM-DD') || '-' || h.subject,
         (d + time '20:00') at time zone 'America/New_York',
         'clase', h.subject, h.title, h.teacher, true,
         extract(day from d) between 15 and 21 and (extract(month from d)::int % 4) = h.turno
  from generate_series(desde, hasta, interval '1 day') as g(dd)
  cross join lateral (select g.dd::date as d) x
  join (values
    (1, 'ventas',    'Clase de ventas',    'Zack',   0),
    (2, 'oratoria',  'Clase de oratoria',  'Julio',  1),
    (4, 'oratoria',  'Clase de oratoria',  'Holman', 2),
    (5, 'marketing', 'Clase de marketing', 'Ingrid', 3)
  ) as h(dow, subject, title, teacher, turno) on extract(isodow from d) = h.dow
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function ecos_programar_clases(date, date) from public, anon, authenticated;

-- 5. Las clases ya creadas de aquí en adelante siguen la misma rotación ---
-- Solo se abren las que tocan; no se cierra ninguna que Holman abrió a mano.
alter table ecos_sessions disable trigger ecos_sessions_guard_teacher;

update ecos_sessions s
set open_to_guests = true
from (values (1, 'ventas', 0), (2, 'oratoria', 1), (4, 'oratoria', 2), (5, 'marketing', 3)) as h(dow, subject, turno)
where s.kind = 'clase'
  and s.subject = h.subject
  and s.starts_at > now()
  and s.id = to_char((s.starts_at at time zone 'America/New_York')::date, 'YYYY-MM-DD') || '-' || s.subject
  and extract(isodow from (s.starts_at at time zone 'America/New_York')) = h.dow
  and extract(day from (s.starts_at at time zone 'America/New_York')) between 15 and 21
  and (extract(month from (s.starts_at at time zone 'America/New_York'))::int % 4) = h.turno;

alter table ecos_sessions enable trigger ecos_sessions_guard_teacher;
