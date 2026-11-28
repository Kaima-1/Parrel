/* Patch 40. Post views now count signed in accounts only, so a post can never show more views than people on the platform.
   Before this, every browser that was not signed in (incognito windows, other devices, link preview bots) got a random key and was counted as a new person. */

/* Part 1: the counter. The caller's real account is used, so nobody can count views for someone else. */
create or replace function public.record_post_view(p_post_id uuid, p_viewer text)
returns void language plpgsql security definer set search_path = public as $$
declare added integer; v_uid uuid := auth.uid();
begin
  if v_uid is null then return; end if;
  if exists (select 1 from public.posts where id = p_post_id and user_id = v_uid) then return; end if;
  insert into public.post_views (post_id, viewer) values (p_post_id, v_uid::text) on conflict do nothing;
  get diagnostics added = row_count;
  if added > 0 then update public.posts set views_count = coalesce(views_count, 0) + 1 where id = p_post_id; end if;
end;
$$;
revoke execute on function public.record_post_view(uuid, text) from public;
grant execute on function public.record_post_view(uuid, text) to authenticated;

/* Part 2: remove views from guest keys and from authors looking at their own posts */
delete from public.post_views v where v.viewer not in (select id::text from auth.users);
delete from public.post_views v using public.posts p where p.id = v.post_id and p.user_id::text = v.viewer;

/* Part 3: recount every post from what is left */
update public.posts p set views_count = (select count(*) from public.post_views v where v.post_id = p.id);
