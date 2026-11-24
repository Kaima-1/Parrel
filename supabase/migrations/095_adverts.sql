-- 095_adverts.sql
-- Shop banner adverts that an admin can edit (image and text). Anyone can read active adverts, only admins can change them.

create table if not exists public.adverts (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  subtitle text not null default '',
  cta_label text not null default '',
  link_url text not null default '',
  image_url text,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.adverts enable row level security;

drop policy if exists adverts_read on public.adverts;
create policy adverts_read on public.adverts for select using (active or public.is_admin());

drop policy if exists adverts_admin_write on public.adverts;
create policy adverts_admin_write on public.adverts for all using (public.is_admin()) with check (public.is_admin());

create index if not exists adverts_order_idx on public.adverts (active, sort_order, created_at);

-- Two starter adverts so the banner is not empty on a fresh database
insert into public.adverts (title, subtitle, cta_label, link_url, sort_order)
select 'New in', 'Fresh drops from independent stores', 'Shop new', '/explore', 0
where not exists (select 1 from public.adverts);
insert into public.adverts (title, subtitle, cta_label, link_url, sort_order)
select 'Sell on Parrel', 'Open your own store and share it with your followers', 'Start selling', '/store/create', 1
where (select count(*) from public.adverts) = 1;
