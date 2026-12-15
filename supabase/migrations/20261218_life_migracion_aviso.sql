-- ECOS Life: cuándo se le mandó a cada probadora el correo de acceso (función life-probadoras).
alter table public.life_migracion add column if not exists avisado_en timestamptz;
grant select, insert, update on public.life_migracion to service_role;
