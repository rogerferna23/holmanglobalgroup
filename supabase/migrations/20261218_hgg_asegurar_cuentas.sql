-- Que nadie registre antes un correo al que ya le dimos algo (revisión de
-- seguridad, 18 dic 2026: docs/seguridad/revision-2026-12.md, punto 1).
--
-- El registro del sitio no pide confirmar el correo. Las puertas que se abren
-- por correo (programa del cliente, equipo de redes, tablero de pendientes,
-- «Mi agenda» del equipo) quedaban expuestas si ese correo aún no tenía
-- cuenta: otra persona podía crearla primero. Ahora, al guardar uno de esos
-- correos, la base le pide a la función `asegurar-cuentas` que le cree la
-- cuenta sin contraseña (como la masterclass). La persona entra con su enlace
-- de un toque y nadie más puede registrar ese correo.
--
-- La llamada va por pg_net (después de guardar, no frena nada) con el secreto
-- de las tareas (ecos_privado). Se puede correr más de una vez.

create or replace function public.hgg_asegurar_cuenta()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  correo text;
  origen text := tg_argv[0];
  secreto text;
begin
  correo := lower(trim(coalesce(to_jsonb(new) ->> tg_argv[1], '')));
  if correo = '' or correo !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    return new;
  end if;
  if tg_op = 'UPDATE' and lower(trim(coalesce(to_jsonb(old) ->> tg_argv[1], ''))) = correo then
    return new;
  end if;
  -- Ya tiene cuenta: nada que hacer.
  if exists (select 1 from auth.users u where lower(u.email) = correo) then
    return new;
  end if;
  select value into secreto from ecos_privado where key = 'cron_secret';
  if secreto is null then
    return new;
  end if;
  perform net.http_post(
    url     := 'https://ugaqokaqxyvuecyfcgso.supabase.co/functions/v1/asegurar-cuentas',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-ecos-cron', secreto),
    body    := jsonb_build_object('emails', jsonb_build_array(correo), 'origen', origen)
  );
  return new;
exception when others then
  -- Nunca frenar el guardado por esto.
  raise log 'hgg_asegurar_cuenta: %', sqlerrm;
  return new;
end;
$$;

revoke all on function public.hgg_asegurar_cuenta() from public, anon, authenticated;

drop trigger if exists hgg_programas_asegurar_cuenta on hgg_programas;
create trigger hgg_programas_asegurar_cuenta
  after insert or update of email on hgg_programas
  for each row execute function public.hgg_asegurar_cuenta('programa', 'email');

drop trigger if exists hgg_programa_equipo_asegurar_cuenta on hgg_programa_equipo;
create trigger hgg_programa_equipo_asegurar_cuenta
  after insert or update of email on hgg_programa_equipo
  for each row execute function public.hgg_asegurar_cuenta('equipo-redes', 'email');

drop trigger if exists hgg_tablero_equipo_asegurar_cuenta on hgg_tablero_equipo;
create trigger hgg_tablero_equipo_asegurar_cuenta
  after insert or update of email on hgg_tablero_equipo
  for each row execute function public.hgg_asegurar_cuenta('tablero', 'email');

drop trigger if exists hgg_agenda_anfitriones_asegurar_cuenta on hgg_agenda_anfitriones;
create trigger hgg_agenda_anfitriones_asegurar_cuenta
  after insert or update of correo_panel on hgg_agenda_anfitriones
  for each row execute function public.hgg_asegurar_cuenta('agenda', 'correo_panel');

-- Comprobación: deben salir 4 triggers.
select tgname from pg_trigger where tgname like '%_asegurar_cuenta' order by 1;
