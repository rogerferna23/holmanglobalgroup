-- ECOS Academy: un correo a Holman por cada persona que se anota en /academy.
--
-- Al guardar una fila en hgg_academy_lista, la base llama a la función
-- `academy-aviso` por pg_net (después de guardar: no frena el registro) con el
-- secreto de las tareas (ecos_privado), igual que hgg_asegurar_cuenta.
-- `avisado_en` evita que la misma persona se avise dos veces.
-- La función queda con «Verify JWT» activado: por eso la llamada lleva también
-- la llave pública (anon) del sitio, guardada en ecos_privado como 'anon_key':
--   insert into ecos_privado (key, value) values ('anon_key', '<VITE_SUPABASE_ANON_KEY>')
--   on conflict (key) do update set value = excluded.value;
-- Se puede correr más de una vez.

alter table hgg_academy_lista add column if not exists avisado_en timestamptz;

-- Quien se anota no puede escribir ni las notas ni la marca del aviso.
drop policy if exists "academy lista: cualquiera se anota" on hgg_academy_lista;
create policy "academy lista: cualquiera se anota" on hgg_academy_lista
  for insert to anon, authenticated with check (notas is null and avisado_en is null);

create or replace function public.hgg_academy_avisar()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  secreto text;
  publica text;
begin
  select value into secreto from ecos_privado where key = 'cron_secret';
  select value into publica from ecos_privado where key = 'anon_key';
  if secreto is null or publica is null then
    return new;
  end if;
  perform net.http_post(
    url     := 'https://ugaqokaqxyvuecyfcgso.supabase.co/functions/v1/academy-aviso',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-ecos-cron', secreto, 'Authorization', 'Bearer ' || publica),
    body    := jsonb_build_object('id', new.id),
    timeout_milliseconds := 20000
  );
  return new;
exception when others then
  -- Nunca frenar el registro por el aviso.
  raise log 'hgg_academy_avisar: %', sqlerrm;
  return new;
end;
$$;

revoke all on function public.hgg_academy_avisar() from public, anon, authenticated;

drop trigger if exists hgg_academy_lista_avisar on hgg_academy_lista;
create trigger hgg_academy_lista_avisar
  after insert on hgg_academy_lista
  for each row execute function public.hgg_academy_avisar();

-- Comprobación: debe salir 1 trigger y cuántas personas hay ya en la lista.
select (select count(*) from pg_trigger where tgname = 'hgg_academy_lista_avisar') as disparador,
       (select count(*) from hgg_academy_lista) as anotados;
