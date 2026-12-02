/* Temporary chat bans: a person can still use the rest of Parrel but cannot send or receive messages until the date passes.
   Safe to run more than once. Run after 125. */

create table if not exists public.chat_bans (
  user_id uuid primary key,
  until timestamptz not null,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.chat_bans enable row level security;
drop policy if exists "see own chat ban" on public.chat_bans;
create policy "see own chat ban" on public.chat_bans for select to authenticated using (user_id = auth.uid() or public.is_admin());

/* Blocks sending while banned, and sending to someone who is banned. Named so it runs before the other message checks. */
create or replace function public.chat_ban_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v1 uuid; v2 uuid; v_other uuid;
begin
  if exists (select 1 from public.chat_bans b where b.user_id = new.sender_id and b.until > now()) then
    raise exception 'CHAT_BANNED';
  end if;
  select user1_id, user2_id into v1, v2 from public.conversations where id = new.conversation_id;
  v_other := case when v1 = new.sender_id then v2 else v1 end;
  if v_other is not null and exists (select 1 from public.chat_bans b where b.user_id = v_other and b.until > now()) then
    raise exception 'CHAT_BANNED_RECIPIENT';
  end if;
  return new;
end;
$$;
drop trigger if exists aa_chat_ban_guard on public.messages;
create trigger aa_chat_ban_guard before insert on public.messages for each row execute function public.chat_ban_guard();

/* Admin: ban from chatting for a number of days, or lift it. The person gets a notification with the details. */
create or replace function public.admin_set_chat_ban(p_user uuid, p_days integer, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_user = auth.uid() then raise exception 'You cannot do this to your own account.'; end if;
  if p_days is null or p_days < 1 or p_days > 365 then raise exception 'Choose 1 to 365 days.'; end if;
  insert into public.chat_bans (user_id, until, reason) values (p_user, now() + make_interval(days => p_days), p_note)
  on conflict (user_id) do update set until = excluded.until, reason = excluded.reason, created_at = now();
  perform public._notify(p_user, 'system', 'Due to multiple Community Guideline violations, you are temporarily prevented from sending and receiving messages for ' || p_days || ' days. ' || coalesce(p_note, ''), '/guidelines', null, 'system');
  perform public._audit('user_chat_ban', 'user', p_user::text, jsonb_build_object('days', p_days, 'note', p_note));
end;
$$;
create or replace function public.admin_lift_chat_ban(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  delete from public.chat_bans where user_id = p_user;
  perform public._audit('user_chat_ban_lifted', 'user', p_user::text, '{}'::jsonb);
end;
$$;
revoke all on function public.admin_set_chat_ban(uuid, integer, text) from public, anon;
revoke all on function public.admin_lift_chat_ban(uuid) from public, anon;
grant execute on function public.admin_set_chat_ban(uuid, integer, text) to authenticated;
grant execute on function public.admin_lift_chat_ban(uuid) to authenticated;
