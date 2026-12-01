/* Patch 51. Clearer titles for phone alerts. Orders keep "Order update". Stock, price and summary alerts get their own title, so a phone no longer shows
   "Parrel" twice. (The line "from Parrel" under a title is added by iPhones for every installed web app, and cannot be removed from our side.) */

create or replace function public._push_on_notification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.actor_id is null then
    perform public._queue_push(
      new.user_id,
      case
        when new.order_id is not null then 'Order update'
        when new.message ilike '%sold out%' then 'Stock alert'
        when new.message ilike '%back in stock%' then 'Back in stock'
        when new.message ilike '%dropped to%' then 'Price drop'
        when new.message ilike 'Your week at%' then 'Your week'
        when new.message ilike 'Welcome to Parrel%' then 'Welcome'
        when new.message ilike '%joined Parrel%' then 'New friend'
        when new.message ilike 'New error%' or new.message ilike 'New a bug%' or new.message ilike 'New feedback%' or new.message ilike 'New a help%' then 'Admin alert'
        else 'New notification'
      end,
      coalesce(nullif(new.message, ''), 'You have a new notification'),
      coalesce(nullif(new.link, ''), '/'),
      'n-' || new.id::text
    );
  end if;
  return new;
exception when others then
  return new;
end;
$$;
