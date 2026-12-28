# Parrel Fit Measurement & Assessment API — v1

This milestone adds the deterministic fit-assessment layer on top of the measurement foundation.

The engine compares recorded body and garment measurements and can rank sizes, but the bundled rule library is intentionally empty (`0-uncalibrated`). Until fit rules have been reviewed by a tailor and validated in physical try-ons, live checks return `needs_calibration` with the measured differences and **do not recommend a size**.

## Versioning

- Measurement definitions: `0.2.0-draft`
- Assessment engine: `1.1.0`
- Bundled rule library: `0-uncalibrated`

Responses carry the version values used so old assessments can be traced back to their inputs.

## Authentication and privacy

- Customer body-profile, fit-check, evaluation and feedback endpoints require the signed-in user's session.
- Body measurements are private to that customer. `fit_profiles` remains protected by row-level security.
- `/api/v1/fit/assess` uses stored body measurements only when the profile has a `consent_at` timestamp. Without consent those measurements are ignored.
- `/api/v1/fit/assess` returns the target product only when it is published, or when the signed-in user owns the product's store.
- Seller product endpoints require the signed-in owner of the product's store.
- `POST /api/v1/fit/evaluate` is the stateless, partner-facing contract. For now it still requires a Parrel session; partner API keys, tenant isolation, rate limits and metering are a later integration layer.

## 1. Measurement definitions

`GET /api/v1/fit/measurement-definitions`

Returns the versioned contract: units, comparison modes, fit preferences, rule-validation levels, category requirements, draft style/silhouette options, body↔garment fit-point mapping, body points, garment points and the body-sex metadata.

`bodySexes` lists `female` and `male`, each with three self-described body types and the sex-specific label for the shared chest point (`bust`: "Bust" for female, "Chest" for male). Body sex and body type are context only and never change fit thresholds.

`calibratedRuleSets` is the number of bundled rule sets (currently `0`). Definitions, protocols, styles, mapping, body-type wording and sanity ranges are drafts pending tailor/fashion-designer review; sanity ranges are not fit thresholds.

## 2. Customer body profile

`GET /api/v1/fit/body-profile`

Returns the signed-in customer's normalized measurements, fit preference, preferred display unit, consent timestamp, profile version and `bodyInfo` (`{ heightCm, weightKg, sex, bodyType }`, each `null` when unset or no longer valid).

`PUT /api/v1/fit/body-profile`

```json
{
  "measurements": {
    "bust": { "value": "36", "unit": "in" },
    "waist": { "value": "29 1/2", "unit": "in" },
    "hip": { "value": "98", "unit": "cm" }
  },
  "removeMeasurements": ["neck"],
  "fitPreference": "oversized",
  "unitPreference": "in",
  "consent": true,
  "bodyInfo": { "height": "170", "heightUnit": "cm", "weightKg": "68", "sex": "female", "bodyType": "curvy" }
}
```

- Values are normalized to centimetres and stored with the original entered value/unit, source (`self_reported`), timestamp and definitions version.
- Partial profiles are supported. `measurements` may be `{}` or omitted when saving only body info or fit preference.
- `fitPreference`: `slim` (shown as Fitted; the engine treats it as `fitted`), `regular`, `relaxed` or `oversized`. `fitted` is accepted as an alias for `slim`. `oversized` requires migration 146.
- Shopper preference is stored and compared separately from each garment's `intendedFit`; the engine never merges the two.
- `bodyInfo` is optional and stored inside `fit_profiles.details.body_info` (no migration needed):
  - `sex`: `female` or `male`. It only labels the shared chest point (`bust` → "Bust" for female, "Chest" for male) and selects which body-type list is offered; it never changes measurements or fit thresholds.
  - `bodyType`: three conventional build options per sex — female: `slim` ("Slim"), `curvy` ("Curvy"), `plus_size` ("Plus size"); male: `slim` ("Slim"), `athletic` ("Athletic"), `plus_size` ("Plus size"). `slim` and `plus_size` are shared ids; `curvy` is female-only and `athletic` is male-only. A body type without a sex, one from the other sex's list, or an older value (for example `muscular` or shape names) is rejected with `422` and ignored on read.
  - Partial `bodyInfo` updates only affect the keys sent: omitted keys are kept, blank keys are cleared. Changing or clearing `sex` clears a stored `bodyType` unless a new valid one is sent in the same request.
  - `bodyInfo` fields also accept `422` field issues (`point`: `height`, `weight`, `sex` or `bodyType`).

## 3. Seller garment data

`GET /api/v1/fit/products/{productId}`

Returns fit metadata and measurements for the seller's own product and variants.

`PUT /api/v1/fit/products/{productId}`

```json
{
  "fitCategory": "shirts_blouses",
  "construction": { "sleeves": "short", "hasCollar": true, "style": "regular" },
  "intendedFit": "regular",
  "unit": "cm",
  "material": {
    "composition": "95% cotton, 5% elastane",
    "stretch": "slight",
    "stretchDirection": "horizontal",
    "recovery": "unknown",
    "lining": "unlined"
  },
  "variants": [
    {
      "variantId": "00000000-0000-4000-8000-000000000001",
      "measurements": {
        "bust": { "value": "48", "unit": "cm", "basis": "flat" },
        "waist": { "value": "45", "unit": "cm", "basis": "flat" },
        "shoulder_width": { "value": "38", "unit": "cm" },
        "sleeve_width": { "value": "17", "unit": "cm", "basis": "flat" },
        "sleeve_length": { "value": "22", "unit": "cm" },
        "collar": { "value": "40", "unit": "cm", "basis": "circumference" }
      }
    }
  ]
}
```

The example IDs and measurements are illustrative only.

- Every supplied variant must belong to the seller's product.
- Circumference measurements must say whether they were taken flat or all the way around. Flat widths are doubled after unit conversion; linear measurements are never doubled.
- `construction.style` is optional and must belong to the category's draft style list; unknown or mismatched values are dropped.
- `material` values outside the known options become `unknown`; nothing is assumed.
- Product status: `unassessed` (none), `basic` (some), `structured` (all required points for every submitted variant), `verified` (reserved for independent verification; this API never assigns it).
- The legacy `products.size_guide` text is retained and not overwritten.

## 4. Stateless fit evaluation

`POST /api/v1/fit/evaluate`

The caller sends the body profile and garment variants directly; nothing is read from or written to product/profile tables. This is the contract a B2B caller will use later.

```json
{
  "category": "skirts",
  "construction": { "style": "a_line" },
  "intendedFit": "regular",
  "preference": "relaxed",
  "material": {
    "composition": "100% cotton",
    "stretch": "none",
    "stretchDirection": "unknown",
    "recovery": "unknown",
    "lining": "unlined"
  },
  "body": {
    "measurements": {
      "waist": { "value": "29 1/2", "unit": "in" },
      "hip": { "cm": 100, "source": "tailor_measured" }
    }
  },
  "variants": [
    {
      "id": "m",
      "label": "M",
      "measurements": {
        "waist": { "value": "80", "unit": "cm", "basis": "circumference" },
        "hip": { "value": "51", "unit": "cm", "basis": "flat" },
        "length": { "value": "70", "unit": "cm" }
      }
    }
  ]
}
```

Input rules:

- Body points accept `{ "cm": number, "source"?: "self_reported" | "tailor_measured" | "other" }` or `{ "value": string | number, "unit"?: "cm" | "in", "source"?: ... }`.
- Garment points accept `{ "cm": number, "source"?: "seller_reported" | "independently_measured" | "other" }` where `cm` is already the full circumference for circumference points and the length for linear points (a `basis` may be omitted, or must be the matching canonical basis), or `{ "value": ..., "unit"?: ..., "basis"?: "flat" | "circumference" | "linear", "source"?: ... }` for raw values. Circumference points require a basis.
- Optional top-level `unit` is the fallback for raw values with no unit of their own.
- `intendedFit` and `preference` default to `regular`.
- Invalid requests return `422` with `{ "error": "...", "issues": [{ "code", "message", "point" }] }`.

Fit-point mapping (draft; `abs` = garment-only dimension compared with a target range):

| Category | Ease / length comparisons | Garment-only (`abs`) |
| --- | --- | --- |
| `tops` | bust, shoulder_width, waist (optional), upper_arm → sleeve_width, arm_length → sleeve_length (length) | length (optional) |
| `shirts_blouses` | bust, waist, shoulder_width, upper_arm → sleeve_width, arm_length → sleeve_length (length), neck → collar | length (optional), armhole (optional) |
| `trousers` | waist, hip, thigh, inseam → inseam (length) | front_rise, back_rise, outseam, leg_opening (optional) |
| `dresses` | bust, waist, hip, shoulder_width, upper_arm → sleeve_width, arm_length → sleeve_length (length) | length, armhole (optional) |
| `skirts` | waist, hip | length, hem (optional) |

Sleeve, collar and armhole points are included only according to the garment's construction. `upper_arm` is never compared with the armhole seam.

Response: `{ engineVersion, definitionsVersion, ruleLibraryVersion, warnings, assessment }`. See section 6 for the assessment contract.

## 5. Product fit check

`POST /api/v1/fit/assess` with `{ "productId": "uuid" }`.

Uses the signed-in shopper's consented body profile and the product's structured garment data:

- category (`fit_category`, or title inference when absent), construction (sleeves, collar, style),
- seller's `fit_intended_fit`, `fit_material`, `fit_data_status`,
- per-variant measurements and measurement sources.

It matches a rule set by category + intended fit + shopper preference + style, runs the assessment, and adds the result under `assessment`. Response fields:

```json
{
  "status": "needs_calibration",
  "fitCategory": "skirts",
  "construction": {},
  "intendedFit": "regular",
  "fitPreference": "relaxed",
  "preference": "relaxed",
  "sex": "female",
  "unitPreference": "cm",
  "consentAt": "2026-12-28T00:00:00.000Z",
  "calibration": "uncalibrated",
  "rulesVersion": null,
  "body": { "required": [], "optional": [], "missing": [] },
  "garment": { "required": [], "optional": [], "missing": [], "hasData": true, "sizeCount": 3 },
  "assessment": { "...": "see section 6" }
}
```

HTTP `status` values: `recommended`, `needs_calibration`, `needs_measurements`, `no_acceptable_size`, plus `no_garment_data` when no size has any measurement yet. `assessment` is `null` for early `needs_measurements` (missing shopper body points) and `no_garment_data` responses.

Progressive prompting in the app:

- Fit check is shown only on products in the shop's `women` and `men` categories (other categories are not prompted).
- When measurements are missing, the fit-check sheet asks only for the body points that garment type and construction require, using the shopper's sex-aware labels, and lets the shopper pick female/male if the profile has no sex yet. Saved answers go into the private profile for next time.
- The measurement profile page shows female and male options with three matching body types and labels the chest point accordingly.
- Onboarding has an optional second step for sex, fit preference and the three most-used measurements (`bust`, `waist`, `hip`).
- A dismissible fit reminder appears on the cart's Items tab when the cart contains women's or men's clothing and the signed-in shopper's profile is incomplete or lacks consent. "Not now" or following "Add measurements" snoozes it on that device for 14 days; a complete profile hides it.

## 6. Assessment output contract

Top-level assessment fields:

- `algorithmVersion`, `definitionsVersion`, `rulesVersion` (null when no rule set was applied), `calibration`: `uncalibrated` | `tailor_reviewed` | `pilot_validated`.
- `status`: `recommended` | `needs_measurements` | `needs_calibration` | `no_acceptable_size`.
- `category`, `construction`, `intendedFit`, `preference`.
- `recommendedSize`: `{ id, label, warnings[] }` or `null`.
- `alternatives`: other acceptable sizes ranked by penalty, each with `{ id, label, score, status, tradeOff }`.
- `fitAssessment`: area-by-area results for the recommended size (empty without a recommendation).
- `sizes`: every candidate with `sizeId`, `sizeLabel`, `status`, `score`, `areas`, `missingBodyPoints`, `missingGarmentPoints`, `uncalibratedPoints`, `failedCriticalPoints`, `warnings`, `reasons`.
- `missingInformation`: `{ body[], garment: { [sizeId]: point[] }, calibration: { ruleSetMatched, ruleSetUsable, ruleSetVersion, validation, missingPoints[] } }`.
- `confidence`: `{ level: "none" | "low" | "moderate" | "high", reasons[] }`.
- `explanation` (plain language) and `disclaimer`.

Area fields: `point`, `label`, `mode` (`ease` | `length` | `absolute`), `bodyPoint`, `garmentPoint`, `bodyCm`, `garmentCm`, `differenceCm` (`garment - body` for ease/length; `garment - rule.targetCm` for calibrated absolute points; null when not retrievable), `status`, `critical`, `explanation`.

Area statuses: `within_range`, `too_tight`, `too_loose`, `too_short`, `too_long`, `outside_range`, `not_calibrated`.

Size statuses: `acceptable`, `acceptable_with_warning`, `not_recommended`, `not_assessable`.

Scoring and gates:

- A required area without a usable rule makes the size `not_assessable`; a recommendation needs every required area to have a valid rule.
- Critical-area violations reject a size (`not_recommended`); a good average can never hide one.
- Non-critical violations are penalised by asymmetric slopes outside the acceptable interval and produce `acceptable_with_warning` with warnings. Inside the interval the penalty is zero.
- `score` is the weighted average penalty over assessed points (lower is better).
- Candidates are ranked by score, then acceptable before warning, then fewer warnings.

Confidence rubric (this describes the strength of evidence, not a claimed probability of fit):

- `+2` pilot-validated rules, `+1` tailor-reviewed rules.
- `+1` when every compared body measurement is `tailor_measured`.
- `+1` when every compared garment measurement is `independently_measured`.
- `-1` when the recommended size has warnings.
- `>= 4` high, `>= 2` moderate, otherwise low. No recommendation → `none`.

## 7. Fit feedback

`POST /api/v1/fit/feedback` (migration 146)

```json
{
  "productId": "uuid",
  "sizeLabel": "M",
  "recommendedSizeLabel": "M",
  "result": "too_tight",
  "notes": "Fits around the waist but tight across the hip.",
  "algorithmVersion": "1.1.0",
  "definitionsVersion": "0.2.0-draft",
  "rulesVersion": null
}
```

- `result`: `fits_well`, `too_tight`, `too_loose`, `too_short`, `too_long`, `too_small`, `too_large`, `returned`.
- Only published products can receive feedback from shoppers.
- Rows are private to the submitting user via RLS. They are unverified calibration evidence, not physical try-on validation. Returns `503` until migration 146 is applied.

## Rule sets and calibration status

A rule set is keyed by category + intended fit + shopper preference (+ optional style). Each point rule has `minCm`, `maxCm`, `targetCm`, optional `weight`, `critical`, `tightPenaltyPerCm` and `loosePenaltyPerCm`.

Validation levels:

- `draft`: recorded but never usable for recommendations.
- `tailor_reviewed`: thresholds reviewed by a tailor/fashion designer; may be used, confidence accounts for missing physical validation.
- `pilot_validated`: thresholds tested against physical try-on results.

The bundled library (`FIT_RULE_SETS` in `src/lib/fit/measurement/rules.ts`) is empty on purpose. Live checks therefore return `needs_calibration` with measured differences and no suggested size. Adding rules requires tailor review and physical validation; do not invent thresholds. When a rule set is added, bump `RULE_LIBRARY_VERSION`.

## Storage

- `fit_profiles.measurement_data`: versioned body measurements.
- `fit_profiles.details.body_info`: optional sex, body type, height and weight.
- `products.fit_category`, `fit_construction`, `fit_intended_fit`, `fit_material`, `fit_variant_measurements`: product-level metadata and a stable name-keyed backup.
- `product_variants.fit_measurements`: measurements attached to the exact variant.
- `fit_feedback` (migration 146): private customer-reported fit outcomes.

The stable name-keyed backup remains because the existing product editor deletes and recreates variant rows when saving edits.

## Still not implemented

- Tailor-reviewed and physically validated rule sets, and any fit-accuracy claims.
- Stretch-based adjustments from independently tested fabric (seller-reported stretch never widens ranges; evidence level 3 is not collected).
- B2B partner credentials, tenant isolation, rate limits, usage metering, partner dashboard and a formal OpenAPI document.
- Public customer access to seller measurements.
- Post-purchase feedback UI wired to orders (the feedback endpoint exists for API-first integration).
- Fit prompts at checkout or on non-cart pages; only the product-page fit check and the cart reminder exist today.
- Female-only measurement points beyond the shared definitions (none were invented; the existing garment-type rules decide which points are prompted).
- Manual database migration application: run migrations 145 and 146 in Supabase before deploying features that depend on them.
- Manual deployment: pushing to `main` runs CI only; the Cloudflare Worker must be deployed with `npm run deploy`.
