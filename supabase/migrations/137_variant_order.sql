-- Store owners pick the order shoppers see variations in.
alter table public.product_variants add column if not exists sort_order int;

with ranked as (
  select id, row_number() over (partition by product_id order by created_at, id) - 1 as pos
  from public.product_variants
)
update public.product_variants pv
set sort_order = r.pos
from ranked r
where pv.id = r.id and pv.sort_order is null;

create index if not exists product_variants_order_idx on public.product_variants (product_id, sort_order);
