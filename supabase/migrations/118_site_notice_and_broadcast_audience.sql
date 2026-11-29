/* Patch 49. A banner for the whole site (for example planned downtime), and announcements that can go to everyone, sellers only or buyers only. */

/* Part 1: the banner text anyone can read. Empty means no banner. The admin changes it in the Announce tab. */
create or replace function public.get_site_notice()
returns text language sql stable security definer set search_path = public as $$
  select nullif(btrim(public._setting('site_notice', '""'::jsonb) #>> '{}'), '');
$$;
revoke all on function public.get_site_notice() from public;
grant execute on function public.get_site_notice() to anon, authenticated;

/* Part 2: announcements with an audience. This replaces the earlier version that had no audience. */
drop function if exists public.admin_broadcast(text, text);
create or replace function public.admin_broadcast(p_message text, p_link text, p_audience text default 'all')
returns integer language plpgsql security definer set search_path = public as $$
declare v_msg text := left(trim(coalesce(p_message, '')), 200); v_link text := nullif(trim(coalesce(p_link, '')), ''); v_count integer;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_audience not in ('all', 'sellers', 'buyers') then raise exception 'Choose everyone, sellers or buyers.'; end if;
  if char_length(v_msg) < 5 then raise exception 'Write a message of at least 5 characters.'; end if;
  if v_link is not null and v_link !~ '^/[A-Za-z0-9/_.?=&#%-]*$' then raise exception 'The link must start with a slash, for example /explore.'; end if;
  if exists (select 1 from public.broadcasts where sent_at > now() - interval '30 minutes') then raise exception 'An announcement went out less than 30 minutes ago. Please wait.'; end if;
  insert into public.notifications (user_id, actor_id, type, message, link, order_id, is_read, emailed_at)
  select p.id, null, 'system', v_msg, v_link, null, false, now()
    from public.profiles p
   where p_audience = 'all'
      or (p_audience = 'sellers' and exists (select 1 from public.stores s where s.owner_id = p.id))
      or (p_audience = 'buyers' and not exists (select 1 from public.stores s where s.owner_id = p.id));
  get diagnostics v_count = row_count;
  insert into public.broadcasts (message, link, recipients, sent_by) values (v_msg, v_link, v_count, auth.uid());
  perform public._audit('broadcast', 'announcement', p_audience, jsonb_build_object('message', v_msg, 'recipients', v_count));
  return v_count;
end;
$$;
revoke all on function public.admin_broadcast(text, text, text) from public, anon;
grant execute on function public.admin_broadcast(text, text, text) to authenticated;
