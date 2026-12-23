# Fit engine: measurement layer (draft 0.1.0)

Pure TypeScript. Imports nothing from the rest of Parrel, touches no database, no UI, no routes.
Everything is exported from `index.ts`.

What it does
- `units.ts`: cm/inch conversion (2.54), rounding to 0.1 cm, and `parseMeasurement` for typed input ("32 1/2", "32\u00bd", "81cm", '32"').
- `definitions.ts`: the body and garment measurement points, how to take each one, and data-entry sanity ranges. Versioned by `MEASUREMENT_DEFINITIONS_VERSION`.
- `normalize.ts`: turns raw input into centimetres with the entered value, unit and basis kept for audit. Garment circumference points must say `flat` or `circumference`; flat is doubled.
- `categories.ts`: which points each of the five categories needs, adjusted for sleeves and collars, plus `missingBodyPoints` / `missingGarmentPoints` for the progressive profile.

What it deliberately does NOT do
- No ease, penalties, weights, ranking, stretch handling or recommendations. Those come later and need calibration.
- `plausibleCm` ranges only catch typos and unit/basis mix-ups. They are not fit thresholds and say nothing about what fits.
- Ranges are generous and adult-oriented. Kids' sizing is out of scope until reviewed.

Known limits
- A flat/circumference mix-up that lands inside the generous range cannot be detected. That is what verification is for.
- Every definition is flagged `needsTailorReview: true`. The protocols and ranges are drafts until a tailor signs them off.
