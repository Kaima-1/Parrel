-- 091_policy_hygiene.sql
-- These policies already limit rows to their owner or store owner (checked against pg_policies).
-- This also limits them to signed in users, so signed out visitors are refused before any check runs.

alter policy "Users can manage own chat settings" on public.chat_settings to authenticated;
alter policy "Users can manage their comment likes" on public.comment_likes to authenticated;
alter policy "Sellers can manage their own zones" on public.delivery_zones to authenticated;
alter policy "Sellers can manage their own import jobs" on public.import_jobs to authenticated;
alter policy "Sellers can manage their own import rows" on public.import_rows to authenticated;
alter policy "Users can manage own muted chats" on public.muted_chats to authenticated;
