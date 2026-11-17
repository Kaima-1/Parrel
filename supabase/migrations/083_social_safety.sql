/* 083_social_safety.sql
   Patch 17, part 5 of 7. Blocking, user reports, report status for the admin queue, rate limits on posting, commenting,
   following and messaging, a banned words filter, and suspended or banned accounts cannot post. Run after 082. Safe to run more than once. */

/* Part 1: blocks */
create table if not exists public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;
drop policy if exists "blocks read own" on public.blocks;
create policy "blocks read own" on public.blocks for select to authenticated using (blocker_id = auth.uid());
drop policy if exists "blocks insert own" on public.blocks;
create policy "blocks insert own" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
drop policy if exists "blocks delete own" on public.blocks;
create policy "blocks delete own" on public.blocks for delete to authenticated using (blocker_id = auth.uid());

create or replace function public.is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;
revoke all on function public.is_blocked(uuid, uuid) from public, anon, authenticated;

/* Blocking also removes the follow in both directions */
create or replace function public.block_user(p_target uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  if p_target = auth.uid() then raise exception 'You cannot block yourself.'; end if;
  insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), p_target) on conflict do nothing;
  delete from public.follows where (follower_id = auth.uid() and following_id = p_target) or (follower_id = p_target and following_id = auth.uid());
end;
$$;
revoke all on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;

/* A blocked person cannot follow, comment on posts of, or message the person who blocked them (and the other way round) */
create or replace function public.block_guard_follows()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_blocked(new.follower_id, new.following_id) then raise exception 'You cannot follow this account.'; end if;
  return new;
end;
$$;
drop trigger if exists follows_block_guard on public.follows;
create trigger follows_block_guard before insert on public.follows for each row execute function public.block_guard_follows();

create or replace function public.block_guard_comments()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  select user_id into v_owner from public.posts where id = new.post_id;
  if v_owner is not null and public.is_blocked(new.user_id, v_owner) then raise exception 'You cannot comment on this post.'; end if;
  return new;
end;
$$;
drop trigger if exists comments_block_guard on public.comments;
create trigger comments_block_guard before insert on public.comments for each row execute function public.block_guard_comments();

create or replace function public.block_guard_messages()
returns trigger language plpgsql security definer set search_path = public as $$
declare v1 uuid; v2 uuid; v_other uuid;
begin
  select user1_id, user2_id into v1, v2 from public.conversations where id = new.conversation_id;
  v_other := case when v1 = new.sender_id then v2 else v1 end;
  if v_other is not null and public.is_blocked(new.sender_id, v_other) then raise exception 'You cannot message this person.'; end if;
  return new;
end;
$$;
drop trigger if exists messages_block_guard on public.messages;
create trigger messages_block_guard before insert on public.messages for each row execute function public.block_guard_messages();

/* Part 2: reports. Existing report tables get a status so the admin queue can close them */
do $$
declare t text;
begin
  foreach t in array array['post_reports', 'comment_reports', 'product_reports'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I add column if not exists status text not null default %L', t, 'open');
      execute format('alter table public.%I add column if not exists resolved_at timestamptz', t);
      execute format('alter table public.%I add column if not exists resolved_by uuid', t);
      execute format('alter table public.%I add column if not exists note text', t);
    end if;
  end loop;
end;
$$;

create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  details text,
  status text not null default 'open',
  resolved_at timestamptz,
  resolved_by uuid,
  note text,
  created_at timestamptz not null default now()
);
alter table public.user_reports enable row level security;
drop policy if exists "user reports insert own" on public.user_reports;
create policy "user reports insert own" on public.user_reports for insert to authenticated with check (reporter_id = auth.uid());
drop policy if exists "user reports read admin" on public.user_reports;
create policy "user reports read admin" on public.user_reports for select to authenticated using (public.is_admin() or reporter_id = auth.uid());

/* Part 3: banned words. Add words in the admin console. Empty at first. */
create table if not exists public.banned_keywords (
  word text primary key,
  created_at timestamptz not null default now()
);
alter table public.banned_keywords enable row level security;
drop policy if exists "keywords admin only" on public.banned_keywords;
create policy "keywords admin only" on public.banned_keywords for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.keyword_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_text text := lower(coalesce(to_jsonb(new)->>tg_argv[0], ''));
begin
  if v_text <> '' and exists (select 1 from public.banned_keywords k where position(lower(k.word) in v_text) > 0) then
    raise exception 'That text contains words that are not allowed on Parrel.';
  end if;
  return new;
end;
$$;

/* Part 4: rate limits, and banned or suspended accounts cannot create content */
create or replace function public.rate_limit_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_col text := tg_argv[0];
  v_max integer := tg_argv[1]::integer;
  v_secs integer := tg_argv[2]::integer;
  v_uid uuid := (to_jsonb(new)->>v_col)::uuid;
  v_count integer;
  v_banned boolean;
  v_suspended timestamptz;
begin
  if v_uid is null then return new; end if;
  select p.banned, p.suspended_until into v_banned, v_suspended from public.profiles p where p.id = v_uid;
  if coalesce(v_banned, false) then raise exception 'This account has been banned.'; end if;
  if v_suspended is not null and v_suspended > now() then raise exception 'This account is suspended until %.', to_char(v_suspended, 'DD Mon YYYY'); end if;
  execute format('select count(*) from %I.%I where %I = $1 and created_at > now() - make_interval(secs => $2)', tg_table_schema, tg_table_name, v_col)
    into v_count using v_uid, v_secs;
  if v_count >= v_max then raise exception 'You are doing that too fast. Please wait a moment and try again.'; end if;
  return new;
end;
$$;

do $$
declare t record;
begin
  for t in
    select * from (values
      ('posts', 'user_id', 'content', 10, 600),
      ('comments', 'user_id', 'content', 30, 600),
      ('messages', 'sender_id', 'content', 60, 60),
      ('follows', 'follower_id', null, 100, 3600)
    ) as v(tbl, usercol, textcol, mx, secs)
  loop
    if to_regclass('public.' || t.tbl) is not null
       and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t.tbl and column_name = t.usercol)
       and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t.tbl and column_name = 'created_at') then
      execute format('drop trigger if exists %I on public.%I', t.tbl || '_rate_limit', t.tbl);
      execute format('create trigger %I before insert on public.%I for each row execute function public.rate_limit_guard(%L, %L, %L)', t.tbl || '_rate_limit', t.tbl, t.usercol, t.mx::text, t.secs::text);
    end if;
    if t.textcol is not null and to_regclass('public.' || t.tbl) is not null
       and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t.tbl and column_name = t.textcol) then
      execute format('drop trigger if exists %I on public.%I', t.tbl || '_keyword_guard', t.tbl);
      execute format('create trigger %I before insert on public.%I for each row execute function public.keyword_guard(%L)', t.tbl || '_keyword_guard', t.tbl, t.textcol);
    end if;
  end loop;
end;
$$;
