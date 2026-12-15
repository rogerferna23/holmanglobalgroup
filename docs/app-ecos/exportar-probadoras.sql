-- Correr en el Supabase VIEJO (holman-rpg) → SQL Editor. Solo lee, no cambia nada.
-- Devuelve una sola celda con el JSON de cada persona que usa ECOS Life (tiene perfil).
-- Copia esa celda completa y pégala en el Supabase del club así:
--   select life_cargar_migracion($json$ <aquí el JSON> $json$::jsonb);
select jsonb_agg(jsonb_build_object(
  'email',           lower(u.email),
  'profile',         to_jsonb(p) - 'id',
  'habits',          coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.habits x where x.user_id = u.id), '[]'),
  'habit_logs',      coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.habit_logs x where x.user_id = u.id), '[]'),
  'goals',           coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.goals x where x.user_id = u.id), '[]'),
  'journal_entries', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.journal_entries x where x.user_id = u.id), '[]'),
  'movements',       coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.movements x where x.user_id = u.id), '[]'),
  'bible_readings',  coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.bible_readings x where x.user_id = u.id), '[]'),
  'achievements',    coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.achievements x where x.user_id = u.id), '[]'),
  'study_entries',   coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.study_entries x where x.user_id = u.id), '[]')
)) as datos
from auth.users u
join public.profiles p on p.id = u.id;

-- Para ver antes quiénes son (correo y cuántos hábitos tiene cada uno):
-- select lower(u.email), p.nombre, (select count(*) from public.habits h where h.user_id = u.id) as habitos
-- from auth.users u join public.profiles p on p.id = u.id order by 1;
