-- ============================================
-- MIGRACION: ECOS — Holman da las dos oratorias
-- ============================================
--
-- Holman (17 dic 2026): por ahora Julio no da clases en el club. Holman da
-- la oratoria de los martes y la de los jueves; en enero se decide el
-- horario. Cambia el programador semanal y las clases ya creadas de hoy en
-- adelante (avisos, panel y calendario leen `teacher` de cada clase).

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
    (4, 'oratoria',  'Clase de oratoria',  'Holman', 2),
    (5, 'marketing', 'Clase de marketing', 'Ingrid', 3)
  ) as h(dow, subject, title, teacher, turno) on extract(isodow from d) = h.dow
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$function$

;

-- Las clases que ya estaban a nombre de Julio, de hoy en adelante.
update ecos_sessions
set teacher = 'Holman', teacher_id = null
where starts_at > now() - interval '3 hours'
  and (teacher ilike 'julio%' or teacher ilike 'julito%');
