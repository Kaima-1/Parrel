/* 088_push_notifications.sql: guide item 5.19. Phone and desktop alerts for new chat messages and order updates. */

/* Part 1: one row per device that agreed to receive alerts. Only the server reads and writes it, because it holds device keys. */
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;

/* Part 2: the queue of alerts waiting to be sent. Only database triggers add to it, so nobody can fake an alert from the browser. */
create table if not exists public.push_queue (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  url text not null default '/',
  tag text,
  attempts integer not null default 0,
  claimed_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists push_queue_pending_idx on public.push_queue (id) where sent_at is null;
alter table public.push_queue enable row level security;

/* Part 3: internal helper that queues an alert, but only for people who have at least one subscribed device */
create or replace function public._queue_push(p_user uuid, p_title text, p_body text, p_url text, p_tag text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user is null then return; end if;
  if not exists (select 1 from public.push_subscriptions s where s.user_id = p_user) then return; end if;
  insert into public.push_queue (user_id, title, body, url, tag)
  values (p_user, left(p_title, 80), left(p_body, 140), coalesce(nullif(p_url, ''), '/'), p_tag);
end;
$$;
revoke all on function public._queue_push(uuid, text, text, text, text) from public, anon, authenticated;

/* Part 4: order, payout and dispute alerts. These are the notifications that have no actor, written by place_order, payments and admin tools. */
create or replace function public._push_on_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.actor_id is null then
    perform public._queue_push(
      new.user_id,
      case when new.order_id is not null then 'Order update' else 'Parrel' end,
      coalesce(nullif(new.message, ''), 'You have a new notification'),
      coalesce(nullif(new.link, ''), '/'),
      'n-' || new.id::text
    );
  end if;
  return new;
exception when others then
  return new; /* an alert problem must never block the notification itself */
end;
$$;
drop trigger if exists push_on_notification on public.notifications;
create trigger push_on_notification after insert on public.notifications
  for each row execute function public._push_on_notification();

/* Part 5: chat alerts. Respects the Messages switch in notification settings and muted chats. */
create or replace function public._push_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_to uuid;
  v_name text;
  v_on boolean;
  v_muted boolean;
  v_body text;
begin
  select case when c.user1_id = new.sender_id then c.user2_id else c.user1_id end
    into v_to from public.conversations c where c.id = new.conversation_id;
  if v_to is null or v_to = new.sender_id then return new; end if;

  select s.messages into v_on from public.notification_settings s where s.user_id = v_to;
  if coalesce(v_on, true) = false then return new; end if;

  select cs.is_muted into v_muted from public.chat_settings cs
   where cs.user_id = v_to and cs.other_user_id = new.sender_id limit 1;
  if coalesce(v_muted, false) then return new; end if;

  select p.username into v_name from public.profiles p where p.id = new.sender_id;
  v_body := case
    when new.content is null or btrim(new.content) = '' or new.content ~* '^https?://' then 'Sent you a message'
    else left(new.content, 90)
  end;

  perform public._queue_push(v_to, coalesce('@' || v_name, 'New message'), v_body, '/chat?with=' || new.sender_id::text, 'chat-' || new.conversation_id::text);
  return new;
exception when others then
  return new; /* an alert problem must never stop a message from sending */
end;
$$;
drop trigger if exists push_on_message on public.messages;
create trigger push_on_message after insert on public.messages
  for each row execute function public._push_on_message();

/* Part 6: lets the server take a batch of waiting alerts. Two servers can never take the same alert, and old rows are cleaned up. */
create or replace function public.claim_push_batch(p_limit integer default 50)
returns setof public.push_queue
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.push_queue where created_at < now() - interval '7 days';
  return query
  update public.push_queue q
     set claimed_at = now(), attempts = q.attempts + 1
   where q.id in (
     select x.id from public.push_queue x
      where x.sent_at is null and x.attempts < 3
        and (x.claimed_at is null or x.claimed_at < now() - interval '2 minutes')
      order by x.id
      limit greatest(p_limit, 1)
      for update skip locked
   )
  returning q.*;
end;
$$;
revoke all on function public.claim_push_batch(integer) from public, anon, authenticated;
grant execute on function public.claim_push_batch(integer) to service_role;
