"use client";

import { useEffect, useMemo, useState } from "react";
import { MeasurementProfileSkeleton } from "@/components/ui/PageSkeletons";
import {
  BODY_POINTS,
  BODY_POINT_IDS,
  fromCm,
  parseMeasurement,
  toCm,
  type BodyPointId,
  type Unit,
} from "@/lib/fit/measurement";

type StoredPoint = { cm: number; enteredValue: number; enteredUnit: Unit; source?: string; measuredAt?: string };
type ProfileResponse = {
  measurements: Partial<Record<BodyPointId, StoredPoint>>;
  fitPreference: "slim" | "regular" | "relaxed";
  unitPreference: Unit;
  consentAt: string | null;
  version: number;
};

const LABELS: Record<BodyPointId, string> = {
  bust: "Bust / chest",
  waist: "Natural waist",
  hip: "Full hip",
  shoulder_width: "Shoulder width",
  upper_arm: "Upper arm",
  arm_length: "Arm length",
  thigh: "Thigh",
  inseam: "Inseam",
  neck: "Neck",
};

const round = (n: number) => Math.round(n * 10) / 10;
const inputClass = "ui-field !rounded-xl h-12 !py-0";

export default function StructuredMeasurementProfile() {
  const [values, setValues] = useState<Partial<Record<BodyPointId, string>>>({});
  const [unit, setUnit] = useState<Unit>("cm");
  const [fitPreference, setFitPreference] = useState<"slim" | "regular" | "relaxed">("regular");
  const [consent, setConsent] = useState(false);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const filled = useMemo(() => BODY_POINT_IDS.filter((point) => !!values[point]?.trim()).length, [values]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    setError("");
    fetch("/api/v1/fit/body-profile", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not load your measurements.");
        return data.profile as ProfileResponse | null;
      })
      .then((profile) => {
        if (!active || !profile) return;
        const preferredUnit = profile.unitPreference === "in" ? "in" : "cm";
        const next: Partial<Record<BodyPointId, string>> = {};
        for (const point of BODY_POINT_IDS) {
          const saved = profile.measurements?.[point];
          if (saved && Number.isFinite(saved.cm)) next[point] = String(round(fromCm(saved.cm, preferredUnit)));
        }
        setValues(next);
        setUnit(preferredUnit);
        setFitPreference(profile.fitPreference || "regular");
        setConsent(!!profile.consentAt);
        setVersion(profile.version || 0);
      })
      .catch((err) => {
        if (!active) return;
        setLoadFailed(true);
        setError(err.message || "Could not load your measurements.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadKey]);

  const changeUnit = (nextUnit: Unit) => {
    if (nextUnit === unit) return;
    const next: Partial<Record<BodyPointId, string>> = {};
    for (const point of BODY_POINT_IDS) {
      const raw = values[point];
      if (!raw?.trim()) continue;
      const parsed = parseMeasurement(raw);
      if (!parsed) { next[point] = raw; continue; }
      const currentUnit = parsed.unit || unit;
      next[point] = String(round(fromCm(toCm(parsed.value, currentUnit), nextUnit)));
    }
    setValues(next);
    setUnit(nextUnit);
  };

  const save = async () => {
    setError(""); setNotice("");
    if (!filled) { setError("Add at least one measurement. You can complete the rest later."); return; }
    if (!consent) { setError("Please agree to the storage of your body measurements before saving."); return; }
    setSaving(true);
    try {
      const measurements: Record<string, { value: string; unit: Unit }> = {};
      for (const point of BODY_POINT_IDS) {
        const value = values[point]?.trim();
        if (value) measurements[point] = { value, unit };
      }
      const res = await fetch("/api/v1/fit/body-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ measurements, removeMeasurements: BODY_POINT_IDS.filter((point) => !values[point]?.trim()), fitPreference, unitPreference: unit, consent: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const issueText = Array.isArray(data.issues) ? data.issues.map((x: any) => x.message).join(" ") : "";
        throw new Error(issueText || data.error || "Could not save your measurements.");
      }
      setVersion(data.profile?.version || version + 1);
      setNotice("Your measurements have been saved.");
    } catch (err: any) {
      setError(err.message || "Could not save your measurements.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <MeasurementProfileSkeleton />;

  return (
    <div className="space-y-4">
      <section className="ui-card p-4 md:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--accent)]/10 text-[var(--accent)] text-lg">⌁</div>
          <div className="min-w-0">
            <h2 className="text-[17px] font-extrabold">Your measurements, your fit</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-gray-500">Add the measurements you know. You don&apos;t need to complete everything now — Parrel can ask for the specific details needed when you check a garment.</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-xs font-bold"><span>Profile progress</span><span>{filled}/{BODY_POINT_IDS.length}</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--inset-bg)]"><div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${(filled / BODY_POINT_IDS.length) * 100}%` }} /></div>
          </div>
          <select aria-label="Measurement unit" className="ui-field !w-[142px] !rounded-full !h-10 !py-0 text-xs" value={unit} onChange={(e) => changeUnit(e.target.value as Unit)}>
            <option value="cm">Centimetres</option><option value="in">Inches</option>
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {BODY_POINT_IDS.map((point) => {
            const def = BODY_POINTS[point];
            return (
              <div key={point} className="rounded-2xl border border-[var(--card-edge)] p-3">
                <label className="mb-1.5 block text-[13px] font-bold">{LABELS[point]} <span className="text-[10px] font-medium text-gray-400">({unit})</span></label>
                <input
                  className={inputClass}
                  inputMode="decimal"
                  value={values[point] || ""}
                  onChange={(e) => setValues((prev) => ({ ...prev, [point]: e.target.value }))}
                  placeholder={unit === "cm" ? "Enter measurement" : "e.g. 32 1/2"}
                  aria-describedby={`${point}-help`}
                />
                <p id={`${point}-help`} className="mt-1.5 text-[11px] leading-relaxed text-gray-500">{def.protocol}</p>
              </div>
            );
          })}
        </div>
        <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
          <h3 className="text-[13px] font-bold">How do you prefer your clothes to fit?</h3>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(["slim", "regular", "relaxed"] as const).map((value) => (
              <button key={value} type="button" onClick={() => setFitPreference(value)} aria-pressed={fitPreference === value} className={`min-h-11 rounded-xl border px-2 text-xs font-bold capitalize press ${fitPreference === value ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--card-edge)] text-[var(--app-text)]"}`}>{value === "slim" ? "Fitted" : value === "regular" ? "Regular" : "Relaxed"}</button>
            ))}
          </div>
        </div>
        <label className="flex items-start gap-3 text-xs leading-relaxed text-gray-500">
          <input type="checkbox" className="mt-0.5 accent-[var(--accent)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>I agree to Parrel securely storing my body measurements to provide personalized clothing-fit recommendations. These measurements are private to my account and are not shown to sellers.</span>
        </label>
        {error && <div role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300"><p>{error}</p>{loadFailed && <button type="button" onClick={() => setReloadKey((v) => v + 1)} className="mt-2 min-h-11 font-bold underline">Try again</button>}</div>}
        {notice && <p role="status" className="rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">{notice} <span className="text-gray-500">Profile version {version}.</span></p>}
        <button type="button" onClick={save} disabled={saving || loadFailed} className="ui-btn w-full h-12 rounded-full font-bold disabled:opacity-50">{saving ? "Saving measurements…" : "Save measurements"}</button>
        <p className="text-[10px] leading-relaxed text-gray-500">Measurements are stored in centimetres internally. Please use a flexible tape and avoid pulling it tight. The measurement instructions are drafts pending review by a tailor.</p>
      </section>
    </div>
  );
}
