-- Correr en el Supabase del CLUB → SQL Editor. Solo lee.
-- Cómo va cada probadora de la app vieja de ECOS Life.
select
  m.datos->'profile'->>'nombre' as nombre,
  m.email,
  case
    when m.reclamado_en is not null then '1. Ya pasó con sus datos'
    when u.id is null then '3. No ha creado la cuenta'
    when exists (select 1 from public.life_profiles p where p.id = u.id) then '4. Empezó de cero: avisarle a Jarvis'
    else '2. Creó la cuenta, falta abrir ECOS Life'
  end as estado,
  u.created_at::date as cuenta_creada,
  m.reclamado_en::date as datos_pasados
from public.life_migracion m
left join auth.users u on lower(u.email) = m.email
order by estado, nombre;
