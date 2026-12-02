/* Patch 52. Restricted words now apply across the whole app, not only to new posts, comments and messages.
   They are checked on names (usernames, display names, store names and links, product titles), on text (bios, descriptions, captions, reviews, questions)
   and on edits as well as new entries. Matching is by whole word, so harmless words that merely contain a short one are not blocked, and common
   tricks such as 0 for o, 1 for i, @ for a or hidden spaces are caught. A word marked severe is also caught inside other words and inside names with the
   spaces and symbols taken out. Account creation itself is never blocked: a flagged name is cleared and the person chooses a clean one at set up.
   The admin console already manages the list. Safe to run more than once. */

alter table public.banned_keywords add column if not exists contains boolean not null default false;

/* Part 1: tidy a text so tricks do not slip through */
create or replace function public.normalize_text(p_text text)
returns text language sql immutable as $$
  select lower(translate(
    regexp_replace(coalesce(p_text, ''), '[' || chr(8203) || '-' || chr(8207) || chr(8288) || chr(65279) || ']', '', 'g'),
    '0134578@$!', 'oieastbasi'));
$$;

/* Part 2: does a text contain a restricted word. p_squash is for names: it also looks inside the text with spaces and symbols removed, for severe words only. */
create or replace function public.has_restricted_word(p_text text, p_squash boolean default false)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_raw text := lower(coalesce(p_text, '')); v_norm text := public.normalize_text(p_text); v_squash text; k record; v_pat text;
begin
  if btrim(v_raw) = '' then return false; end if;
  v_squash := regexp_replace(v_norm, '[^a-z0-9]', '', 'g');
  for k in select lower(btrim(word)) as w, contains from public.banned_keywords loop
    if k.w = '' then continue; end if;
    v_pat := regexp_replace(k.w, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g');
    if k.contains then
      if v_raw ~ v_pat or v_norm ~ v_pat then return true; end if;
      if p_squash and v_squash ~ regexp_replace(k.w, '[^a-z0-9]', '', 'g') and regexp_replace(k.w, '[^a-z0-9]', '', 'g') <> '' then return true; end if;
    else
      if v_raw ~ ('(^|[^[:alnum:]])' || v_pat || '([^[:alnum:]]|$)') or v_norm ~ ('(^|[^[:alnum:]])' || v_pat || '([^[:alnum:]]|$)') then return true; end if;
    end if;
  end loop;
  return false;
end;
$$;
revoke all on function public.has_restricted_word(text, boolean) from public, anon, authenticated;
grant execute on function public.has_restricted_word(text, boolean) to service_role;

/* A yes or no the app can ask before saving, so people see a message at once. It never says which word. */
create or replace function public.contains_restricted_word(p_text text, p_name boolean default false)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_restricted_word(p_text, p_name);
$$;
revoke all on function public.contains_restricted_word(text, boolean) from public;
grant execute on function public.contains_restricted_word(text, boolean) to anon, authenticated;

/* Part 3: the old guard on new posts, comments and messages now uses the same smarter check */
create or replace function public.keyword_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.has_restricted_word(to_jsonb(new) ->> tg_argv[0], false) then
    raise exception 'That text contains words that are not allowed on Parrel.';
  end if;
  return new;
end;
$$;

/* Part 4: one guard for many tables. It checks only the columns given, and on an edit only those that changed. */
create or replace function public.restricted_text_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare c text; v_new text; v_old text; v_name boolean := (tg_argv[1] = 'name');
begin
  foreach c in array string_to_array(tg_argv[0], ',') loop
    v_new := to_jsonb(new) ->> c;
    if v_new is null or btrim(v_new) = '' then continue; end if;
    if tg_op = 'UPDATE' then
      v_old := to_jsonb(old) ->> c;
      if v_new is not distinct from v_old then continue; end if;
    end if;
    if public.has_restricted_word(v_new, v_name) then
      if tg_table_name = 'profiles' and tg_op = 'INSERT' then
        /* Never block account creation: clear the flagged name. The person picks a clean one when setting up. */
        new := jsonb_populate_record(new, jsonb_build_object(c, case when c = 'username' then 'user_' || substr(replace(new.id::text, '-', ''), 1, 8) else null end));
        continue;
      end if;
      raise exception '%', case when v_name then 'That name contains words that are not allowed on Parrel.' else 'That text contains words that are not allowed on Parrel.' end;
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.restricted_text_guard() from public, anon, authenticated;

/* Part 5: put it on every place people write. A table or column that does not exist is skipped. */
do $$
declare t record; cols text;
begin
  for t in select * from (values
    ('profiles',          'username,display_name',                          'name'),
    ('profiles',          'bio',                                            'text'),
    ('stores',            'name,handle',                                    'name'),
    ('stores',            'description,announcement,return_policy,size_guide', 'text'),
    ('products',          'title',                                          'name'),
    ('products',          'description',                                    'text'),
    ('posts',             'content',                                        'text'),
    ('comments',          'content',                                        'text'),
    ('messages',          'content',                                        'text'),
    ('product_reviews',   'title,body,comment,seller_reply',                'text'),
    ('product_questions', 'question,answer',                                'text')
  ) as v(tbl, columns, mode)
  loop
    if to_regclass('public.' || t.tbl) is null then continue; end if;
    select string_agg(c, ',') into cols
      from unnest(string_to_array(t.columns, ',')) as c
     where exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t.tbl and column_name = c);
    if cols is null then continue; end if;
    execute format('drop trigger if exists %I on public.%I', t.tbl || '_restricted_' || t.mode, t.tbl);
    execute format('create trigger %I before insert or update of %s on public.%I for each row execute function public.restricted_text_guard(%L, %L)',
                   t.tbl || '_restricted_' || t.mode, cols, t.tbl, cols, t.mode);
  end loop;
end $$;
