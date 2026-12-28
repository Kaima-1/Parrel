# Parrel Fit assessment layer — patch 146

This patch adds the deterministic fit-assessment layer and the shopper/seller UI that goes with it.

## Included

1. **Explicit fit-point mapping** (`src/lib/fit/measurement/mapping.ts`)
   - Maps body measurements to garment measurements per category instead of comparing only same-named points.
   - `upper_arm` ↔ `sleeve_width`, `arm_length` ↔ `sleeve_length`, `neck` ↔ `collar`; armhole, rises, outseam, leg opening, garment length and hem are garment-only dimensions.
   - Fixes the dresses body spec so `arm_length` is a long-sleeve point.

2. **Rule registry** (`src/lib/fit/measurement/rules.ts`)
   - Rules are keyed by category + intended fit + shopper preference (+ optional style), with explicit `draft` / `tailor_reviewed` / `pilot_validated` levels.
   - The bundled library is intentionally empty (`0-uncalibrated`); no thresholds were invented.

3. **Assessment engine v1.1** (`src/lib/fit/measurement/assessment.ts`)
   - Ease, length and garment-only (absolute) comparisons.
   - Asymmetric interval penalties, optional weights, hard critical-area constraints, per-size missing points, calibration gaps, alternatives with trade-offs, confidence rubric and disclaimer.
   - Draft or incomplete rules never produce a recommendation.

4. **Material evidence and confidence**
   - Seller-reported fabric data is graded as level 1/2 evidence only and never widens fit ranges.
   - Confidence describes evidence quality, not a probability of fit.

5. **API-first contracts**
   - New `POST /api/v1/fit/evaluate` stateless evaluation endpoint (currently session-gated).
   - `POST /api/v1/fit/assess` now honours consent, published status, intended fit, fit material, construction style and matched rules.
   - `POST /api/v1/fit/feedback` records private customer fit outcomes.
   - `GET /api/v1/fit/measurement-definitions` publishes mapping, styles, versions and rule-library status.

6. **UI updates**
   - Fit result shows calibrated vs uncalibrated wording, length/garment-only rows, key-point markers, confidence with reasons, alternatives, intended fit vs shopper preference and engine/rules versions.
   - Shopper profile adds the Oversized preference (two-by-two grid on narrow screens).
   - Seller panel adds the optional draft style/silhouette field and updates the fabric-evidence copy.
   - Fit check eligibility opens up to kids, lingerie, sports and holidays categories (or any product with an explicit fit category).

7. **Migration 146**
   - Widens `fit_profiles_fit_preference_check` with `oversized`.
   - Adds the RLS-protected `fit_feedback` table.

## Apply

1. Run `supabase/migrations/145_structured_fit_measurements.sql` and `supabase/migrations/146_fit_preferences_and_feedback.sql` in the Supabase SQL editor.
2. Deploy the application code.
3. Check:
   - Save an Oversized fit preference on `/profile/measurements`.
   - Save a product with a garment type and optional style/silhouette; confirm the style survives a reload.
   - Open Check fit on a product with garment measurements; it must show measured differences and "No size recommendation yet" until a validated rule set exists.
   - Restrict or remove consent and confirm stored measurements are not used in `/api/v1/fit/assess`.

## Important

- No fit thresholds, weights or accuracy percentages were invented; the rule library stays empty until tailor review and physical validation.
- B2B partner authentication, tenant isolation, rate limiting and metering are still future work; `/api/v1/fit/evaluate` uses the existing session auth for now.
- The existing product editor still rebuilds variant rows on save; measurements remain protected by the name-keyed backup and the API's canonical-name lookup.
