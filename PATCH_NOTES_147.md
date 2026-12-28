# Parrel Fit profile sex, body types and gradual prompting — patch 147

This patch adds body sex and sex-specific body types to the measurement profile, and wires the progressive fit prompts into onboarding and the cart.

No new database migration is needed: everything is stored in the existing `fit_profiles.details.body_info` JSONB (migration 145) and `fit_profiles.measurement_data`. Migration 146 from patch 146 is still required for `oversized` and fit feedback.

## Included

1. **Body sex and sex-specific body types** (`src/lib/fit/measurement/bodyInfo.ts`)
   - `sex`: `female` or `male`, optional. Used only to label the shared chest point (`bust` → "Bust" for female, "Chest" for male) and choose which body-type list to show. Never changes measurements or fit thresholds.
   - Three conventional build options per sex:
     - Female: Slim, Curvy, Plus size (`slim`, `curvy`, `plus_size`).
     - Male: Slim, Athletic, Plus size (`slim`, `athletic`, `plus_size`).
   - A body type without a sex, or from the other sex's list, is rejected server-side. Older values (for example `muscular` or shape names) are ignored on read.
   - `readStoredBodyInfo` and `bodyPointLabel` are shared by the profile and fit-check routes/UI.

2. **Body profile API** (`/api/v1/fit/body-profile`)
   - `GET` returns `bodyInfo.sex` and a validated `bodyType`.
   - `PUT` accepts `bodyInfo.sex`/`bodyType` and partial updates: omitted keys are kept, blank keys are cleared. Changing or clearing `sex` clears a stored body type unless a new valid one is sent.
   - `measurements` may be omitted or `{}` when saving only body info or fit preference.

3. **Measurement profile UI** (`StructuredMeasurementProfile.tsx`)
   - New female/male choice above the body-type section.
   - Three body-build cards with short self-description hints (Slim/Curvy/Plus size for female; Slim/Athletic/Plus size for male) appear only after a sex is chosen.
   - Bust/Chest label and helper copy follow the chosen sex; existing range help, validation and fit preferences are unchanged.

4. **Optional onboarding fit step** (`/onboarding`, `OnboardingFitProfile.tsx`)
   - After username/display name, step 2 of 2 offers fit preference, female/male, unit choice and Bust/Chest, Waist and Hip inputs with consent.
   - "Save & continue" writes the private profile; "Skip for now" finishes onboarding without saving anything.

5. **Gradual prompting**
   - Fit check remains limited to `women` and `men` products.
   - When measurements are missing, the fit-check sheet asks only for the body points the garment needs, uses Bust/Chest labels, and offers a female/male choice when the profile has no sex yet.
   - `/api/v1/fit/assess` now returns `sex` in its response.
   - New `FitMeasurementNudge` card at the top of the cart's Items tab shows only when the cart contains women's or men's clothing and the signed-in shopper's profile is incomplete or lacks consent. "Not now" or "Add measurements" snoozes it on that device for 14 days; a complete profile hides it.

6. **Definitions API**
   - `GET /api/v1/fit/measurement-definitions` now includes `bodySexes` with each sex's three body types and chest label.

## Apply / verify

1. No new SQL script. Run migration 146 in Supabase if it has not been applied yet.
2. Deploy the worker with `npm run deploy` (pushing to `main` only runs CI; it does not deploy).
3. Check:
   - On `/profile/measurements`, choose Female and confirm the chest field becomes "Bust" with Slim, Curvy and Plus size; switch to Male and confirm "Chest" with Slim, Athletic and Plus size.
   - Sign up as a new user and confirm onboarding step 2 saves or skips cleanly.
   - Open Check fit on a women's or men's product with missing measurements; only that garment's required measurements are requested and the sex question appears if unset.
   - Add a women's or men's item to the cart with an incomplete profile; confirm the reminder appears once, "Not now" hides it for 14 days, and a complete profile hides it.

## Important

- No fit thresholds, weights, accuracy claims or female-only measurement points were invented. Body sex and body type are self-described context only.
- Products in kids, lingerie, sports, holidays and other non-women/men categories no longer show fit check or cart reminders, matching the "men and women only" scope.
