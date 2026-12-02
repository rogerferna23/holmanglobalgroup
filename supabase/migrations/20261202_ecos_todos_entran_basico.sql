-- Todos entran al Básico (2 dic 2026, Holman lo pidió).
--
-- Quien crea su cuenta en ECOS (por /ecos/entrar, por la masterclass o por
-- cualquier otro camino) entra al plan Básico: gratis y sin tarjeta. Si quiere
-- el VIP, lo empieza con 7 días gratis CON tarjeta (ecos-checkout no cobra
-- hasta el fin de la prueba). Ya no hay prueba sin tarjeta para nadie nuevo.
--
-- ecos_inscribir deja toda ficha nueva con prueba_guardada = true, y a una
-- ficha vieja que nunca tuvo prueba (pendiente, sin fundador, sin prueba_hasta)
-- se la guarda en vez de abrírsela. Quien ya está en su prueba la conserva.
-- La ventana de fundadores (trial_end) ya pasó; se respeta igual por si se
-- reabre.
--
-- Se puede correr más de una vez.

create or replace function public.ecos_inscribir(p_uid uuid, p_ref text default null::text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user   auth.users%rowtype;
  v_md     jsonb;
  v_row    ecos_members%rowtype;
  v_cupo   boolean;
  v_ref    uuid;
  v_existe boolean;
begin
  if p_uid is null then return; end if;

  -- De a uno: que dos registros al mismo tiempo no se pasen del cupo.
  perform pg_advisory_xact_lock(hashtext('ecos_unirse_prueba'));

  select * into v_row from ecos_members where id = p_uid;
  -- Se guarda YA: un PERFORM posterior pisa FOUND.
  v_existe := found;
  -- Quien ya tuvo prueba, ya pagó o ya la tiene guardada: nada que hacer.
  if v_existe and (v_row.founder or v_row.prueba_hasta is not null or v_row.status <> 'pendiente'
                   or v_row.stripe_subscription_id is not null or v_row.prueba_guardada) then
    return;
  end if;

  -- Fundador solo mientras haya cupo y no haya pasado la fecha (ya cerró).
  v_cupo := now() < ecos_trial_end() and (ecos_founder_spots() ->> 'left')::int > 0;
  perform set_config('ecos.sistema', '1', true);

  if v_existe then
    -- Ficha vieja sin prueba: se le guarda (la empieza con tarjeta).
    update ecos_members
      set founder = v_cupo,
          prueba_hasta = case when v_cupo then now() + make_interval(days => ecos_prueba_dias()) else null end,
          prueba_guardada = not v_cupo
      where id = p_uid;
    return;
  end if;

  select * into v_user from auth.users where id = p_uid;
  if not found then return; end if;
  v_md := coalesce(v_user.raw_user_meta_data, '{}'::jsonb);

  -- Quien lo trajo: el que se pasa, o el que quedo guardado en el registro.
  if nullif(trim(coalesce(p_ref, v_md ->> 'ref', '')), '') is not null then
    v_ref := hgg_resolve_code(coalesce(nullif(trim(p_ref), ''), v_md ->> 'ref'));
    if v_ref = p_uid then v_ref := null; end if;
  end if;

  insert into ecos_members
    (id, email, name, whatsapp, city, country, business, goal, show_in_directory, status, founder, prueba_hasta, prueba_guardada, referred_by)
  values (
    p_uid,
    v_user.email,
    nullif(trim(v_md ->> 'name'), ''),
    nullif(trim(v_md ->> 'whatsapp'), ''),
    nullif(trim(v_md ->> 'city'), ''),
    nullif(trim(v_md ->> 'country'), ''),
    nullif(trim(v_md ->> 'business'), ''),
    nullif(trim(v_md ->> 'goal'), ''),
    coalesce((v_md ->> 'show_in_directory')::boolean, true),
    'pendiente',
    v_cupo,
    case when v_cupo then now() + make_interval(days => ecos_prueba_dias()) else null end,
    not v_cupo,
    v_ref
  )
  on conflict (id) do nothing;
end;
$function$;
