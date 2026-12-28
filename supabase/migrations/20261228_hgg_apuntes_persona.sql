-- Torre → Sesiones: apuntes que se empiezan sin elegir a la persona, o de
-- alguien que todavía no tiene ficha de cliente.
--
--   programa_id  null = sin ficha (o por asignar).
--   persona      el nombre, cuando no hay ficha.
--   resumen      el resumen de esa sesión, para quien no tiene ficha (con ficha,
--                el resumen vive en hgg_programa_sesiones).
--
-- La seguridad no cambia: solo is_admin() lee y escribe. Correr después de
-- 20261228_hgg_apuntes_sesion.sql. Se puede correr más de una vez.

alter table hgg_apuntes_sesion alter column programa_id drop not null;
alter table hgg_apuntes_sesion add column if not exists persona text;
alter table hgg_apuntes_sesion add column if not exists resumen text;

notify pgrst, 'reload schema';
