# Parrel Fit Measurement API — v1 foundation

This milestone introduces the measurement/profile and seller-data contracts. It does **not** calculate fit or recommend sizes yet.

## Authentication and privacy

- Customer body-profile endpoints require the signed-in customer's session.
- Body measurements are private to that customer. The `fit_profiles` row remains protected by row-level security.
- Seller product endpoints require the signed-in owner of the product's store.
- Seller garment measurements are attached to the product and its variants.
- No external partner API keys or tenant credentials are issued in this milestone.

## 1. Measurement definitions

`GET /api/v1/fit/measurement-definitions`

Returns the current definition version, supported garment categories, body points, garment points and category-specific requirements.

The current version is `0.2.0-draft`. Measurement protocols and sanity ranges still require tailor/fashion-designer review.

## 2. Customer body profile

`GET /api/v1/fit/body-profile`

Returns the signed-in customer's normalized measurements, fit preference, preferred display unit and profile version.

`PUT /api/v1/fit/body-profile`

Example:

```json
{
  "measurements": {
    "bust": { "value": "36", "unit": "in" },
    "waist": { "value": "29 1/2", "unit": "in" },
    "hip": { "value": "98", "unit": "cm" }
  },
  "removeMeasurements": ["neck"],
  "fitPreference": "regular",
  "unitPreference": "in",
  "consent": true
}
```

The API normalizes values to centimetres and stores the original entered value and unit, measurement source (`self_reported`), timestamp and definitions version. Saving a partial profile is supported.

## 3. Seller garment data

`GET /api/v1/fit/products/{productId}`

Returns fit metadata and measurements for the seller's own product and variants.

`PUT /api/v1/fit/products/{productId}`

Example:

```json
{
  "fitCategory": "shirts_blouses",
  "construction": { "sleeves": "short", "hasCollar": true },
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

The API verifies that every supplied variant belongs to the seller's product. Circumference measurements must declare whether they were taken flat or all the way around. Flat circumference widths are doubled after unit conversion; linear measurements are never doubled.

Product status:
- `unassessed`: no structured garment measurements.
- `basic`: some measurements supplied, but required points are incomplete.
- `structured`: all required points supplied for every submitted variant.
- `verified`: reserved for a future independent verification workflow; the current API never assigns this status.

The legacy `products.size_guide` text is retained and is not overwritten by this feature.

## Storage

- `fit_profiles.measurement_data`: versioned body measurements.
- `products.fit_category`, `fit_construction`, `fit_intended_fit`, `fit_material`, `fit_variant_measurements`: product-level metadata and a stable name-keyed backup.
- `product_variants.fit_measurements`: measurements attached to the exact variant.

The stable name-keyed backup is intentional because the existing product editor currently rebuilds variant rows when saving edits. It prevents measurements from being lost if variant IDs are regenerated during that existing flow.

## Not yet implemented

- Ease targets, penalties, critical fit constraints and size ranking.
- Stretch-based fit adjustments.
- Fit confidence or fit guarantees.
- Public customer access to seller measurements.
- B2B partner credentials, tenant isolation, rate limits, usage metering and partner dashboard.

The next milestone is the deterministic fit calculation layer, calibrated with tailor review and physical testing.
