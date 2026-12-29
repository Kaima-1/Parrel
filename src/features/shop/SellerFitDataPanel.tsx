"use client";

import { useState } from "react";

import {
  FIT_CATEGORIES,
  FIT_STYLE_OPTIONS,
  GARMENT_POINTS,
  garmentPointsFor,
  type Construction,
  type FitCategory,
  type GarmentPointId,
  type Unit,
} from "@/lib/fit/measurement";

export interface SellerMeasurementInput {
  value: string;
  unit: Unit;
  basis?: "flat" | "circumference" | "linear";
}
export type VariantMeasurementDraft = Record<string, Record<string, SellerMeasurementInput>>;

const CATEGORY_LABELS: Record<FitCategory, string> = {
  tops: "Tops",
  shirts_blouses: "Shirts & blouses",
  trousers: "Trousers",
  dresses: "Dresses",
  skirts: "Skirts",
};

export default function SellerFitDataPanel({
  category, onCategoryChange, construction, onConstructionChange,
  intendedFit, onIntendedFitChange, material, onMaterialChange,
  variants, unit, onUnitChange, measurements, onMeasurementsChange,
}: {
  category: FitCategory | "";
  onCategoryChange: (v: FitCategory | "") => void;
  construction: Construction;
  onConstructionChange: (v: Construction) => void;
  intendedFit: "fitted" | "regular" | "relaxed" | "oversized";
  onIntendedFitChange: (v: "fitted" | "regular" | "relaxed" | "oversized") => void;
  material: { composition: string; stretch: string; stretchDirection: string; recovery: string; lining: string };
  onMaterialChange: (v: { composition: string; stretch: string; stretchDirection: string; recovery: string; lining: string }) => void;
  variants: { name: string }[];
  unit: Unit;
  onUnitChange: (v: Unit) => void;
  measurements: VariantMeasurementDraft;
  onMeasurementsChange: (v: VariantMeasurementDraft) => void;
}) {
  const spec = category ? garmentPointsFor(category, construction) : null;
  const [bulkCsv, setBulkCsv] = useState("");
  const [bulkMessage, setBulkMessage] = useState("");
  const [bulkError, setBulkError] = useState(false);
  const setValue = (variant: string, point: GarmentPointId, patch: Partial<SellerMeasurementInput>) => {
    const current = measurements[variant]?.[point] || { value: "", unit, basis: defaultBasis(point) };
    onMeasurementsChange({
      ...measurements,
      [variant]: { ...(measurements[variant] || {}), [point]: { ...current, ...patch } },
    });
  };
  const importCsv = () => {
    const lines = bulkCsv.trim().split(/\r?\n/).filter((line) => line.trim());
    if (lines.length < 2) { setBulkError(true); setBulkMessage("Add a header row and at least one size row."); return; }
    const split = (line: string) => line.split(",").map((cell) => cell.trim().replace(/^"|"$/g, ""));
    const headers = split(lines[0]).map((header) => header.toLowerCase());
    const variantColumn = headers.findIndex((header) => ["size", "variant", "variation"].includes(header));
    if (variantColumn < 0) { setBulkError(true); setBulkMessage("The first column must be named size, variant or variation."); return; }
    const pointColumns = headers.map((header, index) => ({ point: header as GarmentPointId, index })).filter(({ point }) => Object.prototype.hasOwnProperty.call(GARMENT_POINTS, point));
    if (!pointColumns.length) { setBulkError(true); setBulkMessage("Add measurement columns using keys such as bust, waist, hip, inseam and length."); return; }
    const known = new Set(variants.map((variant) => variant.name.trim()));
    const next: VariantMeasurementDraft = { ...measurements };
    let imported = 0;
    const unknown: string[] = [];
    for (const line of lines.slice(1)) {
      const cells = split(line); const name = cells[variantColumn] || "";
      if (!known.has(name)) { if (name) unknown.push(name); continue; }
      const row = { ...(next[name] || {}) };
      for (const item of pointColumns) {
        const value = cells[item.index] || ""; if (!value) continue;
        if (!/^\d+(?:\.\d+)?$/.test(value) || Number(value) <= 0) { setBulkError(true); setBulkMessage("Check " + item.point + " for " + name + ". Enter a positive number or leave it blank."); return; }
        row[item.point] = { value, unit, basis: defaultBasis(item.point) };
      }
      next[name] = row; imported += 1;
    }
    if (!imported) { setBulkError(true); setBulkMessage("No rows matched the variation names. Check spelling and spacing."); return; }
    onMeasurementsChange(next); setBulkError(unknown.length > 0);
    setBulkMessage(imported + " size row(s) imported." + (unknown.length ? " Skipped unknown variations: " + unknown.join(", ") + "." : ""));
  };
  const csvTemplate = ["size", ...(spec?.required || []), ...(spec?.optional || [])].join(",") + "\n" + variants.map((variant) => variant.name).join(",");

  const defaultBasis = (point: GarmentPointId) =>
    ["armhole", "collar", "hem"].includes(point) ? "circumference" : GARMENT_POINTS[point].kind === "circumference" ? "flat" : "linear";

const field = "ui-field !rounded-xl h-11 !py-0";
  const label = "block text-[12px] font-bold text-gray-500 mb-1.5";

  return (
    <section className="ui-card p-4 md:p-6 space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--accent)]/10 text-[var(--accent)] text-sm font-black">P</span>
          <h3 className="font-extrabold">Garment measurements</h3>
          <span className="ml-auto rounded-full bg-[var(--accent)]/10 px-2.5 py-1 text-[10px] font-bold text-[var(--accent)]">Parrel Fit</span>
        </div>
        <p className="text-xs leading-relaxed text-gray-500">
          Add the actual measurements for each size. This helps Parrel compare a shopper&apos;s measurements with this garment, not just its size label. You can save partial data and complete it later.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={label}>Garment type</label>
          <select
            className={field}
            value={category}
            onChange={(e) => {
              const next = e.target.value as FitCategory | "";
              if (next !== category) onConstructionChange({ ...construction, style: undefined });
              onCategoryChange(next);
            }}
          >
            <option value="">Select garment type</option>
            {FIT_CATEGORIES.map((key) => <option key={key} value={key}>{CATEGORY_LABELS[key]}</option>)}
          </select>
        </div>
        <div>
          <label className={label}>How is it designed to fit?</label>
          <select className={field} value={intendedFit} onChange={(e) => onIntendedFitChange(e.target.value as typeof intendedFit)}>
            <option value="fitted">Fitted</option>
            <option value="regular">Regular</option>
            <option value="relaxed">Relaxed</option>
            <option value="oversized">Oversized</option>
          </select>
        </div>
        <div>
          <label className={label}>Measurement unit</label>
          <select className={field} value={unit} onChange={(e) => onUnitChange(e.target.value as Unit)}>
            <option value="cm">Centimetres (cm)</option>
            <option value="in">Inches (in)</option>
          </select>
        </div>
        <div>
          <label className={label}>Sleeve construction</label>
          <select className={field} value={construction.sleeves || "unknown"} onChange={(e) => onConstructionChange({ ...construction, sleeves: e.target.value === "unknown" ? undefined : e.target.value as "none" | "short" | "long" })}>
            <option value="unknown">Not specified</option><option value="none">Sleeveless</option>
            <option value="short">Short sleeve</option>
            <option value="long">Long sleeve</option>
          </select>
        </div>
        {category === "shirts_blouses" && (
          <div>
            <label className={label}>Has a collar?</label>
            <select className={field} value={construction.hasCollar === undefined ? "unknown" : construction.hasCollar ? "yes" : "no"} onChange={(e) => onConstructionChange({ ...construction, hasCollar: e.target.value === "unknown" ? undefined : e.target.value === "yes" })}>
              <option value="unknown">Not specified</option><option value="yes">Yes</option><option value="no">No</option>
            </select>
          </div>
        )}
        {category && (
          <div>
            <label className={label}>Style / silhouette (optional)</label>
            <select
              className={field}
              value={construction.style || ""}
              onChange={(e) => onConstructionChange({ ...construction, style: (e.target.value || undefined) as Construction["style"] })}
            >
              <option value="">Not specified</option>
              {FIT_STYLE_OPTIONS[category].map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </div>
        )}
      </div>
      {category && (
        <p className="text-[11px] leading-relaxed text-gray-500">
          Garment type, sleeve style, collar and silhouette decide which measurements matter and which fit rules apply. Style options are drafts pending tailor review; leaving style unspecified is fine.
        </p>
      )}

      <div className="rounded-2xl border border-[var(--card-edge)] bg-[var(--inset-bg)] p-3 space-y-3">
        <h4 className="text-[13px] font-extrabold">Fabric information</h4>
        <div>
          <label className={label}>Fabric composition (optional)</label>
          <input className={field} value={material.composition} maxLength={160} onChange={(e) => onMaterialChange({ ...material, composition: e.target.value })} placeholder="e.g. 95% cotton, 5% elastane" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={label}>Stretch</label><select className={field} value={material.stretch} onChange={(e) => onMaterialChange({ ...material, stretch: e.target.value })}><option value="unknown">Not sure</option><option value="none">No stretch</option><option value="slight">Slight</option><option value="moderate">Moderate</option><option value="high">High</option></select></div>
          <div><label className={label}>Stretch direction</label><select className={field} value={material.stretchDirection} onChange={(e) => onMaterialChange({ ...material, stretchDirection: e.target.value })}><option value="unknown">Not tested</option><option value="horizontal">Horizontal</option><option value="vertical">Vertical</option><option value="multidirectional">Multidirectional</option></select></div>
          <div><label className={label}>Recovery after stretch</label><select className={field} value={material.recovery} onChange={(e) => onMaterialChange({ ...material, recovery: e.target.value })}><option value="unknown">Not tested</option><option value="poor">Poor</option><option value="moderate">Moderate</option><option value="good">Good</option></select></div>
          <div><label className={label}>Lining</label><select className={field} value={material.lining} onChange={(e) => onMaterialChange({ ...material, lining: e.target.value })}><option value="unknown">Not specified</option><option value="lined">Lined</option><option value="unlined">Unlined</option></select></div>
        </div>
        <p className="text-[11px] leading-relaxed text-gray-500">Fabric details are recorded as seller-reported evidence (stretch, direction, recovery, lining). Parrel will not widen fit ranges from untested stretch claims; only independently tested fabric evidence can unlock that in future.</p>
      </div>

      {category && variants.length > 0 && (
        <details className="rounded-2xl border border-[var(--card-edge)] bg-[var(--inset-bg)] p-3">
          <summary className="cursor-pointer text-sm font-extrabold">Enter measurements for many sizes at once</summary>
          <p className="mt-2 text-xs leading-relaxed text-gray-500">Paste CSV data. Use the exact variation names shown in this product and measurement keys such as bust, waist, hip, inseam and length. Blank cells preserve existing values. Unit: {unit}.</p>
          <pre className="mt-2 overflow-x-auto rounded-xl bg-[var(--app-bg)] p-3 text-[11px]">{csvTemplate}</pre>
            <button type="button" onClick={() => { void navigator.clipboard?.writeText(csvTemplate); setBulkMessage("CSV template copied. Add measurements, then paste below."); setBulkError(false); }} className="mt-2 text-xs font-bold text-[var(--accent)] underline">Copy CSV template</button>
          <textarea value={bulkCsv} onChange={(event) => setBulkCsv(event.target.value)} rows={5} className="ui-field mt-3 w-full !rounded-xl font-mono text-xs" placeholder={"size,bust,waist,hip\nS,46,38,50\nM,50,42,54"} />
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={importCsv} className="ui-btn h-10 rounded-full px-4 text-xs font-bold">Import measurements</button>
            <button type="button" onClick={() => { setBulkCsv(""); setBulkMessage(""); }} className="ui-btn-ghost h-10 rounded-full px-4 text-xs font-semibold">Clear</button>
          </div>
          {bulkMessage && <p role="status" className={"mt-2 text-xs " + (bulkError ? "text-amber-600" : "text-emerald-600")}>{bulkMessage}</p>}
        </details>
      )}
      {!category ? (
        <p className="rounded-xl bg-[var(--inset-bg)] p-3 text-xs text-gray-500">Choose a garment type to see the measurements needed for it.</p>
      ) : variants.length === 0 ? (
        <p className="rounded-xl bg-[var(--inset-bg)] p-3 text-xs text-gray-500">Add size options in the Variations section first. Measurements are stored separately for each variant.</p>
      ) : (
        <div className="space-y-4">
          {variants.map((variant) => {
            const required = spec?.required || [];
            const optional = spec?.optional || [];
            return (
              <div key={variant.name} className="rounded-2xl border border-[var(--card-edge)] p-3 md:p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[13px] font-extrabold">{variant.name}</h4>
                  <span className="text-[10px] text-gray-500">{required.filter((p) => !!measurements[variant.name]?.[p]?.value).length}/{required.length} required points</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {required.map((point) => {
                    const def = GARMENT_POINTS[point];
                    const current = measurements[variant.name]?.[point] || { value: "", unit, basis: defaultBasis(point) };
                    return (
                      <div key={point}>
                        <label className={label}>{def.label} <span className="text-[var(--accent)]">*</span></label>
                        <div className="flex gap-2">
                          <input inputMode="decimal" className={`${field} min-w-0 flex-1`} value={current.value} onChange={(e) => setValue(variant.name, point, { value: e.target.value })} placeholder={(current.unit || unit) === "cm" ? "e.g. 48" : "e.g. 19"} />
                          {def.kind === "circumference" ? (
                            <select aria-label={`${def.label} measurement basis`} className={`${field} w-[116px] shrink-0 !px-2`} value={current.basis || "flat"} onChange={(e) => setValue(variant.name, point, { basis: e.target.value as SellerMeasurementInput["basis"] })}>
                              <option value="flat">Flat width</option><option value="circumference">Around</option>
                            </select>
                          ) : null}
                          <span className="flex items-center text-xs text-gray-500">{current.unit || unit}</span>
                        </div>
                        <p className="mt-1 text-[10px] leading-relaxed text-gray-500">{def.protocol}</p>
                      </div>
                    );
                  })}
                </div>
                {optional.length > 0 && (
                  <details className="rounded-xl bg-[var(--inset-bg)] p-3">
                    <summary className="text-xs font-bold text-gray-600 dark:text-gray-300">Optional measurements</summary>
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {optional.map((point) => {
                        const def = GARMENT_POINTS[point];
                        const current = measurements[variant.name]?.[point] || { value: "", unit, basis: defaultBasis(point) };
                        return (
                          <div key={point}>
                            <label className={label}>{def.label}</label>
                            <div className="flex items-center gap-2">
                              <input inputMode="decimal" className={`${field} min-w-0 flex-1`} value={current.value} onChange={(e) => setValue(variant.name, point, { value: e.target.value })} placeholder={`${current.unit || unit} (optional)`} />
                              {def.kind === "circumference" && (
                                <select aria-label={`${def.label} measurement basis`} className={`${field} w-[116px] shrink-0 !px-2`} value={current.basis || defaultBasis(point)} onChange={(e) => setValue(variant.name, point, { basis: e.target.value as SellerMeasurementInput["basis"] })}>
                                  <option value="flat">Flat width</option><option value="circumference">Around</option>
                                </select>
                              )}
                              <span className="text-xs text-gray-500">{current.unit || unit}</span>
                            </div>
                            <p className="mt-1 text-[10px] text-gray-500">{def.protocol}</p>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      )}
      <p className="text-[11px] text-gray-500">Measurements should be taken on the actual garment for each size. For circumference points, select whether you measured across a flat garment or all the way around. Flat widths are doubled automatically.</p>
    </section>
  );
}
