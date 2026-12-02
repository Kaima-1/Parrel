/* Patch 56. Temporary chat ban: an account can be stopped from sending messages without being suspended or banned from anything else.
   An admin sets it from the Users tab (Chat ban 24h) and lifts it with Restore. A blocked send comes back to the app as CHAT_RESTRICTED.
   Safe to run more than once. */

/* Part 1: the column, and people cannot lift their own restriction */
alter table public.profiles add column if not exists chat_banned_until timestamptz;

create or replace function public.protect_profile_flags()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.is_admin := old.is_admin;
    new.banned := old.banned;
    new.suspended_until := old.suspended_until;
    new.chat_banned_until := old.chat_banned_until;
  end if;
  return new;
end;
$$;

/* Part 2: messages from a restricted account are refused */
create or replace function public.chat_ban_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_until timestamptz;
begin
  select p.chat_banned_until into v_until from public.profiles p where p.id = new.sender_id;
  if v_until is not null and v_until > now() then
    raise exception 'CHAT_RESTRICTED';
  end if;
  return new;
end;
$$;
drop trigger if exists messages_chat_ban_guard on public.messages;
create trigger messages_chat_ban_guard before insert on public.messages for each row execute function public.chat_ban_guard();

/* Part 3: the admin action. chat_ban lasts 24 hours, restore lifts it together with the other flags. */
create or replace function public.admin_set_user_status(p_user uuid, p_action text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_user = auth.uid() then raise exception 'You cannot do this to your own account.'; end if;
  if p_action = 'suspend' then
    update public.profiles set suspended_until = now() + interval '7 days' where id = p_user;
    perform public._notify(p_user, 'system', 'Your account is suspended for 7 days. ' || coalesce(p_note, ''), '/guidelines', null, 'system');
  elsif p_action = 'chat_ban' then
    update public.profiles set chat_banned_until = now() + interval '24 hours' where id = p_user;
    perform public._notify(p_user, 'system', 'Due to multiple Community Guideline violations, you are temporarily prevented from sending messages for 24 hours. ' || coalesce(p_note, ''), '/guidelines', null, 'system');
  elsif p_action = 'ban' then
    update public.profiles set banned = true where id = p_user;
  elsif p_action = 'restore' then
    update public.profiles set banned = false, suspended_until = null, chat_banned_until = null where id = p_user;
  elsif p_action = 'warn' then
    perform public._notify(p_user, 'system', 'Warning from the Parrel team: ' || coalesce(p_note, 'please follow the community guidelines.'), '/guidelines', null, 'system');
  else
    raise exception 'Unknown action.';
  end if;
  perform public._audit('user_' || p_action, 'user', p_user::text, jsonb_build_object('note', p_note));
end;
$$;
revoke all on function public.admin_set_user_status(uuid, text, text) from public, anon;
grant execute on function public.admin_set_user_status(uuid, text, text) to authenticated;
