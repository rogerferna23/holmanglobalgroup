-- ============================================
-- MIGRACION: ECOS — un curso abierto también al plan Básico por un tiempo
-- ============================================
--
-- Holman (8 dic 2026): «Música que sana» (curso del club, solo VIP) queda
-- abierto también para el Básico durante diciembre, para que quienes
-- estuvieron en la masterclass del 4 dic lo puedan ver.
--
-- Regla: un curso con `abierto_hasta` en el futuro lo lee cualquier cuenta con
-- sesión (el curso y sus lecciones). Al pasar la fecha vuelve solo a ser del
-- VIP; no hay que tocar nada. Es una policy aparte: la del miembro no cambia.

alter table ecos_library add column if not exists abierto_hasta timestamptz;

-- security definer: la policy no puede leer ecos_library dentro de sí misma
-- (recursión). Una lección hereda la fecha de su curso.
create or replace function ecos_library_abierto(p_id text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((
    select c.abierto_hasta
    from ecos_library l
    join ecos_library c on c.id = coalesce(l.parent_id, l.id)
    where l.id = p_id
  ), 'epoch'::timestamptz) > now();
$$;

drop policy if exists "ecos_library_abierto_read" on ecos_library;
create policy "ecos_library_abierto_read" on ecos_library
  for select to authenticated using (published and ecos_library_abierto(id));

-- El reproductor necesita el id de la biblioteca de Bunny (no es secreto:
-- va en cada enlace de video).
drop policy if exists "ecos_settings_bunny_read" on ecos_settings;
create policy "ecos_settings_bunny_read" on ecos_settings
  for select to authenticated using (key = 'bunny_library_id');

-- Música que sana: abierto al Básico hasta el 31 de diciembre (hora de Colombia).
update ecos_library set abierto_hasta = '2027-01-01 00:00:00-05' where id = 'lib_musica_que_sana';
