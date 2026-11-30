/* Re-run of 122 with a safer count and a fallback that still names photos, videos and voice notes. Push alerts for chat: say what kind of message it is (photo, video, voice note, file, shared post, link) instead of "Sent you a message".
   Same rules as the chat list preview. Run once in the Supabase SQL editor. */
create or replace function public._push_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_to uuid;
  v_name text;
  v_on boolean;
  v_muted boolean;
  v_body text := 'Sent you a message';
  v_att jsonb;
  v_n int;
  v_kind text;
  v_media int;
  v_text text;
  v_head text;
  v_note text;
begin
  select case when c.user1_id = new.sender_id then c.user2_id else c.user1_id end
    into v_to from public.conversations c where c.id = new.conversation_id;
  if v_to is null or v_to = new.sender_id then return new; end if;

  select s.messages into v_on from public.notification_settings s where s.user_id = v_to;
  if coalesce(v_on, true) = false then return new; end if;

  select cs.is_muted into v_muted from public.chat_settings cs
   where cs.user_id = v_to and cs.other_user_id = new.sender_id limit 1;
  if coalesce(v_muted, false) then return new; end if;

  select p.username into v_name from public.profiles p where p.id = new.sender_id;

  begin
    v_text := btrim(coalesce(new.content, ''));
    v_att := coalesce(to_jsonb(new.attachments), '[]'::jsonb);
    v_n := case when jsonb_typeof(v_att) = 'array' then jsonb_array_length(v_att) else 0 end;
    if v_n > 0 then
      v_kind := v_att->0->>'kind';
      select count(*) into v_media from jsonb_array_elements(v_att) as t(e) where t.e->>'kind' in ('image', 'video');
      v_body := case
        when new.view_mode = 'once' then case when v_kind = 'video' then 'Sent a video (view once)' else 'Sent a photo (view once)' end
        when new.view_mode = 'timer' then case when v_kind = 'video' then 'Sent a video (timer)' else 'Sent a photo (timer)' end
        when v_kind = 'audio' then 'Sent a voice note'
        when v_kind = 'file' then case when v_n > 1 then 'Sent ' || v_n || ' files' else 'Sent a file' end
        when v_media > 1 then 'Sent ' || v_media || ' photos and videos'
        when v_kind = 'video' then 'Sent a video'
        else 'Sent a photo' end;
      if v_text <> '' and v_text !~* '^https?://' then v_body := v_body || ': ' || v_text; end if;
    elsif v_text = '' then
      v_body := 'Sent you a message';
    else
      v_head := split_part(v_text, E'\n', 1);
      if v_head ~* '^https?://[^[:space:]]+$' then
        v_note := nullif(btrim(substr(v_text, length(v_head) + 1)), '');
        v_body := case
          when v_note is not null then v_note
          when v_head ~* '/post/[0-9a-f-]{36}/?$' then 'Shared a post'
          when v_head ~* '/product/[0-9a-f-]{36}/?$' then 'Shared a product'
          when v_head ~* '/store/[a-z0-9_.-]+/?$' then 'Shared a store'
          when v_head ~* '\.(mp4|mov|m4v|webm)(\?|$)' then 'Sent a video'
          when v_head ~* '\.(jpe?g|png|gif|webp|heic|avif)(\?|$)' or v_head like '%/storage/v1/object/public/%' then 'Sent a photo'
          else 'Sent a link' end;
      else
        v_body := v_text;
      end if;
    end if;
  exception when others then
    v_body := case
      when new.attachments::text like '%"audio"%' then 'Sent a voice note'
      when new.attachments::text like '%"video"%' then 'Sent a video'
      when new.attachments::text like '%"image"%' then 'Sent a photo'
      when new.attachments::text like '%"file"%' then 'Sent a file'
      when v_text <> '' and v_text !~* '^https?://' then v_text
      else 'Sent you a message' end;
  end;

  perform public._queue_push(v_to, coalesce('@' || v_name, 'New message'), left(v_body, 90), '/chat?with=' || new.sender_id::text, 'chat-' || new.conversation_id::text);
  return new;
exception when others then
  return new; /* an alert problem must never stop a message from sending */
end;
$$;
