-- Las cuentas que creó life-probadoras (15 dic 2026) quedaron sin ficha del club:
-- el trigger de registro solo inscribe si el metadata trae WhatsApp. Sin ficha,
-- «Entrar sin contraseña» (ecos-acceso) no les mandaba el correo.
-- 1. Que la función life-probadoras pueda inscribir a quien crea.
grant execute on function public.ecos_inscribir(uuid, text) to service_role;
-- 2. Ficha para las que ya se crearon (quedan en el Básico, como toda cuenta nueva).
select u.email, public.ecos_inscribir(u.id, null) is null as inscrita
from auth.users u
where u.raw_user_meta_data ->> 'origen' = 'ecos-life'
  and not exists (select 1 from public.ecos_members m where m.id = u.id);
-- 3. Revisión.
select u.email, m.status, m.prueba_guardada
from auth.users u join public.ecos_members m on m.id = u.id
where u.raw_user_meta_data ->> 'origen' = 'ecos-life';
