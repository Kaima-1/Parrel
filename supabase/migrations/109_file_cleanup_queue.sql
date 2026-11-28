/* Patch 44. Delete files that nothing uses any more (development guide 1.17, 5.12).
   Deleting a post or product used to leave its pictures in storage forever. Now their addresses are queued and the server removes the
   files. A picture is kept if another product, a post or a past order still shows it (duplicated products share pictures,
   and order history keeps the picture of what was bought). */

create table if not exists public.file_cleanup_queue (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  created_at timestamptz not null default now()
);
alter table public.file_cleanup_queue enable row level security;
revoke all on public.file_cleanup_queue from anon, authenticated;

/* Part 1: when a post or product is deleted, queue its pictures. A problem here must never block the delete itself. */
create or replace function public.queue_deleted_files()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into public.file_cleanup_queue (url)
    select u from unnest(coalesce(old.image_urls, '{}')) as u where u is not null and u <> '';
  exception when others then null;
  end;
  return old;
end;
$$;
revoke all on function public.queue_deleted_files() from public, anon, authenticated;

drop trigger if exists posts_queue_files on public.posts;
create trigger posts_queue_files after delete on public.posts for each row execute function public.queue_deleted_files();
drop trigger if exists products_queue_files on public.products;
create trigger products_queue_files after delete on public.products for each row execute function public.queue_deleted_files();

/* Part 2: hand the server the next batch to delete, leaving out anything still in use */
create or replace function public.claim_file_cleanup(p_limit integer default 100)
returns table (url text)
language plpgsql security definer set search_path = public as $$
begin
  delete from public.file_cleanup_queue q
   where exists (select 1 from public.products p where q.url = any (p.image_urls))
      or exists (select 1 from public.posts s where q.url = any (s.image_urls))
      or exists (select 1 from public.order_items oi where oi.image_url = q.url);
  return query
  with picked as (
    select q.id from public.file_cleanup_queue q order by q.created_at
     limit greatest(1, least(coalesce(p_limit, 100), 500)) for update skip locked
  )
  delete from public.file_cleanup_queue q using picked where q.id = picked.id returning q.url;
end;
$$;

create or replace function public.requeue_file_cleanup(p_urls text[])
returns void language sql security definer set search_path = public as $$
  insert into public.file_cleanup_queue (url) select unnest(p_urls);
$$;

revoke all on function public.claim_file_cleanup(integer) from public, anon, authenticated;
revoke all on function public.requeue_file_cleanup(text[]) from public, anon, authenticated;
grant execute on function public.claim_file_cleanup(integer) to service_role;
grant execute on function public.requeue_file_cleanup(text[]) to service_role;
