"use client";

import { useMemo, useRef, useState } from "react";
import BottomSheet from "@/components/ui/BottomSheet";
import { loginUrl } from "@/lib/auth";
import {
  BODY_POINTS,
  GARMENT_POINTS,
  inferFitCategory,
  isFitCategory,
  normalizeBodyMeasurement,
  rangeHint,
  type BodyPointId,
  type FitCategory,
  type GarmentPointId,
  type Unit,
} from "@/lib/fit/measurement";
import type { FitAssessment } from "@/lib/fit/measurement/assessment";

type AssessStatus =
  | "needs_measurements"
  | "no_garment_data"
  | "needs_calibration"
  | "recommended"
  | "no_acceptable_size";

interface AssessResponse {
  status: AssessStatus;
  fitCategory: FitCategory;
  fitPreference: "slim" | "regular" | "relaxed";
  unitPreference: Unit;
  consentAt: string | null;
  body: { required: BodyPointId[]; optional: BodyPointId[]; missing: BodyPointId[] };
  garment: {
    required: GarmentPointId[];
    optional: GarmentPointId[];
    missing: GarmentPointId[];
    hasData: boolean;
    sizeCount: number;
  };
  assessment: FitAssessment | null;
}

const GARMENT_NOUN: Record<FitCategory, string> = {
  tops: "top",
  shirts_blouses: "shirt or blouse",
  trousers: "pair of trousers",
  dresses: "dress",
  skirts: "skirt",
};

const AREA_STATUS: Record<string, { label: string; className: string }> = {
  within_range: { label: "Within range", className: "text-emerald-700 dark:text-emerald-300" },
  too_tight: { label: "Too tight", className: "text-red-600 dark:text-red-300" },
  too_loose: { label: "Too loose", className: "text-amber-700 dark:text-amber-300" },
  not_calibrated: { label: "Not calibrated", className: "text-gray-500" },
};

const SIZE_STATUS: Record<string, { label: string; className: string }> = {
  acceptable: { label: "Closest match", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  rejected: { label: "Outside a fit range", className: "bg-red-500/15 text-red-600 dark:text-red-300" },
  not_assessable: { label: "Could not assess", className: "bg-[var(--inset-bg)] text-gray-600 dark:text-gray-300" },
};

const fmt = (n: number) => String(Math.round(n * 10) / 10);
const pointLabel = (point: string) => BODY_POINTS[point as BodyPointId]?.label || GARMENT_POINTS[point as GarmentPointId]?.label || point;
const inputClass = "ui-field !rounded-xl h-12 !py-0";

export default function ProductFitCheck({ product, me }: { product: any; me: any }) {
  const category = product?.category === "women" || product?.category === "men" ? product.category : null;
  const fitCategory: FitCategory | null = product
    ? isFitCategory(product.fit_category)
      ? product.fit_category
      : inferFitCategory(String(product.title || ""))
    : null;
  const eligible = !!category && !!fitCategory;

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AssessResponse | null>(null);
  const [error, setError] = useState("");
  const [unauthorized, setUnauthorized] = useState(false);
  const [values, setValues] = useState<Partial<Record<BodyPointId, string>>>({});
  const [unit, setUnit] = useState<Unit>("cm");
  const [touched, setTouched] = useState<Partial<Record<BodyPointId, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverIssues, setServerIssues] = useState<Partial<Record<BodyPointId, string>>>({});
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const fieldRefs = useRef<Partial<Record<BodyPointId, HTMLInputElement | null>>>({});

  const missingBody = data?.status === "needs_measurements" ? data.body.missing : [];

  const pointIssues = useMemo(() => {
    const out: Partial<Record<BodyPointId, string>> = {};
    for (const point of missingBody) {
      const raw = values[point]?.trim();
      if (!raw) continue;
      const res = normalizeBodyMeasurement(point, { value: raw, unit }, { defaultUnit: unit });
      if (!res.ok && res.issues[0]) out[point] = res.issues[0].message;
      else if (serverIssues[point]) out[point] = serverIssues[point];
    }
    return out;
  }, [values, unit, missingBody, serverIssues]);

  if (!eligible) return null;

  const check = async () => {
    setLoading(true);
    setError("");
    setUnauthorized(false);
    try {
      const res = await fetch("/api/v1/fit/assess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setUnauthorized(true);
        setData(null);
        return;
      }
      if (!res.ok) throw new Error(json.error || "Could not check fit right now.");
      const next = json as AssessResponse;
      setData(next);
      setUnit(next.unitPreference === "in" ? "in" : "cm");
      setConsent(!!next.consentAt);
      setValues({});
      setTouched({});
      setSubmitAttempted(false);
      setServerIssues({});
      setSaveError("");
    } catch (err: any) {
      setError(err?.message || "Could not check fit right now. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const openCheck = () => {
    setOpen(true);
    if (!me) {
      setUnauthorized(true);
      setData(null);
      return;
    }
    void check();
  };

  const close = () => setOpen(false);

  const saveAndCheck = async () => {
    if (!data) return;
    setSubmitAttempted(true);
    setSaveError("");
    const firstEmpty = missingBody.find((point) => !values[point]?.trim());
    if (firstEmpty) {
      fieldRefs.current[firstEmpty]?.focus();
      setSaveError("Fill in each measurement below, then save.");
      return;
    }
    const firstInvalid = missingBody.find((point) => pointIssues[point]);
    if (firstInvalid) {
      fieldRefs.current[firstInvalid]?.focus();
      setSaveError("Some values need a check. See the highlighted fields.");
      return;
    }
    if (!consent) {
      setSaveError("Please agree to the storage of your body measurements before saving.");
      return;
    }
    setSaving(true);
    try {
      const measurements: Record<string, { value: string; unit: Unit }> = {};
      for (const point of missingBody) measurements[point] = { value: values[point]!.trim(), unit };
      const res = await fetch("/api/v1/fit/body-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          measurements,
          removeMeasurements: [],
          fitPreference: data.fitPreference,
          unitPreference: unit,
          consent: true,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const nextIssues: Partial<Record<BodyPointId, string>> = {};
        if (Array.isArray(json.issues)) {
          for (const item of json.issues) {
            if (typeof item.point === "string") nextIssues[item.point as BodyPointId] = item.message;
          }
        }
        if (Object.keys(nextIssues).length) {
          setServerIssues(nextIssues);
          throw new Error("Some values need a check. See the highlighted fields.");
        }
        throw new Error(json.error || "Could not save your measurements. Please try again.");
      }
      await check();
    } catch (err: any) {
      setSaveError(err?.message || "Could not save your measurements. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const noun = fitCategory ? GARMENT_NOUN[fitCategory] : "item";
  const signInHref = loginUrl(`/product/${product.id}`);
  const assessment = data?.assessment || null;
  const consentKnown = !!data?.consentAt;

  return (
    <>
      <button
        type="button"
        onClick={openCheck}
        className="mt-5 flex w-full items-center justify-between gap-3 rounded-3xl border border-[var(--card-edge)] bg-[var(--inset-bg)] px-4 py-3 text-left press"
      >
        <span className="min-w-0">
          <span className="block text-sm font-extrabold">Check fit</span>
          <span className="mt-0.5 block text-[11.5px] leading-snug text-gray-500">Parrel asks only for what this {noun} needs.</span>
        </span>
        <span className="shrink-0 rounded-full bg-[var(--accent)] px-3.5 py-2 text-[11px] font-extrabold text-white">Check fit</span>
      </button>

      {open && (
        <BottomSheet
          onClose={close}
          className="bg-[var(--app-bg)] text-[var(--app-text)] max-h-[88dvh] md:max-h-[84dvh]"
          desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[520px]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--card-edge)] px-4 pb-3 pt-2 md:pt-5">
            <div className="min-w-0">
              <h2 className="text-base font-extrabold">Check fit</h2>
              <p className="truncate text-[11.5px] text-gray-500">{product.title}</p>
            </div>
            <button type="button" onClick={close} aria-label="Close fit check" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--inset-bg)] text-xl press">×</button>
          </div>

          <div data-sheet-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4" style={{ maxHeight: "calc(88dvh - 150px)" }}>
            {loading && (
              <div className="space-y-3" aria-label="Checking your fit">
                <div className="h-4 w-2/3 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
                <div className="h-20 w-full animate-pulse rounded-2xl bg-black/5 dark:bg-white/10" />
                <div className="h-4 w-1/2 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
              </div>
            )}

            {!loading && unauthorized && (
              <div className="space-y-3">
                <p className="text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">Sign in to check fit with your private measurements.</p>
                <a href={signInHref} className="ui-btn inline-flex h-11 items-center rounded-full px-4 text-[13px] font-extrabold press">Sign in</a>
              </div>
            )}

            {!loading && !unauthorized && error && (
              <div role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                <p>{error}</p>
                <button type="button" onClick={() => void check()} className="mt-2 min-h-11 font-bold underline">Try again</button>
              </div>
            )}

            {!loading && !unauthorized && !error && data && data.status === "needs_measurements" && (
              <>
                <div>
                  <p className="text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">
                    To check fit for this {noun}, Parrel only needs {missingBody.length === 1 ? "one measurement" : `${missingBody.length} measurements`} you have not saved yet. These are saved to your private profile for next time.
                  </p>
                  <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-gray-500">
                    <span>Units</span>
                    <select
                      aria-label="Measurement unit"
                      className="ui-field !w-[130px] !rounded-full !h-10 !py-0 text-xs"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value === "in" ? "in" : "cm")}
                    >
                      <option value="cm">Centimetres</option>
                      <option value="in">Inches</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-3">
                  {missingBody.map((point) => {
                    const def = BODY_POINTS[point];
                    const raw = values[point] || "";
                    const liveIssue = pointIssues[point];
                    const emptyIssue = submitAttempted && !raw.trim() ? `Enter your ${def.label.toLowerCase()}.` : "";
                    const message = (submitAttempted || touched[point]) ? (liveIssue || emptyIssue) : "";
                    return (
                      <div key={point} className={`rounded-2xl border p-3 ${message ? "border-red-400" : "border-[var(--card-edge)]"}`}>
                        <div className="mb-1.5 flex items-baseline justify-between gap-2">
                          <label htmlFor={`fit-check-${point}`} className="block text-[13px] font-bold">{def.label}</label>
                          <span className="text-[10px] font-semibold text-gray-400">Expected {rangeHint(def, unit)}</span>
                        </div>
                        <input
                          id={`fit-check-${point}`}
                          ref={(el) => { fieldRefs.current[point] = el; }}
                          className={`${inputClass} ${message ? "!border-red-500" : ""}`}
                          inputMode="decimal"
                          autoComplete="off"
                          maxLength={12}
                          value={raw}
                          onChange={(e) => {
                            setValues((prev) => ({ ...prev, [point]: e.target.value }));
                            if (serverIssues[point]) setServerIssues((prev) => ({ ...prev, [point]: undefined }));
                          }}
                          onBlur={() => setTouched((prev) => ({ ...prev, [point]: true }))}
                          placeholder={unit === "cm" ? "e.g. 92" : "e.g. 36 or 36 1/2"}
                          aria-invalid={!!message}
                          aria-describedby={`fit-check-${point}-help`}
                        />
                        <p id={`fit-check-${point}-help`} className="mt-1.5 text-[11px] leading-relaxed text-gray-500">{def.protocol}</p>
                        {message && <p className="mt-1 text-[11.5px] font-semibold leading-relaxed text-red-600 dark:text-red-300">{message}</p>}
                      </div>
                    );
                  })}
                </div>

                {!consentKnown && (
                  <label className="flex items-start gap-3 text-xs leading-relaxed text-gray-500">
                    <input type="checkbox" className="mt-0.5 accent-[var(--accent)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    <span>I agree to Parrel securely storing my body measurements to provide personalized clothing-fit recommendations. These measurements are private to my account and are not shown to sellers.</span>
                  </label>
                )}

                {saveError && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">{saveError}</p>}

                <button
                  type="button"
                  onClick={() => void saveAndCheck()}
                  disabled={saving}
                  className="ui-btn h-12 w-full rounded-full text-sm font-extrabold press disabled:opacity-50"
                >
                  {saving ? "Saving and checking…" : "Save and check fit"}
                </button>
              </>
            )}

            {!loading && !unauthorized && !error && data && data.status === "no_garment_data" && (
              <>
                <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
                  <p className="text-[13px] font-bold">Your measurements for this {noun} are saved.</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-gray-600 dark:text-gray-300">
                    The seller has not added garment measurements for this item yet, so Parrel cannot compare sizes for you here. Ask the seller, or check their size guide below.
                  </p>
                </div>
                {data.garment.missing.length > 0 && (
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500">Seller measurements needed</p>
                    <p className="mt-1 text-[12.5px] text-gray-600 dark:text-gray-300">{data.garment.missing.map(pointLabel).join(", ")}</p>
                  </div>
                )}
                {product.size_guide ? (
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500">Seller size guide</p>
                    <pre className="mt-1 whitespace-pre-wrap break-words rounded-2xl bg-[var(--inset-bg)] p-3 font-mono text-xs text-gray-700 dark:text-gray-300">{product.size_guide}</pre>
                  </div>
                ) : (
                  <p className="text-[12px] text-gray-500">This product has no written size guide yet.</p>
                )}
                <p className="text-[11.5px] leading-relaxed text-gray-500">Sellers add garment measurements from their product dashboard. Parrel compares your measurements with those, not with guesswork.</p>
              </>
            )}

            {!loading && !unauthorized && !error && data && assessment && (
              <FitResult
                data={data}
                assessment={assessment}
                productTitle={product.title}
                onEditProfile={close}
              />
            )}
          </div>
        </BottomSheet>
      )}
    </>
  );
}

function FitResult({
  data,
  assessment,
  productTitle,
  onEditProfile,
}: {
  data: AssessResponse;
  assessment: FitAssessment;
  productTitle?: string;
  onEditProfile: () => void;
}) {
  const statusNote: Record<string, string> = {
    needs_calibration:
      "Parrel can show how each size compares with your body, but acceptable ease ranges for this garment type still need tailor review. This is a comparison, not a size recommendation.",
    no_acceptable_size:
      "No supplied size passed every checked area. Look at the area details below, or consider a different item.",
    needs_measurements:
      "Some sizes are missing seller measurements, so they could not be assessed.",
    recommended:
      "The suggested size fits within the calibrated ranges for every required area. Check the area details before you buy.",
  };

  return (
    <>
      <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500">Fit check · {GARMENT_NOUN[data.fitCategory]}</p>
        {assessment.recommendedSize ? (
          <p className="mt-1 text-2xl font-black leading-tight">Suggested size: {assessment.recommendedSize.label}</p>
        ) : (
          <p className="mt-1 text-[15px] font-extrabold leading-snug">No size recommendation yet</p>
        )}
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-gray-600 dark:text-gray-300">{statusNote[assessment.status] || assessment.explanation}</p>
        <p className="mt-1 text-[11px] text-gray-500">Your fit preference: {data.fitPreference}. Measurements are compared in centimetres.</p>
      </div>

      {data.garment.missing.length > 0 && (
        <p className="rounded-xl bg-amber-500/10 p-3 text-[12px] font-semibold text-amber-800 dark:text-amber-300">
          Seller measurements missing for: {data.garment.missing.map(pointLabel).join(", ")}. Sizes that lack them are not assessed.
        </p>
      )}

      {assessment.sizes.length === 0 && (
        <p className="text-[13px] text-gray-600 dark:text-gray-300">This product has no size options with measurements to compare.</p>
      )}

      {assessment.sizes.map((size) => {
        const badge = SIZE_STATUS[size.status] || SIZE_STATUS.not_assessable;
        return (
          <section key={size.sizeId} className="rounded-2xl border border-[var(--card-edge)] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold">{size.sizeLabel}</p>
              <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${badge.className}`}>{badge.label}</span>
            </div>
            {size.areas.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {size.areas.map((area) => {
                  const areaStatus = AREA_STATUS[area.status] || AREA_STATUS.not_calibrated;
                  const sign = area.differenceCm >= 0 ? "+" : "−";
                  return (
                    <li key={area.point} className="flex items-start justify-between gap-3 text-[12px]">
                      <div className="min-w-0">
                        <p className="font-bold">{pointLabel(area.point)}</p>
                        <p className="text-gray-500">
                          You {fmt(area.bodyCm)} cm · Garment {fmt(area.garmentCm)} cm · {sign}{fmt(Math.abs(area.differenceCm))} cm
                        </p>
                      </div>
                      <span className={`shrink-0 text-[11px] font-bold ${areaStatus.className}`}>{areaStatus.label}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2 text-[12px] text-gray-500">No comparable measurements for this size.</p>
            )}
            {size.missingGarmentPoints.length > 0 && (
              <p className="mt-2 text-[11px] text-gray-500">Seller has not added: {size.missingGarmentPoints.map(pointLabel).join(", ")}.</p>
            )}
          </section>
        );
      })}

      <p className="text-[11px] leading-relaxed text-gray-500">
        Using your private profile for {productTitle ? `"${productTitle}"` : "this item"}. Fit results are guidance only. Update your measurements in your profile any time.{" "}
        <button type="button" onClick={onEditProfile} className="font-bold underline">Close</button>
      </p>
    </>
  );
}
