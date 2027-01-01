"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import BottomSheet from "@/components/ui/BottomSheet";
import { loginUrl } from "@/lib/auth";
import {
  BODY_POINTS,
  BODY_SEXES,
  BODY_SEX_LABELS,
  GARMENT_POINTS,
  bodyPointLabel,
  inferFitCategory,
  isBodySex,
  isFitCategory,
  normalizeBodyMeasurement,
  rangeHint,
  type BodyPointId,
  type BodySex,
  type FitCategory,
  type GarmentPointId,
  type Unit,
} from "@/lib/fit/measurement";
import type { FitAssessment, FitSizeResult } from "@/lib/fit/measurement/assessment";

type AssessStatus =
  | "needs_measurements"
  | "no_garment_data"
  | "needs_calibration"
  | "recommended"
  | "no_acceptable_size";

interface AssessResponse {
  status: AssessStatus;
  fitCategory: FitCategory;
  intendedFit?: "fitted" | "regular" | "relaxed" | "oversized";
  fitPreference: "slim" | "regular" | "relaxed" | "oversized";
  preference?: "fitted" | "regular" | "relaxed" | "oversized";
  sex?: BodySex | null;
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
  within_range: { label: "Comfortable", className: "text-emerald-700 dark:text-emerald-300" },
  too_tight: { label: "Snug", className: "text-red-600 dark:text-red-300" },
  too_loose: { label: "Loose", className: "text-amber-700 dark:text-amber-300" },
  too_short: { label: "Short", className: "text-red-600 dark:text-red-300" },
  too_long: { label: "Long", className: "text-amber-700 dark:text-amber-300" },
  outside_range: { label: "Outside preferred range", className: "text-red-600 dark:text-red-300" },
  not_calibrated: { label: "Not yet assessed", className: "text-gray-500" },
};

const SIZE_STATUS: Record<string, { label: string; className: string }> = {
  acceptable: { label: "Within range", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  acceptable_with_warning: { label: "Closest match · check notes", className: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  not_recommended: { label: "Outside a key fit range", className: "bg-red-500/15 text-red-600 dark:text-red-300" },
  not_assessable: { label: "Could not assess", className: "bg-[var(--inset-bg)] text-gray-600 dark:text-gray-300" },
};

/** Shown instead of "Could not assess" when every required measurement exists but no calibrated fit limits have been set yet. */
const COMPARISON_ONLY_SIZE: { label: string; className: string } = {
  label: "Comparison only",
  className: "bg-[var(--inset-bg)] text-gray-600 dark:text-gray-300",
};

const FIT_LABELS: Record<string, string> = {
  fitted: "Fitted",
  slim: "Fitted",
  regular: "Regular",
  relaxed: "Relaxed",
  oversized: "Oversized",
};

const CONFIDENCE_STYLE: Record<string, string> = {
  none: "bg-[var(--inset-bg)] text-gray-600 dark:text-gray-300",
  low: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  moderate: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  high: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};

/** Fit check and measurement prompts are limited to women's and men's clothing. */
const FIT_ELIGIBLE_CATEGORIES = new Set(["women", "men"]);

const fmt = (n: number) => String(Math.round(n * 10) / 10);
const pointLabel = (point: string) => BODY_POINTS[point as BodyPointId]?.label || GARMENT_POINTS[point as GarmentPointId]?.label || point;
const inputClass = "ui-field !rounded-xl h-12 !py-0";

/** Non-blocking check for likely swapped or unit-mixed saved measurements. Never changes or blocks the assessment. */
function profileMeasurementWarnings(assessment: FitAssessment): string[] {
  const body: Partial<Record<BodyPointId, number>> = {};
  for (const size of assessment.sizes) {
    for (const area of size.areas) {
      if (area.bodyPoint && area.bodyCm !== null) body[area.bodyPoint] = area.bodyCm;
    }
  }
  const warnings: string[] = [];
  if (body.waist !== undefined && body.hip !== undefined && body.waist > body.hip) {
    warnings.push(
      `Your saved waist (${fmt(body.waist)} cm) is larger than your saved hip (${fmt(body.hip)} cm). If that does not match your body, check that the values were not swapped or entered in the wrong unit.`,
    );
  }
  return warnings;
}

function sizeBadge(size: FitSizeResult, noCalibratedRules: boolean): { label: string; className: string } {
  if (size.status === "not_assessable") {
    const hasAllRequired = size.missingBodyPoints.length === 0 && size.missingGarmentPoints.length === 0;
    if (hasAllRequired && size.uncalibratedPoints.length > 0 && noCalibratedRules) return COMPARISON_ONLY_SIZE;
  }
  return SIZE_STATUS[size.status] || SIZE_STATUS.not_assessable;
}

export default function ProductFitCheck({ product, me }: { product: any; me: any }) {
  const explicitFit = !!product && isFitCategory(product.fit_category);
  const fitCategory: FitCategory | null = product
    ? explicitFit
      ? product.fit_category
      : inferFitCategory(String(product.title || ""))
    : null;
  const eligible = !!fitCategory && FIT_ELIGIBLE_CATEGORIES.has(String(product?.category));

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
  const [sex, setSex] = useState<BodySex | "">("");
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
      setSex(isBodySex(next.sex) ? next.sex : "");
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
          // Only sent so the profile can label Bust/Chest and show the right body types; omitted height/weight stay untouched.
          bodyInfo: { sex: sex || "" },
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

            {!loading && !unauthorized && !error && data && data.status === "needs_measurements" && missingBody.length > 0 && (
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

                {!data.sex && (
                  <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
                    <p className="text-[12.5px] font-bold">Are these measurements for a female or male body?</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-gray-500">This only changes how Parrel labels your chest measurement (Bust or Chest) and shows matching body types later. Sellers never see it.</p>
                    <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label="Female or male">
                      {BODY_SEXES.map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSex(sex === id ? "" : id)}
                          aria-pressed={sex === id}
                          className={`min-h-11 rounded-xl border px-2 text-xs font-bold press ${sex === id ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--card-edge)] text-[var(--app-text)]"}`}
                        >
                          {BODY_SEX_LABELS[id]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {missingBody.map((point) => {
                    const def = BODY_POINTS[point];
                    const label = bodyPointLabel(point, sex || null);
                    const raw = values[point] || "";
                    const liveIssue = pointIssues[point];
                    const emptyIssue = submitAttempted && !raw.trim() ? `Enter your ${label.toLowerCase()}.` : "";
                    const message = (submitAttempted || touched[point]) ? (liveIssue || emptyIssue) : "";
                    return (
                      <div key={point} className={`rounded-2xl border p-3 ${message ? "border-red-400" : "border-[var(--card-edge)]"}`}>
                        <div className="mb-1.5 flex items-baseline justify-between gap-2">
                          <label htmlFor={`fit-check-${point}`} className="block text-[13px] font-bold">{label}</label>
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
  const preference = data.preference || (data.fitPreference === "slim" ? "fitted" : data.fitPreference);
  const confidence = assessment.confidence;
  const showConfidence = !!assessment.recommendedSize && confidence.level !== "none";
  const noCalibratedRules = !assessment.rulesVersion;
  const profileWarnings = profileMeasurementWarnings(assessment);
  const recommended = assessment.recommendedSize ? assessment.sizes.find((size) => size.sizeId === assessment.recommendedSize?.id) : null;
  const overallFitLabel = noCalibratedRules ? "Size comparison only" : assessment.status === "recommended" && recommended?.status === "acceptable" ? "Likely to fit comfortably" : assessment.status === "recommended" ? "Likely to fit, with a few trade-offs" : assessment.status === "no_acceptable_size" ? "No suitable size found" : "Fit cannot be assessed yet";

  return (
    <>
      <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500">Your overall fit</p>
        <p className="mt-1 text-xl font-black leading-tight">{overallFitLabel}</p>
        {recommended && <p className="mt-1 text-[12px] text-gray-600 dark:text-gray-300">Suggested size: <strong>{recommended.sizeLabel}</strong></p>}
        {recommended && recommended.areas.filter((area) => area.status !== "within_range").map((area) => (
          <div key={area.point} className="mt-2 flex items-center justify-between gap-3 text-[12px]">
            <span className="font-semibold">{pointLabel(area.point)}</span>
            <span className={"font-bold " + (AREA_STATUS[area.status]?.className || "text-gray-500")}>{AREA_STATUS[area.status]?.label || "Review"}</span>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-[var(--card-edge)] p-3">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500">Fit check · {GARMENT_NOUN[data.fitCategory]}</p>
        {assessment.recommendedSize ? (
          <p className="mt-1 text-2xl font-black leading-tight">Suggested size: {assessment.recommendedSize.label}</p>
        ) : assessment.status === "needs_calibration" ? (
          <p className="mt-1 text-[15px] font-extrabold leading-snug">Measurements are available, but fit ranges have not been validated yet.</p>
        ) : (
          <p className="mt-1 text-[15px] font-extrabold leading-snug">No size recommendation yet</p>
        )}
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-gray-600 dark:text-gray-300">{noCalibratedRules ? "We found garment measurements for this item and compared them with your profile. Parrel’s fit ranges are not validated yet, so we can show measurements but cannot reliably label a size as snug, comfortable or loose." : assessment.explanation}</p>
        {assessment.recommendedSize && assessment.recommendedSize.warnings.length > 0 && (
          <ul className="mt-2 space-y-1 rounded-xl bg-amber-500/10 p-2.5 text-[12px] font-semibold leading-relaxed text-amber-800 dark:text-amber-300">
            {assessment.recommendedSize.warnings.map((warning, index) => (
              <li key={`${warning}-${index}`}>· {warning}</li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] leading-relaxed text-gray-500">
          Designed to fit: {FIT_LABELS[assessment.intendedFit] || assessment.intendedFit}. Your preference: {FIT_LABELS[preference] || preference}. Measurements are compared in centimetres.
        </p>

      </div>

      {profileWarnings.length > 0 && (
        <div className="rounded-2xl bg-amber-500/10 p-3">
          <p className="text-[12.5px] font-extrabold text-amber-800 dark:text-amber-300">Check your saved measurements</p>
          {profileWarnings.map((warning, index) => (
            <p key={index} className="mt-1 text-[12px] leading-relaxed text-amber-800 dark:text-amber-300">{warning}</p>
          ))}
          <Link
            href="/profile/measurements"
            onClick={onEditProfile}
            className="mt-2 inline-flex min-h-11 items-center rounded-full bg-[var(--app-bg)] px-3.5 text-[12px] font-extrabold text-[var(--app-text)] press"
          >
            Review measurements
          </Link>
        </div>
      )}

      {showConfidence && (
        <div className="rounded-2xl border border-[var(--card-edge)] p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12.5px] font-extrabold">Confidence in this result</p>
            <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${CONFIDENCE_STYLE[confidence.level] || CONFIDENCE_STYLE.none}`}>
              {confidence.level === "none" ? "None" : confidence.level[0].toUpperCase() + confidence.level.slice(1)}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-gray-500">Confidence describes how well-evidenced this result is, not a guarantee that the garment will fit.</p>
          {confidence.reasons.length > 0 && (
            <details className="mt-1.5">
              <summary className="min-h-11 cursor-pointer py-2 text-[11.5px] font-semibold text-[var(--accent)]">Why this level?</summary>
              <ul className="space-y-1 text-[11.5px] leading-relaxed text-gray-600 dark:text-gray-300">
                {confidence.reasons.map((reason, index) => <li key={index}>· {reason}</li>)}
              </ul>
            </details>
          )}
        </div>
      )}

      {assessment.alternatives.length > 0 && (
        <div className="rounded-2xl border border-[var(--card-edge)] p-3">
          <p className="text-[12.5px] font-extrabold">Other sizes to consider</p>
          <ul className="mt-1.5 space-y-1.5">
            {assessment.alternatives.map((alternative) => (
              <li key={alternative.id} className="text-[12px] leading-relaxed">
                <span className="font-bold">{alternative.label}</span>{" "}
                <span className="text-gray-600 dark:text-gray-300">{alternative.tradeOff}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.garment.missing.length > 0 && (
        <p className="rounded-xl bg-amber-500/10 p-3 text-[12px] font-semibold text-amber-800 dark:text-amber-300">
          Seller measurements missing for: {data.garment.missing.map(pointLabel).join(", ")}. Sizes that lack them are not assessed.
        </p>
      )}

      {assessment.sizes.length === 0 && (
        <p className="text-[13px] text-gray-600 dark:text-gray-300">This product has no size options with measurements to compare.</p>
      )}

      {noCalibratedRules && assessment.sizes.length > 0 && (
        <p className="rounded-xl bg-[var(--inset-bg)] p-3 text-[11.5px] leading-relaxed text-gray-500">
          Fit details for each size will appear here once this garment has enough verified fit information. You can still check the seller’s size guide or contact the store before ordering.
        </p>
      )}

      {assessment.sizes.map((size) => {
        const badge = sizeBadge(size, noCalibratedRules);
        return (
          <section key={size.sizeId} className="rounded-2xl border border-[var(--card-edge)] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold">{size.sizeLabel}</p>
              <span className={`rounded-full px-2.5 py-1 text-right text-[10.5px] font-extrabold ${badge.className}`}>{badge.label}</span>
            </div>
            {size.areas.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {size.areas.map((area) => {
                  const areaStatus = AREA_STATUS[area.status] || AREA_STATUS.not_calibrated;
                  const diff = area.differenceCm;
                  return (
                    <li key={area.point} className="flex items-start justify-between gap-3 text-[12px]">
                      <div className="min-w-0">
                        <p className="font-bold">
                          {pointLabel(area.point)}
                          {area.critical && (
                            <span className="ml-1.5 rounded-full bg-[var(--accent)]/10 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-[var(--accent)]">Key</span>
                          )}
                        </p>
                        <p className="text-gray-500">
                          {area.mode === "absolute"
                            ? (area.garmentCm !== null ? `Garment ${fmt(area.garmentCm)} cm` : "Garment measurement unavailable")
                            : `${area.bodyCm !== null ? `You ${fmt(area.bodyCm)} cm · ` : ""}${area.garmentCm !== null ? `Garment ${fmt(area.garmentCm)} cm` : "Garment measurement unavailable"}`}
                          {!noCalibratedRules && diff !== null ? ` · ${diff >= 0 ? "+" : "−"}${fmt(Math.abs(diff))} cm${area.mode === "absolute" ? " from target" : ""}` : ""}
                        </p>
                      </div>
                      {!(noCalibratedRules && area.status === "not_calibrated") && (
                        <span className={`shrink-0 text-[11px] font-bold ${areaStatus.className}`}>{areaStatus.label}</span>
                      )}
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
        {assessment.disclaimer} Using your private profile for {productTitle ? `"${productTitle}"` : "this item"}. Update your measurements in your profile any time.{" "}
        <button type="button" onClick={onEditProfile} className="font-bold underline">Close</button>
      </p>
    </>
  );
}
