/* Patch 49. Admins hear about new problems without having to look. A new kind of error, and a new message from a person, each send a notification
   to every admin (and an email if emails are switched on). */

/* Part 1: a new kind of error alerts the admins. At most 5 alerts an hour, so a bad release cannot flood anyone. */
create or replace function public.log_client_error(p_fingerprint text, p_message text, p_stack text, p_url text, p_agent text)
returns void language plpgsql security definer set search_path = public as $$
declare r record; v_recent integer;
begin
  update public.client_errors set count = count + 1, last_seen = now(), resolved = false, url = p_url where fingerprint = p_fingerprint;
  if found then return; end if;
  if (select count(*) from public.client_errors) >= 2000 then return; end if;
  insert into public.client_errors (fingerprint, message, stack, url, user_agent)
  values (p_fingerprint, left(p_message, 500), left(p_stack, 2000), left(p_url, 200), left(p_agent, 200))
  on conflict (fingerprint) do nothing;
  if not found then return; end if;
  select count(*) into v_recent from public.client_errors where first_seen > now() - interval '1 hour';
  if v_recent <= 5 then
    for r in select id from public.profiles where is_admin loop
      perform public._notify(r.id, 'system', 'New error on ' || coalesce(nullif(left(p_url, 60), ''), 'the app') || ': ' || left(p_message, 90), '/admin', null, 'system');
    end loop;
  end if;
end;
$$;
revoke all on function public.log_client_error(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.log_client_error(text, text, text, text, text) to service_role;

/* Part 2: a new message from a person (help, feedback or a bug) alerts the admins */
create or replace function public.alert_admins_of_feedback()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record; v_label text := case new.kind when 'bug' then 'a bug report' when 'help' then 'a help request' else 'feedback' end;
begin
  begin
    for r in select id from public.profiles where is_admin loop
      perform public._notify(r.id, 'system', 'New ' || v_label || ': ' || left(new.message, 90), '/admin', null, 'system');
    end loop;
  exception when others then null;
  end;
  return new;
end;
$$;
revoke all on function public.alert_admins_of_feedback() from public, anon, authenticated;
drop trigger if exists feedback_alert_admins on public.feedback;
create trigger feedback_alert_admins after insert on public.feedback for each row execute function public.alert_admins_of_feedback();
