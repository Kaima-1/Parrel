# Parrel Fit measurement foundation — patch 145

This patch implements the first three fit-engine milestones against the supplied `clothapp/fashionapp` source snapshot.

## Included

1. **Structured customer profile**
   - Adds `measurement_data`, `profile_version`, `measurement_definitions_version` and `unit_preference` to `fit_profiles`.
   - Keeps the legacy `measurements` JSONB column untouched.
   - Stores normalized centimetres plus the original value/unit, source and measured timestamp.
   - Adds authenticated, private endpoints:
     - `GET/PUT /api/v1/fit/body-profile`
     - `GET /api/v1/fit/measurement-definitions`

2. **Progressive customer UI**
   - Adds `/profile/measurements`.
   - Links to it from the owner's profile and Edit profile.
   - Allows partial profiles; shoppers can add measurements later.
   - Supports cm/in, decimals and tailor-style fractions.
   - Includes fit preference, consent, loading/error/retry/success states.
   - Does not render a mannequin or fit avatar.
   - Redirects the old `/profile/edit/measurements` route to the new page.

3. **Structured seller garment data**
   - Adds product-level fit category, construction, intended fit and material metadata.
   - Adds measurements for each product variant/size.
   - Adds the Parrel Fit section to the existing Add/Edit Product form.
   - Keeps the old `size_guide` field untouched.
   - Uses the versioned seller endpoint:
     - `GET/PUT /api/v1/fit/products/{productId}`
   - Retains a product-level variant-name backup because the current product editor deletes and recreates variant rows on edit. This prevents saved fit measurements from being lost when those IDs change.

## Apply

1. Create a branch or backup before applying.
2. Copy the files in this patch into the matching paths in the project.
3. Run `supabase/migrations/145_structured_fit_measurements.sql` in the Supabase SQL editor (after migration 144).
4. Deploy the application code.
5. Test:
   - `/profile/measurements` while signed in.
   - Partial profile save and subsequent edit.
   - Add a clothing product with size variants.
   - Enter garment measurements for each variant.
   - Edit the same product and confirm the values are still present.
   - Clear the garment type and confirm the legacy size guide remains unchanged.

## Important

- The source archive supplied for this session still contains older avatar/mannequin files. This patch stops using the old avatar route for measurements and replaces the Edit profile fit link. It does not delete unused legacy files because other code may still import them.
- The patch is additive. It does not change the current product size chart, old `/api/fit/check` route, checkout, cart, authentication implementation or payment flows.
- The fit engine does not yet calculate ease, score sizes, rank sizes or make fit guarantees.
- Seller stretch data is recorded only. It is not used to widen measurement tolerances.
- All category definitions and sanity ranges remain drafts pending tailor/fashion-designer review.
- The API uses the existing signed-in user/store-owner authentication. Partner API keys, tenant isolation, rate limits, metering and external B2B onboarding are later work.
- Pure measurement modules passed strict TypeScript checking and runtime smoke tests. The full app typecheck/build/Vitest suite could not be completed because this extracted archive does not contain `node_modules`; full application regression testing is still required.
