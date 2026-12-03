/* Store home banner. A store owner can switch on one banner that sits above New arrivals on the store's Home tab,
   with their own picture, title, line of text, button label and where the button goes.
   Safe to run more than once. */

/* Part 1: the banner columns on the store */
alter table public.stores add column if not exists promo_enabled boolean not null default false;
alter table public.stores add column if not exists promo_title text;
alter table public.stores add column if not exists promo_text text;
alter table public.stores add column if not exists promo_image_url text;
alter table public.stores add column if not exists promo_button text;
alter table public.stores add column if not exists promo_target text not null default 'items';

/* Part 2: the button can only lead to the items list or the deals list of the same store */
alter table public.stores drop constraint if exists stores_promo_target_check;
alter table public.stores add constraint stores_promo_target_check check (promo_target in ('items', 'deals'));
