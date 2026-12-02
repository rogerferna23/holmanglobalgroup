-- El cliente también puede cambiar la fecha de sus compromisos (1 dic 2026).
-- Solo la fecha: el texto lo sigue escribiendo Holman. Fecha nula = sin fecha.
create or replace function hgg_fecha_compromiso(p_id text, p_fecha date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update hgg_compromisos
  set fecha_limite = p_fecha
  where id = p_id and hgg_es_mi_programa(programa_id);
  if not found then raise exception 'Ese compromiso no es tuyo.'; end if;
end;
$$;
revoke all on function hgg_fecha_compromiso(text, date) from public, anon;
grant execute on function hgg_fecha_compromiso(text, date) to authenticated;
