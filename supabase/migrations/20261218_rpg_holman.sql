-- El RPG de Holman dentro del panel del club (18 dic 2026).
--
-- Su RPG (antes en el Supabase holman-rpg, tabla `progreso`) guarda todo su
-- avance en un solo JSON. Aquí vive igual, una fila por cuenta, y cada quien
-- solo ve la suya. Tener fila = el botón Life de esa cuenta abre el RPG en vez
-- de ECOS Life (hoy solo Holman). El estudio usa life_study_entries y el bucket
-- life-estudio, que ya tienen la misma forma.

create table if not exists public.rpg_progreso (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  usuario     text not null default 'holman',
  datos       jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now()
);
comment on table public.rpg_progreso is 'RPG de Holman: todo su avance en un JSON. Con fila, el botón Life de esa cuenta abre el RPG.';

alter table public.rpg_progreso enable row level security;

drop policy if exists rpg_progreso_ver on public.rpg_progreso;
drop policy if exists rpg_progreso_crear on public.rpg_progreso;
drop policy if exists rpg_progreso_cambiar on public.rpg_progreso;
create policy rpg_progreso_ver on public.rpg_progreso for select to authenticated
  using (user_id = (select auth.uid()));
create policy rpg_progreso_crear on public.rpg_progreso for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy rpg_progreso_cambiar on public.rpg_progreso for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.rpg_progreso to authenticated;
