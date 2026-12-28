# Parrel Fit: measurement and assessment core (draft 0.2.0)

Pure TypeScript domain modules. They import nothing from the rest of Parrel and touch no database, UI or routes.

- `units.ts`: unit conversion and tailor-style input parsing.
- `definitions.ts`: versioned measurement definitions and data-entry sanity ranges.
- `normalize.ts`: body and garment normalization into centimetres.
- `categories.ts`: progressive category requirements for tops, shirts/blouses, trousers, dresses and skirts.
- `assessment.ts`: deterministic, policy-driven ease comparison and size selection.

## Persistence and API
- `fit_profiles.measurement_data` stores normalized body points with original entered values, units, source and measured timestamp.
- `products.fit_*` stores garment-level fit metadata.
- `product_variants.fit_measurements` stores actual measurements for each size/variant.
- `/api/v1/fit/measurement-definitions` publishes the versioned contract.
- `/api/v1/fit/body-profile` reads and writes the signed-in customer's private profile.
- `/api/v1/fit/products/[productId]` reads and writes seller-owned product fit data.

## Important limits
- All measurement protocols and sanity ranges are drafts pending review by a tailor/fashion designer.
- Sanity ranges detect likely entry mistakes; they are not fit thresholds.
- Flat circumference widths are doubled; linear measurements are never doubled.
- Armhole seam circumference is not compared with body upper-arm circumference. Sleeve width is the corresponding garment point.
- Fabric stretch information is recorded but is not yet used to relax fit constraints.
- The assessment engine does not invent acceptable ease thresholds. A recommendation requires a complete set of required measurements and a matching, non-draft rule set that has been reviewed and validated. Until then, it returns the measured differences and an explicit calibration status rather than false confidence.
- No ease scoring, size ranking or fit guarantees are active until the rule set is calibrated.
