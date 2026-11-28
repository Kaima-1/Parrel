/* Patch 42. Correct the view counts that are already stored on existing posts.
   Safe to run more than once. It keeps one view per signed in account, removes guest keys and authors' own views,
   then sets every post's number from what is left, so no post can show more views than there are people. */

/* Part 1: remove views that should never have counted */
delete from public.post_views v where v.viewer not in (select id::text from auth.users);
delete from public.post_views v using public.posts p where p.id = v.post_id and p.user_id::text = v.viewer;

/* Part 2: set every post's number from the rows that are left, including posts that now have none */
update public.posts p set views_count = (select count(*) from public.post_views v where v.post_id = p.id);
