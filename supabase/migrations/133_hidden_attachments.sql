-- "Delete for me" for one photo or video inside a chat message that holds several. Run this once in the Supabase SQL editor.
create table if not exists public.hidden_attachments (
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  url text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, message_id, url)
);

alter table public.hidden_attachments enable row level security;

drop policy if exists "hidden_attachments_select_own" on public.hidden_attachments;
drop policy if exists "hidden_attachments_insert_own" on public.hidden_attachments;
drop policy if exists "hidden_attachments_delete_own" on public.hidden_attachments;

create policy "hidden_attachments_select_own" on public.hidden_attachments for select using (auth.uid() = user_id);
create policy "hidden_attachments_insert_own" on public.hidden_attachments for insert with check (auth.uid() = user_id);
create policy "hidden_attachments_delete_own" on public.hidden_attachments for delete using (auth.uid() = user_id);
