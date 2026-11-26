-- 098_recount_views.sql
-- Safe to run more than once. Needs 097 (or 092) to have been run first.
-- Recounts every post's views from the unique per-person table, so a post can never show more views than people who saw it.
update public.posts p set views_count = (select count(*) from public.post_views v where v.post_id = p.id);
