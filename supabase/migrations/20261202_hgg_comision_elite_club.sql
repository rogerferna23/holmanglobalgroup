-- Fundadores Elite: 15% también en la membresía de ECOS (2 dic 2026, Holman).
--
-- La regla queda: Fundadores Elite (hgg_comision_especial) 15% en TODO lo que
-- compre su gente (membresía del club, programas y productos, DelegaWork); los
-- demás embajadores del club (VIP: activo, cortesía o profesor) 10%; el plan
-- Básico no gana comisión (lo decide hgg_referrer_kind). Antes el % especial
-- no se aplicaba a la membresía ('club'). El closer no cambia.
--
-- Se puede correr más de una vez.

create or replace function hgg_commissions_pct_especial()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pct numeric;
begin
  if new.source in ('club', 'producto', 'delegawork') then
    select pct into v_pct from hgg_comision_especial
    where user_id = new.referrer_id and (hasta is null or hasta > now());
    if v_pct is not null and v_pct > new.pct then
      new.pct := v_pct;
      new.amount := round(new.base_amount * v_pct / 100.0, 2);
    end if;
  end if;
  return new;
end;
$$;
