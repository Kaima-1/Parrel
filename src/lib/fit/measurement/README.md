# Parrel Fit measurement and assessment core

Pure TypeScript domain modules; no database, UI, or Next.js dependency.

- `units.ts`: unit conversion and tailor-style input parsing.
- `definitions.ts`: versioned measurement definitions and data-entry sanity ranges.
- `normalize.ts`: body and garment normalization into centimetres.
- `categories.ts`: progressive category requirements.
- `assessment.ts`: deterministic, policy-driven ease comparison and size selection.

The assessment engine does not invent acceptable ease thresholds. A recommendation requires a complete set of required measurements and a matching, non-draft rule set that has been reviewed and validated. Until then, it returns the measured differences and an explicit calibration status rather than false confidence.

Flat circumference garment measurements are doubled by the normalizer; linear measurements are not. Fabric stretch is not used to expand a garment's measurements until measured stretch/recovery data and category-specific rules have been validated.
