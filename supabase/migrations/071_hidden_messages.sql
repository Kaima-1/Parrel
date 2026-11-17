-- "Delete for me" for chat messages. Run this once in the Supabase SQL editor.
create table if not exists public.hidden_messages (
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, message_id)
);

alter table public.hidden_messages enable row level security;

drop policy if exists "hidden_messages_select_own" on public.hidden_messages;
drop policy if exists "hidden_messages_insert_own" on public.hidden_messages;
drop policy if exists "hidden_messages_delete_own" on public.hidden_messages;

create policy "hidden_messages_select_own" on public.hidden_messages for select using (auth.uid() = user_id);
create policy "hidden_messages_insert_own" on public.hidden_messages for insert with check (auth.uid() = user_id);
create policy "hidden_messages_delete_own" on public.hidden_messages for delete using (auth.uid() = user_id);
