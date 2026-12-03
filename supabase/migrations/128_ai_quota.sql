/* Daily limit for AI helpers (the seller description assistant). Safe to run more than once. Run after 127.
   Nothing changes for anyone until the AI helper is switched on with a key. */
create table if not exists public.ai_usage (
  user_id uuid not null,
  day date not null default ((now() at time zone 'utc')::date),
  n integer not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
/* No policies: only the function below touches this table. */

/* Counts one use for the signed-in person. Returns false when they are over today's limit. */
create or replace function public.ai_use(p_limit integer default 10)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_n integer;
begin
  if auth.uid() is null then return false; end if;
  insert into public.ai_usage (user_id, day, n) values (auth.uid(), (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set n = public.ai_usage.n + 1
  returning n into v_n;
  if v_n > least(greatest(coalesce(p_limit, 10), 1), 200) then
    update public.ai_usage set n = n - 1 where user_id = auth.uid() and day = (now() at time zone 'utc')::date;
    return false;
  end if;
  return true;
end;
$$;
revoke all on function public.ai_use(integer) from public, anon;
grant execute on function public.ai_use(integer) to authenticated;
