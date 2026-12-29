/*
  Parrel Fit - dummy garment fit data for testing only.

  What it does
  - Picks up to 8 existing published products in the shop categories "women" and "men"
    whose title matches a supported garment type (dress, skirt, trousers, shirt/blouse, top)
    and that do not already have structured fit data.
  - Writes generated (NOT REAL) garment measurements for every variant into
    product_variants.fit_measurements and products.fit_variant_measurements, and sets
    fit_category, fit_construction, fit_intended_fit, fit_material and fit_data_status.
  - Marks the fabric composition as "TEST DATA - not a real fabric claim" so the rows are
    easy to find and roll back. The ordinary size_guide is left untouched.

  How to run
  - Paste this whole file into the Supabase SQL editor and run it once.
  - Re-running is a no-op because products must still be unassessed to be picked.
  - The SELECT at the end lists the products that received dummy data.
  - To remove the dummy data, run the rollback block at the bottom.

  Notes
  - Check fit is limited to women/men products. Fit rules are still uncalibrated, so results
    will show measured differences / "needs_calibration", not a recommended size.
*/

do $$
declare
  v_now timestamptz := now();
  v_product record;
  v_variant record;
  v_category text;
  v_construction jsonb;
  v_points jsonb;
  v_by_name jsonb;
  v_token text;
  v_step int;
  v_products int := 0;
  v_variants int := 0;
begin
  for v_product in
    with candidates as (
      select
        p.id,
        p.title,
        p.category,
        p.created_at,
        case
          when p.title ~* '\m(dress|dresses|gown|gowns|frock|frocks)\M' then 'dresses'
          when p.title ~* '\m(skirt|skirts)\M' then 'skirts'
          when p.title ~* '\m(trouser|trousers|pant|pants|jeans|shorts|jogger|joggers|chino|chinos|leggings|bottom|bottoms)\M' then 'trousers'
          when p.title ~* '\m(shirt|shirts|blouse|blouses|polo|polos|button[\s-]?down)\M' then 'shirts_blouses'
          when p.title ~* '\m(top|tops|t[\s-]?shirts?|tees?|tanks?|crop[\s]?tops?|camis?|camisoles?|hoodies?|sweaters?|jumpers?|cardigans?|jackets?|blazers?|tunics?)\M' then 'tops'
          else null
        end as fit_category,
        (select count(*) from public.product_variants pv where pv.product_id = p.id) as variant_count
      from public.products p
      where p.published = true
        and p.category in ('women', 'men')
        and p.fit_category is null
        and coalesce(p.fit_data_status, 'unassessed') = 'unassessed'
    ),
    ranked as (
      select
        c.*,
        row_number() over (
          partition by c.category, c.fit_category
          order by c.created_at desc nulls last, c.id
        ) as cat_rank
      from candidates c
      where c.fit_category is not null and c.variant_count > 0
    )
    select id, title, category, fit_category
    from ranked
    where cat_rank = 1
    order by
      case fit_category
        when 'dresses' then 1
        when 'skirts' then 2
        when 'trousers' then 3
        when 'shirts_blouses' then 4
        when 'tops' then 5
        else 9
      end,
      category,
      id
    limit 8
  loop
    v_category := v_product.fit_category;
    v_by_name := '{}'::jsonb;
    v_construction := case v_category
      when 'tops' then jsonb_build_object('sleeves', 'short', 'style', 'regular')
      when 'shirts_blouses' then jsonb_build_object('sleeves', 'long', 'hasCollar', true, 'style', 'regular')
      when 'trousers' then jsonb_build_object('style', 'straight')
      when 'dresses' then jsonb_build_object('sleeves', 'short', 'style', 'a_line')
      when 'skirts' then jsonb_build_object('style', 'a_line')
    end;

    for v_variant in
      select
        id,
        name,
        row_number() over (order by sort_order nulls last, id) as rn
      from public.product_variants
      where product_id = v_product.id
    loop
      -- Size step from the variant label ("XS", "S", "M", "L", "XL" or numeric waist sizes).
      -- Falls back to the variant's order and caps at 8 so every value stays inside its draft sanity range.
      v_token := upper(btrim(split_part(coalesce(v_variant.name, ''), '/', 1)));
      v_step := case
        when v_token = 'XS' then 0
        when v_token = 'S' then 1
        when v_token = 'M' then 2
        when v_token = 'L' then 3
        when v_token = 'XL' then 4
        when v_token in ('XXL', '2XL') then 5
        when v_token in ('XXXL', '3XL') then 6
        when v_token ~ '^[0-9]+$' then least(greatest((v_token::int - 30) / 2, 0), 8)
        else least(greatest((v_variant.rn - 1)::int, 0), 8)
      end;

      if v_category = 'tops' then
        v_points := (
          select jsonb_object_agg(point_id, jsonb_build_object(
            'point', point_id,
            'cm', cm,
            'enteredValue', cm,
            'enteredUnit', 'cm',
            'enteredBasis', basis,
            'definitionsVersion', '0.2.0-draft',
            'source', 'seller_reported',
            'measuredAt', v_now
          ))
          from (values
            ('bust', round((92 + 6 * v_step)::numeric, 1), 'circumference'),
            ('shoulder_width', round((38 + 1.5 * v_step)::numeric, 1), 'linear'),
            ('sleeve_width', round((32 + 2.5 * v_step)::numeric, 1), 'circumference'),
            ('waist', round((80 + 6 * v_step)::numeric, 1), 'circumference'),
            ('length', round((64 + 2 * v_step)::numeric, 1), 'linear')
          ) as t(point_id, cm, basis)
        );
      elsif v_category = 'shirts_blouses' then
        v_points := (
          select jsonb_object_agg(point_id, jsonb_build_object(
            'point', point_id,
            'cm', cm,
            'enteredValue', cm,
            'enteredUnit', 'cm',
            'enteredBasis', basis,
            'definitionsVersion', '0.2.0-draft',
            'source', 'seller_reported',
            'measuredAt', v_now
          ))
          from (values
            ('bust', round((96 + 6 * v_step)::numeric, 1), 'circumference'),
            ('waist', round((82 + 6 * v_step)::numeric, 1), 'circumference'),
            ('shoulder_width', round((39 + 1.5 * v_step)::numeric, 1), 'linear'),
            ('sleeve_width', round((34 + 2.5 * v_step)::numeric, 1), 'circumference'),
            ('sleeve_length', round((60 + 1.5 * v_step)::numeric, 1), 'linear'),
            ('collar', round((38 + 1 * v_step)::numeric, 1), 'circumference'),
            ('length', round((72 + 2 * v_step)::numeric, 1), 'linear'),
            ('armhole', round((46 + 2 * v_step)::numeric, 1), 'circumference')
          ) as t(point_id, cm, basis)
        );
      elsif v_category = 'trousers' then
        v_points := (
          select jsonb_object_agg(point_id, jsonb_build_object(
            'point', point_id,
            'cm', cm,
            'enteredValue', cm,
            'enteredUnit', 'cm',
            'enteredBasis', basis,
            'definitionsVersion', '0.2.0-draft',
            'source', 'seller_reported',
            'measuredAt', v_now
          ))
          from (values
            ('waist', round((74 + 6 * v_step)::numeric, 1), 'circumference'),
            ('hip', round((98 + 6 * v_step)::numeric, 1), 'circumference'),
            ('thigh', round((58 + 3 * v_step)::numeric, 1), 'circumference'),
            ('inseam', round((76 + 2 * v_step)::numeric, 1), 'linear'),
            ('front_rise', round((26 + 0.8 * v_step)::numeric, 1), 'linear'),
            ('back_rise', round((36 + 1.2 * v_step)::numeric, 1), 'linear'),
            ('outseam', round((102 + 2 * v_step)::numeric, 1), 'linear'),
            ('leg_opening', round((40 + 1.5 * v_step)::numeric, 1), 'circumference')
          ) as t(point_id, cm, basis)
        );
      elsif v_category = 'dresses' then
        v_points := (
          select jsonb_object_agg(point_id, jsonb_build_object(
            'point', point_id,
            'cm', cm,
            'enteredValue', cm,
            'enteredUnit', 'cm',
            'enteredBasis', basis,
            'definitionsVersion', '0.2.0-draft',
            'source', 'seller_reported',
            'measuredAt', v_now
          ))
          from (values
            ('bust', round((94 + 6 * v_step)::numeric, 1), 'circumference'),
            ('waist', round((76 + 6 * v_step)::numeric, 1), 'circumference'),
            ('hip', round((102 + 6 * v_step)::numeric, 1), 'circumference'),
            ('shoulder_width', round((38 + 1.5 * v_step)::numeric, 1), 'linear'),
            ('sleeve_width', round((32 + 2.5 * v_step)::numeric, 1), 'circumference'),
            ('length', round((105 + 2 * v_step)::numeric, 1), 'linear'),
            ('armhole', round((44 + 2 * v_step)::numeric, 1), 'circumference')
          ) as t(point_id, cm, basis)
        );
      else
        v_points := (
          select jsonb_object_agg(point_id, jsonb_build_object(
            'point', point_id,
            'cm', cm,
            'enteredValue', cm,
            'enteredUnit', 'cm',
            'enteredBasis', basis,
            'definitionsVersion', '0.2.0-draft',
            'source', 'seller_reported',
            'measuredAt', v_now
          ))
          from (values
            ('waist', round((72 + 6 * v_step)::numeric, 1), 'circumference'),
            ('hip', round((98 + 6 * v_step)::numeric, 1), 'circumference'),
            ('length', round((70 + 2 * v_step)::numeric, 1), 'linear'),
            ('hem', round((150 + 10 * v_step)::numeric, 1), 'circumference')
          ) as t(point_id, cm, basis)
        );
      end if;

      update public.product_variants
      set fit_measurements = v_points
      where id = v_variant.id;

      -- jsonb keys cannot be null; nameless variants still get variant-level measurements only.
      if v_variant.name is not null and btrim(v_variant.name) <> '' then
        v_by_name := v_by_name || jsonb_build_object(v_variant.name, v_points);
      end if;
      v_variants := v_variants + 1;
    end loop;

    update public.products
    set fit_category = v_category,
        fit_construction = v_construction,
        fit_intended_fit = 'regular',
        fit_material = jsonb_build_object(
          'composition', 'TEST DATA - not a real fabric claim',
          'stretch', 'none',
          'stretchDirection', 'unknown',
          'recovery', 'unknown',
          'lining', 'unknown'
        ),
        fit_variant_measurements = v_by_name,
        fit_data_status = 'structured'
    where id = v_product.id;

    v_products := v_products + 1;
    raise notice 'Dummy fit data: % [% / %]', v_product.title, v_product.category, v_category;
  end loop;

  raise notice 'Done. Updated % products and % variants with dummy fit measurements.', v_products, v_variants;
end $$;

-- Show the products that now carry dummy fit data.
select
  p.title,
  p.category,
  p.fit_category,
  p.fit_intended_fit,
  p.fit_data_status,
  (
    select count(*)
    from public.product_variants v
    where v.product_id = p.id and v.fit_measurements <> '{}'::jsonb
  ) as sizes_with_data
from public.products p
where p.fit_material->>'composition' = 'TEST DATA - not a real fabric claim'
order by p.category, p.fit_category, p.title;

/*
  Rollback: removes the dummy data from every product this script marked.

  do $$
  declare
    v_id uuid;
  begin
    for v_id in
      select id from public.products
      where fit_material->>'composition' = 'TEST DATA - not a real fabric claim'
    loop
      update public.product_variants
      set fit_measurements = '{}'::jsonb
      where product_id = v_id;

      update public.products
      set fit_category = null,
          fit_construction = '{}'::jsonb,
          fit_intended_fit = null,
          fit_material = '{}'::jsonb,
          fit_variant_measurements = '{}'::jsonb,
          fit_data_status = 'unassessed'
      where id = v_id;
    end loop;
  end $$;
*/
