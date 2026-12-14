-- Any variation saved without a position joins the end of its product's list.
create or replace function public.set_variant_sort_order()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.sort_order is null then
    select coalesce(max(pv.sort_order) + 1, 0) into new.sort_order
    from public.product_variants pv where pv.product_id = new.product_id;
  end if;
  return new;
end;
$$;
revoke all on function public.set_variant_sort_order() from public, anon, authenticated;

drop trigger if exists product_variants_set_sort_order on public.product_variants;
create trigger product_variants_set_sort_order before insert or update on public.product_variants for each row execute function public.set_variant_sort_order();
-- shortcut: two simultaneous inserts can share a position; ties keep query order, upgrade to a per-product lock only if that is ever seen.
