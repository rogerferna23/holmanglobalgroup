-- Básico desde la masterclass (2 dic 2026, Holman lo pidió).
--
-- Quien se registra a la masterclass en /masterclass queda DENTRO del club en
-- el plan Básico (= plan gratis: la masterclass del mes, la clase de regalo y
-- el grupo de WhatsApp), no como invitado suelto. La cuenta la crea la función
-- ecos-invitado con user_metadata.plan = 'basico'.
--
-- Su prueba VIP de 7 días queda GUARDADA: no arranca sola al crear la cuenta
-- ni al abrir el panel (ClubRoute llama a ecos_unirse_prueba en cada visita).
-- La persona la activa cuando quiera con el botón «Activa tus 7 días VIP»
-- (ecos_activar_prueba). Una sola prueba por cuenta, como siempre.
--
-- Además: la prueba vuelve a 7 días (del 27 al 30 nov fueron 14 por Black
-- Friday; desde el 1 dic son 7).
--
-- Se puede correr más de una vez.

-- 1. La marca de «prueba guardada» -----------------------------------------
alter table ecos_members add column if not exists prueba_guardada boolean not null default false;

-- 2. Inscribir: respeta el Básico y la prueba guardada ----------------------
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
  v_hasta  timestamptz;
  v_basico boolean;
begin
  if p_uid is null then return; end if;

  -- De a uno: que dos registros al mismo tiempo no se pasen del cupo.
  perform pg_advisory_xact_lock(hashtext('ecos_unirse_prueba'));

  select * into v_row from ecos_members where id = p_uid;
  -- Se guarda YA: un PERFORM posterior pisa FOUND.
  v_existe := found;
  -- Una sola prueba por cuenta: quien ya la tuvo (o ya activo) no recibe otra.
  -- Y quien la tiene guardada (Básico) la abre solo con ecos_activar_prueba.
  if v_existe and (v_row.founder or v_row.prueba_hasta is not null or v_row.status <> 'pendiente'
                   or v_row.stripe_subscription_id is not null or v_row.prueba_guardada) then
    return;
  end if;

  -- Fundador mientras haya cupo y no haya pasado la fecha. Todos (fundadores
  -- tambien) reciben ademas sus dias de prueba. Vale la fecha mayor.
  v_cupo := now() < ecos_trial_end() and (ecos_founder_spots() ->> 'left')::int > 0;
  v_hasta := now() + make_interval(days => ecos_prueba_dias());
  perform set_config('ecos.sistema', '1', true);

  if v_existe then
    update ecos_members set founder = v_cupo, prueba_hasta = v_hasta where id = p_uid;
    return;
  end if;

  select * into v_user from auth.users where id = p_uid;
  if not found then return; end if;
  v_md := coalesce(v_user.raw_user_meta_data, '{}'::jsonb);

  -- Registro desde la masterclass: entra al Básico con la prueba guardada.
  v_basico := coalesce(v_md ->> 'plan', '') = 'basico';
  if v_basico then
    v_cupo := false;
    v_hasta := null;
  end if;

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
    v_hasta,
    v_basico,
    v_ref
  )
  on conflict (id) do nothing;
end;
$function$;

-- 3. «Activa tus 7 días VIP» -------------------------------------------------
create or replace function public.ecos_activar_prueba()
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_row ecos_members%rowtype;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para activar tu prueba'; end if;
  select * into v_row from ecos_members where id = auth.uid();
  if not found then raise exception 'No encontramos tu cuenta del club'; end if;
  if not v_row.prueba_guardada or v_row.prueba_hasta is not null or v_row.founder
     or v_row.status <> 'pendiente' or v_row.stripe_subscription_id is not null then
    return json_build_object('ok', false, 'motivo', 'sin_prueba');
  end if;
  perform set_config('ecos.sistema', '1', true);
  update ecos_members set prueba_guardada = false where id = auth.uid();
  perform ecos_inscribir(auth.uid(), null);
  select * into v_row from ecos_members where id = auth.uid();
  return json_build_object('ok', true, 'prueba_hasta', v_row.prueba_hasta);
end;
$function$;

revoke all on function public.ecos_activar_prueba() from public, anon;
grant execute on function public.ecos_activar_prueba() to authenticated;

-- 4. El miembro no puede tocar su marca de prueba ------------------------------
create or replace function public.ecos_members_guard_self_update()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  -- service_role (Edge Functions), admins y las funciones del sistema pueden todo.
  if auth.role() = 'service_role' or is_admin()
     or coalesce(current_setting('ecos.sistema', true), '') = '1' then
    return new;
  end if;
  -- Un miembro solo cambia lo suyo de perfil.
  new.email                  := old.email;
  new.status                 := old.status;
  new.price_usd              := old.price_usd;
  new.founder                := old.founder;
  new.teacher                := old.teacher;
  new.cortesia               := old.cortesia;
  new.plan                   := old.plan;
  new.started_at             := old.started_at;
  new.current_period_end     := old.current_period_end;
  new.cancelled_at           := old.cancelled_at;
  new.inactive_since         := old.inactive_since;
  new.stripe_customer_id     := old.stripe_customer_id;
  new.stripe_subscription_id := old.stripe_subscription_id;
  new.referred_by            := old.referred_by;
  new.referral_code          := old.referral_code;
  new.referral_credited      := old.referral_credited;
  new.free_months_earned     := old.free_months_earned;
  new.free_months_used       := old.free_months_used;
  new.de_campana             := old.de_campana;
  new.campana                := old.campana;
  new.prueba_hasta           := old.prueba_hasta;
  new.prueba_guardada        := old.prueba_guardada;
  new.created_at             := old.created_at;
  return new;
end;
$function$;

-- 5. La prueba vuelve a 7 días (fin de Black Friday) -------------------------
update ecos_settings set value = '7' where key = 'prueba_dias' and value <> '7';
