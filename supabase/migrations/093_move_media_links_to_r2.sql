/* Function: rewrite old Supabase post_media links to the R2 address. Safe to run twice, because rows already changed no longer match. */

/* Part 1: plain text columns (profile pictures and banners, stories, store images, product variants, order items) */
update public.profiles set avatar_url = regexp_replace(avatar_url, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g')
  where avatar_url like '%/storage/v1/object/public/post_media/%';
update public.profiles set banner_url = regexp_replace(banner_url, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g')
  where banner_url like '%/storage/v1/object/public/post_media/%';
update public.stories set media_url = regexp_replace(media_url, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g')
  where media_url like '%/storage/v1/object/public/post_media/%';
update public.stores set banner_url = regexp_replace(banner_url, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g')
  where banner_url like '%/storage/v1/object/public/post_media/%';
update public.stores set logo_url = regexp_replace(logo_url, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g')
  where logo_url like '%/storage/v1/object/public/post_media/%';
update public.product_variants set image_url = regexp_replace(image_url, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g')
  where image_url like '%/storage/v1/object/public/post_media/%';
update public.order_items set image_url = regexp_replace(image_url, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g')
  where image_url like '%/storage/v1/object/public/post_media/%';

/* Part 2: message text (links pasted inside a message) */
update public.messages set content = regexp_replace(content, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g')
  where content like '%/storage/v1/object/public/post_media/%';

/* Part 3: JSON column (chat attachments) */
update public.messages set attachments = regexp_replace(attachments::text, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g')::jsonb
  where attachments::text like '%/storage/v1/object/public/post_media/%';

/* Part 4: list columns (post photos, product photos, review media), order of items is kept */
update public.posts set image_urls = (
  select array_agg(regexp_replace(u, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g') order by ord)
  from unnest(image_urls) with ordinality as t(u, ord))
  where image_urls::text like '%/storage/v1/object/public/post_media/%';
update public.products set image_urls = (
  select array_agg(regexp_replace(u, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g') order by ord)
  from unnest(image_urls) with ordinality as t(u, ord))
  where image_urls::text like '%/storage/v1/object/public/post_media/%';
update public.product_reviews set media_urls = (
  select array_agg(regexp_replace(u, 'https://[^/]+/storage/v1/object/public/post_media/', 'https://pub-64cc4a2a1f7f4c849a3287161cf306bd.r2.dev/', 'g') order by ord)
  from unnest(media_urls) with ordinality as t(u, ord))
  where media_urls::text like '%/storage/v1/object/public/post_media/%';
