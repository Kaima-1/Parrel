/* Patch 14: let buyers check a store discount code safely. */

/* Part 1: function that checks one code for one store and returns the saving, without exposing the discounts table to buyers */
create or replace function public.validate_discount(p_store_id uuid, p_code text, p_subtotal bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  d record;
  saving bigint;
begin
  select x.code, x.discount_type, x.value
    into d
    from public.discounts x
   where x.store_id = p_store_id
     and upper(x.code) = upper(trim(p_code))
     and x.is_active = true
   limit 1;

  if not found then
    return null;
  end if;

  if d.discount_type = 'percentage' then
    saving := round(p_subtotal * d.value::numeric / 100)::bigint;
  else
    saving := least(d.value::bigint, p_subtotal);
  end if;

  return jsonb_build_object(
    'code', d.code,
    'discount_type', d.discount_type,
    'value', d.value,
    'amount', greatest(saving, 0)
  );
end;
$$;

/* Part 2: allow signed in and signed out visitors to call it */
revoke all on function public.validate_discount(uuid, text, bigint) from public;
grant execute on function public.validate_discount(uuid, text, bigint) to anon, authenticated;
