/* Patch 36. In app help and feedback (guide 5.16, 5.22) and admin product moderation (guide 4.24). */

/* Part 1: feedback table. People write to Parrel, never to each other. */
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'feedback' check (kind in ('help', 'feedback', 'bug')),
  message text not null check (char_length(message) between 5 and 2000),
  status text not null default 'new' check (status in ('new', 'read', 'resolved')),
  admin_reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists feedback_status_idx on public.feedback (status, created_at desc);
create index if not exists feedback_user_idx on public.feedback (user_id, created_at desc);
alter table public.feedback enable row level security;

drop policy if exists "feedback insert own" on public.feedback;
drop policy if exists "feedback read own" on public.feedback;
create policy "feedback insert own" on public.feedback for insert to authenticated with check (user_id = auth.uid() and status = 'new' and admin_reply is null);
create policy "feedback read own" on public.feedback for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke update, delete on public.feedback from anon, authenticated;

/* Part 2: at most 5 messages an hour per person, to stop spam */
create or replace function public.limit_feedback_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.feedback where user_id = new.user_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'You have sent a lot of messages. Please try again in a while.';
  end if;
  return new;
end;
$$;
drop trigger if exists feedback_rate_limit on public.feedback;
create trigger feedback_rate_limit before insert on public.feedback for each row execute function public.limit_feedback_rate();

/* Part 3: admin answers feedback */
create or replace function public.admin_update_feedback(p_id uuid, p_status text, p_reply text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if p_status not in ('new', 'read', 'resolved') then raise exception 'Unknown status.'; end if;
  update public.feedback
     set status = p_status,
         admin_reply = coalesce(nullif(trim(p_reply), ''), admin_reply),
         replied_at = case when nullif(trim(p_reply), '') is not null then now() else replied_at end
   where id = p_id;
  perform public._audit('feedback_' || p_status, 'feedback', p_id::text, jsonb_build_object('replied', nullif(trim(p_reply), '') is not null));
end;
$$;
revoke all on function public.admin_update_feedback(uuid, text, text) from public, anon;
grant execute on function public.admin_update_feedback(uuid, text, text) to authenticated;

/* Part 4: admin product moderation. A product an admin hides stays hidden until an admin restores it. */
alter table public.products add column if not exists admin_hidden boolean not null default false;
alter table public.products add column if not exists admin_hidden_note text;

drop policy if exists "products admin read" on public.products;
create policy "products admin read" on public.products for select to authenticated using (public.is_admin());

create or replace function public.protect_admin_hidden()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if not public.is_admin() then new.admin_hidden := false; new.admin_hidden_note := null; end if;
    return new;
  end if;
  if not public.is_admin() then
    new.admin_hidden := old.admin_hidden;
    new.admin_hidden_note := old.admin_hidden_note;
    if old.admin_hidden and new.published then
      raise exception 'This product was hidden by Parrel and cannot be published. Contact support from Settings, Help and feedback.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists products_protect_admin_hidden on public.products;
create trigger products_protect_admin_hidden before insert or update on public.products for each row execute function public.protect_admin_hidden();

create or replace function public.admin_set_product_hidden(p_product uuid, p_hidden boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.products
     set admin_hidden = p_hidden,
         admin_hidden_note = case when p_hidden then nullif(trim(p_note), '') else null end,
         published = case when p_hidden then false else published end
   where id = p_product;
  perform public._audit(case when p_hidden then 'product_hidden' else 'product_restored' end, 'product', p_product::text, jsonb_build_object('note', p_note));
end;
$$;
revoke all on function public.admin_set_product_hidden(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_product_hidden(uuid, boolean, text) to authenticated;
