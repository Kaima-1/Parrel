/* Store home banner with several slides. Each slide holds a picture, title, line of text, button label and where the button goes.
   Existing single banners are copied across as the first slide. Safe to run more than once. */

/* Part 1: the slides column on the store */
alter table public.stores add column if not exists promo_slides jsonb not null default '[]'::jsonb;

/* Part 2: copy each existing single banner into the slides list, only where no slides exist yet */
update public.stores
set promo_slides = jsonb_build_array(jsonb_build_object(
  'id', 's1',
  'title', coalesce(promo_title, ''),
  'text', coalesce(promo_text, ''),
  'image_url', coalesce(promo_image_url, ''),
  'button', coalesce(promo_button, ''),
  'target', coalesce(promo_target, 'items')
))
where promo_enabled = true
  and jsonb_array_length(promo_slides) = 0
  and (promo_title is not null or promo_text is not null or promo_image_url is not null);
