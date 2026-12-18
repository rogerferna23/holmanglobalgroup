-- ============================================
-- MIGRACION: afiliados que cobran en todas las compras
-- ============================================
--
-- Holman (18 dic 2026): hay personas puntuales (la primera, Andrea, que vende
-- DelegaWork) que no son del club pero deben ganar el 10% de TODO lo que
-- compren las personas que traen, cada vez, como un embajador. El afiliado
-- normal sigue ganando solo la primera compra de cada persona.
--
-- La marca es hgg_referrers.todas; Holman la pone en Torre → ECOS →
-- Comisiones. Las comisiones ya se crean solas (ventas de manual_sales,
-- pagos mensuales por enlace, el club y DelegaWork del cron); lo único que
-- cambia es que a estos afiliados no se les corta en la primera compra.
-- Se puede correr más de una vez.

alter table hgg_referrers add column if not exists todas boolean not null default false;

comment on column hgg_referrers.todas is
  'Afiliado que cobra el 10% de todas las compras de su gente (no solo la primera). Lo marca Holman.';

CREATE OR REPLACE FUNCTION public.hgg_award_commission(p_referrer uuid, p_source text, p_source_id text, p_buyer_id uuid, p_buyer_email text, p_buyer_name text, p_concept text, p_base numeric, p_pct numeric DEFAULT 10.0)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_kind    text;
  v_previas int;
  v_id      bigint;
begin
  if p_referrer is null or p_base is null or p_base <= 0 then
    return null;
  end if;

  v_kind := hgg_referrer_kind(p_referrer);
  if v_kind is null then
    return null;  -- ya no esta habilitado para referir
  end if;

  -- Nadie cobra por su propia compra: ni por la cuenta ni por el correo
  -- (las ventas de la Torre llegan sin buyer_id).
  if p_buyer_id is not null and p_buyer_id = p_referrer then
    return null;
  end if;
  if p_buyer_email is not null and exists (
    select 1 from auth.users u
    where u.id = p_referrer and lower(u.email) = lower(trim(p_buyer_email))
  ) then
    return null;
  end if;

  -- El afiliado cobra una sola vez por cada persona que trae, salvo el que
  -- Holman marcó con «todas». El embajador, siempre.
  if v_kind = 'afiliado'
     and not coalesce((select todas from hgg_referrers where id = p_referrer), false) then
    select count(*) into v_previas
    from hgg_commissions
    where referrer_id = p_referrer
      and status <> 'anulada'
      and (
        (p_buyer_id is not null and buyer_id = p_buyer_id)
        or (p_buyer_email is not null and lower(buyer_email) = lower(p_buyer_email))
      );
    if v_previas > 0 then
      return null;
    end if;
  end if;

  insert into hgg_commissions
    (referrer_id, source, source_id, buyer_id, buyer_email, buyer_name,
     concept, base_amount, pct, amount, referrer_kind)
  values
    (p_referrer, p_source, p_source_id, p_buyer_id, p_buyer_email, p_buyer_name,
     p_concept, p_base, p_pct, round(p_base * p_pct / 100.0, 2), v_kind)
  on conflict (source, source_id) do nothing
  returning id into v_id;

  return v_id;
end;
$function$;

-- «Mi negocio» necesita saber si cobra todas para decirlo bien.
CREATE OR REPLACE FUNCTION public.hgg_my_commissions()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select json_build_object(
    'kind',      hgg_referrer_kind(auth.uid()),
    'code',      (select code from hgg_referrers where id = auth.uid()),
    'todas',     coalesce((select todas from hgg_referrers where id = auth.uid() and approved), false),
    'pendiente', coalesce((select sum(amount) from hgg_commissions
                            where referrer_id = auth.uid() and status = 'pendiente'), 0),
    'pagado',    coalesce((select sum(amount) from hgg_commissions
                            where referrer_id = auth.uid() and status = 'pagada'), 0),
    'total',     coalesce((select sum(amount) from hgg_commissions
                            where referrer_id = auth.uid() and status <> 'anulada'), 0),
    'personas',  coalesce((select count(distinct coalesce(buyer_id::text, lower(buyer_email)))
                            from hgg_commissions
                            where referrer_id = auth.uid() and status <> 'anulada'), 0),
    'movimientos', coalesce((
      select json_agg(x order by x.created_at desc)
      from (
        select id, source, concept, buyer_name, base_amount, pct, amount, status, created_at
        from hgg_commissions
        where referrer_id = auth.uid() and status <> 'anulada'
        order by created_at desc
        limit 50
      ) x
    ), '[]'::json)
  );
$function$;
