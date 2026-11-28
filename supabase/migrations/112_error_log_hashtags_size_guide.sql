/* Patch 47. A free error log, trending hashtags, and size guides for stores. */

/* Part 1: error log. One row for each different error, with a counter, so a noisy bug is one line and not a thousand. Server only. */
create table if not exists public.client_errors (
  id uuid primary key default gen_random_uuid(),
  fingerprint text not null unique,
  message text not null,
  stack text,
  url text,
  user_agent text,
  count integer not null default 1,
  resolved boolean not null default false,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index if not exists client_errors_open_idx on public.client_errors (resolved, last_seen desc);
alter table public.client_errors enable row level security;
revoke all on public.client_errors from anon, authenticated;
grant select, update on public.client_errors to authenticated;
drop policy if exists "client errors admin read" on public.client_errors;
drop policy if exists "client errors admin update" on public.client_errors;
create policy "client errors admin read" on public.client_errors for select to authenticated using (public.is_admin());
create policy "client errors admin update" on public.client_errors for update to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.log_client_error(p_fingerprint text, p_message text, p_stack text, p_url text, p_agent text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.client_errors set count = count + 1, last_seen = now(), resolved = false, url = p_url where fingerprint = p_fingerprint;
  if found then return; end if;
  /* A cap, so nobody can fill the table with made up errors */
  if (select count(*) from public.client_errors) >= 2000 then return; end if;
  insert into public.client_errors (fingerprint, message, stack, url, user_agent)
  values (p_fingerprint, left(p_message, 500), left(p_stack, 2000), left(p_url, 200), left(p_agent, 200))
  on conflict (fingerprint) do nothing;
end;
$$;
revoke all on function public.log_client_error(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.log_client_error(text, text, text, text, text) to service_role;

/* Part 2: hashtags people used the most in the last 7 days. It reads posts as the caller, so it only sees what the caller may see. */
create or replace function public.trending_hashtags(p_limit integer default 10)
returns table (tag text, uses bigint)
language sql stable set search_path = public as $$
  select lower(m[1]) as tag, count(*) as uses
    from public.posts p, regexp_matches(p.content, '#([A-Za-z0-9_]{2,30})', 'g') as m
   where p.created_at > now() - interval '7 days' and p.content is not null
   group by 1
   order by 2 desc, 1
   limit greatest(1, least(coalesce(p_limit, 10), 20));
$$;
revoke all on function public.trending_hashtags(integer) from public;
grant execute on function public.trending_hashtags(integer) to anon, authenticated;

/* Part 3: a size guide each store can show on its products */
alter table public.stores add column if not exists size_guide text;
