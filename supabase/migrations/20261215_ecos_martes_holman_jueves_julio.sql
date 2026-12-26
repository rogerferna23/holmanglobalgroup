-- ============================================
-- MIGRACION: ECOS — la oratoria cambia de días entre profesores
-- ============================================
--
-- Holman (15 dic 2026): desde esta semana él da la oratoria de los martes
-- y Julio la de los jueves (antes era al revés). Cambia el programador
-- semanal y las clases que ya estaban creadas de hoy en adelante.

CREATE OR REPLACE FUNCTION public.ecos_programar_clases(desde date, hasta date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    (2, 'oratoria',  'Clase de oratoria',  'Holman', 1),
    (4, 'oratoria',  'Clase de oratoria',  'Julio',  2),
    (5, 'marketing', 'Clase de marketing', 'Ingrid', 3)
  ) as h(dow, subject, title, teacher, turno) on extract(isodow from d) = h.dow
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$function$

;

update ecos_sessions
set teacher = case extract(isodow from starts_at at time zone 'America/New_York')::int
                when 2 then 'Holman' when 4 then 'Julio' end
where kind = 'clase' and subject = 'oratoria'
  and starts_at > now() - interval '3 hours'
  and extract(isodow from starts_at at time zone 'America/New_York')::int in (2, 4);
