"use client";

import { useMemo, useState } from "react";
import {
  BODY_POINTS,
  BODY_SEXES,
  BODY_SEX_LABELS,
  bodyPointLabel,
  normalizeBodyMeasurement,
  rangeHint,
  type BodyPointId,
  type BodySex,
  type Unit,
} from "@/lib/fit/measurement";

type ProfilePreference = "slim" | "regular" | "relaxed" | "oversized";
const CORE_POINTS: BodyPointId[] = ["bust", "waist", "hip"];
const FIT_OPTIONS: { value: ProfilePreference; label: string }[] = [
  { value: "slim", label: "Fitted" },
  { value: "regular", label: "Regular" },
  { value: "relaxed", label: "Relaxed" },
  { value: "oversized", label: "Oversized" },
];

const inputClass = "ui-field !rounded-xl h-12 !py-0";

/** Optional second onboarding step: sex, fit preference and the three most-used measurements. */
export default function OnboardingFitProfile({ onDone, onSkip }: { onDone: () => void; onSkip: () => void }) {
  const [fitPreference, setFitPreference] = useState<ProfilePreference>("regular");
  const [sex, setSex] = useState<BodySex | "">("");
  const [unit, setUnit] = useState<Unit>("cm");
  const [values, setValues] = useState<Partial<Record<BodyPointId, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<BodyPointId, boolean>>>({});
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const pointIssues = useMemo(() => {
    const out: Partial<Record<BodyPointId, string>> = {};
    for (const point of CORE_POINTS) {
      const raw = values[point]?.trim();
      if (!raw) continue;
      const res = normalizeBodyMeasurement(point, { value: raw, unit }, { defaultUnit: unit });
      if (!res.ok && res.issues[0]) out[point] = res.issues[0].message;
    }
    return out;
  }, [values, unit]);

  const save = async () => {
    setError("");
    setSubmitAttempted(true);
    const firstInvalid = CORE_POINTS.find((point) => values[point]?.trim() && pointIssues[point]);
    if (firstInvalid) {
      setError("Check the highlighted measurement, then try again.");
      return;
    }
    if (!consent) {
      setError("Tick the consent box to save your fit profile, or choose Skip for now.");
      return;
    }
    setSaving(true);
    try {
      const measurements: Record<string, { value: string; unit: Unit }> = {};
      for (const point of CORE_POINTS) {
        const value = values[point]?.trim();
        if (value) measurements[point] = { value, unit };
      }
      const res = await fetch("/api/v1/fit/body-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          measurements,
          removeMeasurements: [],
          fitPreference,
          unitPreference: unit,
          consent: true,
          bodyInfo: { sex: sex || "" },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Could not save your fit profile. You can try again or skip for now.");
      }
      onDone();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Could not save your fit profile. You can try again or skip for now.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="text-center mb-8">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500">Step 2 of 2 · Optional</p>
        <h1 className="text-3xl font-black tracking-tighter mb-2 mt-1">Set up your fit profile</h1>
        <p className="text-gray-500 text-sm">Add only what you know now. Parrel asks for the rest later, only when a garment needs it.</p>
      </div>

      <div className="ui-card p-6 md:p-8 space-y-5">
        <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
          <h2 className="text-[13px] font-bold">How do you prefer your clothes to fit?</h2>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {FIT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFitPreference(option.value)}
                aria-pressed={fitPreference === option.value}
                className={`min-h-11 rounded-xl border px-2 text-xs font-bold press ${fitPreference === option.value ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--card-edge)] text-[var(--app-text)]"}`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
          <h2 className="text-[13px] font-bold">These measurements are for a <span className="text-[11px] font-semibold text-gray-400">(optional)</span></h2>
          <p className="mt-1 text-[11px] leading-relaxed text-gray-500">Used only to label your chest measurement (Bust or Chest) and show matching body types in your profile.</p>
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

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[13px] font-bold">The three most-used measurements</h2>
            <select
              aria-label="Measurement unit"
              className="ui-field !w-[132px] !rounded-full !h-10 !py-0 text-xs"
              value={unit}
              onChange={(e) => setUnit(e.target.value === "in" ? "in" : "cm")}
            >
              <option value="cm">Centimetres</option>
              <option value="in">Inches</option>
            </select>
          </div>
          {CORE_POINTS.map((point) => {
            const def = BODY_POINTS[point];
            const label = bodyPointLabel(point, sex || null);
            const raw = values[point] || "";
            const liveIssue = pointIssues[point];
            const message = (submitAttempted || touched[point]) && liveIssue ? liveIssue : "";
            return (
              <div key={point} className={`rounded-2xl border p-3 ${message ? "border-red-400" : "border-[var(--card-edge)]"}`}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <label htmlFor={`onboarding-${point}`} className="block text-[13px] font-bold">{label}</label>
                  <span className="text-[10px] font-semibold text-gray-400">Expected {rangeHint(def, unit)}</span>
                </div>
                <input
                  id={`onboarding-${point}`}
                  className={`${inputClass} ${message ? "!border-red-500" : ""}`}
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={12}
                  value={raw}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, [point]: e.target.value }));
                    setError("");
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, [point]: true }))}
                  placeholder={unit === "cm" ? "e.g. 92" : "e.g. 36 or 36 1/2"}
                  aria-invalid={!!message}
                  aria-describedby={`onboarding-${point}-help`}
                />
                <p id={`onboarding-${point}-help`} className="mt-1.5 text-[11px] leading-relaxed text-gray-500">
                  {message ? <span className="font-semibold text-red-600 dark:text-red-300">{message}</span> : def.protocol}
                </p>
              </div>
            );
          })}
          <p className="text-[11px] leading-relaxed text-gray-500">You can leave these blank. Leaving them empty does not stop you using Parrel.</p>
        </div>

        <label className="flex items-start gap-3 text-xs leading-relaxed text-gray-500">
          <input type="checkbox" className="mt-0.5 accent-[var(--accent)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>I agree to Parrel securely storing my body measurements to provide personalized clothing-fit recommendations. These measurements are private to my account and are not shown to sellers.</span>
        </label>

        {error && <div role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">{error}</div>}

        <div className="space-y-2">
          <button type="button" onClick={() => void save()} disabled={saving} className="ui-btn h-12 w-full rounded-full font-bold disabled:opacity-50">
            {saving ? "Saving…" : "Save & continue"}
          </button>
          <button type="button" onClick={onSkip} disabled={saving} className="ui-btn-ghost h-11 w-full rounded-full text-sm font-bold press disabled:opacity-50">
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
