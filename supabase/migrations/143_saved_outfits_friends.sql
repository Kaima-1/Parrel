-- 143_saved_outfits_friends.sql
-- Signed-in users can view their own saved outfits and saved outfits shared by mutual friends.
-- Existing owner policies continue to cover insert, update and delete.
create index if not exists saved_outfits_user_updated_idx
  on public.saved_outfits (user_id, updated_at desc);

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'saved_outfits'
      and policyname = 'saved_outfits_friends_select'
  ) then
    create policy saved_outfits_friends_select on public.saved_outfits
      for select
      to authenticated
      using (
        user_id = auth.uid()
        or (
          exists (
            select 1
            from public.follows mine
            join public.follows back
              on back.follower_id = mine.following_id
             and back.following_id = auth.uid()
            where mine.follower_id = auth.uid()
              and mine.following_id = saved_outfits.user_id
          )
          and not exists (
            select 1 from public.blocks b
            where (b.blocker_id = auth.uid() and b.blocked_id = saved_outfits.user_id)
               or (b.blocker_id = saved_outfits.user_id and b.blocked_id = auth.uid())
          )
        )
      );
  end if;
end $$;
