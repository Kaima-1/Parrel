"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MeasurementProfileSkeleton } from "@/components/ui/PageSkeletons";
import {
  BODY_POINTS,
  BODY_POINT_IDS,
  BODY_SEXES,
  BODY_SEX_LABELS,
  bodyPointLabel,
  bodyTypesForSex,
  fromCm,
  heightRangeText,
  isBodySex,
  isBodyTypeForSex,
  normalizeBodyInfo,
  normalizeBodyMeasurement,
  parseMeasurement,
  rangeHint,
  toCm,
  weightRangeText,
  type BodyPointId,
  type BodySex,
  type BodyType,
  type Unit,
} from "@/lib/fit/measurement";

type StoredPoint = { cm: number; enteredValue: number; enteredUnit: Unit; source?: string; measuredAt?: string };
type StoredBodyInfo = { heightCm: number | null; weightKg: number | null; sex: string | null; bodyType: string | null };
type ProfilePreference = "slim" | "regular" | "relaxed" | "oversized";
type ProfileResponse = {
  measurements: Partial<Record<BodyPointId, StoredPoint>>;
  fitPreference: ProfilePreference;
  unitPreference: Unit;
  consentAt: string | null;
  version: number;
  bodyInfo?: StoredBodyInfo;
};

const FIT_OPTIONS: { value: ProfilePreference; label: string; hint: string }[] = [
  { value: "slim", label: "Fitted", hint: "Close to the body" },
  { value: "regular", label: "Regular", hint: "Room to move" },
  { value: "relaxed", label: "Relaxed", hint: "Loose and easy" },
  { value: "oversized", label: "Oversized", hint: "Deliberately roomy" },
];

const round = (n: number) => Math.round(n * 10) / 10;
const inputClass = "ui-field !rounded-xl h-12 !py-0";

export default function StructuredMeasurementProfile() {
  const [values, setValues] = useState<Partial<Record<BodyPointId, string>>>({});
  const [unit, setUnit] = useState<Unit>("cm");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [sex, setSex] = useState<BodySex | "">("");
  const [bodyType, setBodyType] = useState<BodyType | "">("");
  const [fitPreference, setFitPreference] = useState<ProfilePreference>("regular");
  const [consent, setConsent] = useState(false);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [touched, setTouched] = useState<Partial<Record<BodyPointId, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverIssues, setServerIssues] = useState<Partial<Record<string, string>>>({});
  const [serverInfoIssues, setServerInfoIssues] = useState<Partial<Record<string, string>>>({});
  const fieldRefs = useRef<Partial<Record<BodyPointId, HTMLInputElement | null>>>({});
  const heightRef = useRef<HTMLInputElement | null>(null);
  const weightRef = useRef<HTMLInputElement | null>(null);

  const filled = useMemo(
    () => BODY_POINT_IDS.filter((point) => !!values[point]?.trim()).length,
    [values],
  );

  // Live check for each body measurement as the text changes. Typed units (e.g. "36 in") win over the selector.
  const pointIssues = useMemo(() => {
    const out: Partial<Record<BodyPointId, string>> = {};
    for (const point of BODY_POINT_IDS) {
      const raw = values[point]?.trim();
      if (!raw) continue;
      const res = normalizeBodyMeasurement(point, { value: raw, unit }, { defaultUnit: unit });
      if (!res.ok && res.issues[0]) out[point] = res.issues[0].message;
      const fromServer = serverIssues[point];
      if (fromServer && !out[point]) out[point] = fromServer;
    }
    return out;
  }, [values, unit, serverIssues]);

  const visiblePointIssues = useMemo(() => {
    const out: Partial<Record<BodyPointId, string>> = {};
    for (const point of BODY_POINT_IDS) {
      const message = pointIssues[point];
      if (!message) continue;
      if (submitAttempted || touched[point]) out[point] = message;
    }
    return out;
  }, [pointIssues, submitAttempted, touched]);

  const bodyInfoCheck = useMemo(
    () => normalizeBodyInfo({ height, heightUnit: unit, weightKg: weight, sex, bodyType }, { defaultHeightUnit: unit }),
    [height, weight, sex, bodyType, unit],
  );
  const infoIssues: Partial<Record<"height" | "weight" | "sex" | "bodyType", string>> = {};
  for (const issue of bodyInfoCheck.issues) infoIssues[issue.point] = issue.message;
  const heightError = infoIssues.height || (submitAttempted ? serverInfoIssues.height : undefined);
  const weightError = infoIssues.weight || (submitAttempted ? serverInfoIssues.weight : undefined);
  const sexError = infoIssues.sex || (submitAttempted ? serverInfoIssues.sex : undefined);
  const bodyTypeError = infoIssues.bodyType || (submitAttempted ? serverInfoIssues.bodyType : undefined);
  const bodyTypeOptions = bodyTypesForSex(sex);

  const invalidPoints = BODY_POINT_IDS.filter((point) => !!pointIssues[point]);
  const hasAnyIssue = invalidPoints.length > 0 || bodyInfoCheck.issues.length > 0;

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
        setFitPreference(
          profile.fitPreference === "slim" || profile.fitPreference === "relaxed" || profile.fitPreference === "oversized"
            ? profile.fitPreference
            : "regular",
        );
        setConsent(!!profile.consentAt);
        setVersion(profile.version || 0);
        const info = profile.bodyInfo;
        if (info) {
          if (typeof info.heightCm === "number") setHeight(String(round(fromCm(info.heightCm, preferredUnit))));
          if (typeof info.weightKg === "number") setWeight(String(info.weightKg));
          const savedSex = isBodySex(info.sex) ? info.sex : "";
          setSex(savedSex);
          if (isBodyTypeForSex(savedSex, info.bodyType)) setBodyType(info.bodyType as BodyType);
        }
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
    const parsedHeight = parseMeasurement(height);
    if (parsedHeight) {
      const currentUnit = parsedHeight.unit || unit;
      setHeight(String(round(fromCm(toCm(parsedHeight.value, currentUnit), nextUnit))));
    }
    setUnit(nextUnit);
  };

  const setPoint = (point: BodyPointId, raw: string) => {
    setValues((prev) => ({ ...prev, [point]: raw }));
    if (serverIssues[point]) setServerIssues((prev) => ({ ...prev, [point]: undefined }));
    setNotice("");
  };

  const focusFirstInvalid = () => {
    if (heightError) { heightRef.current?.focus(); heightRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    if (weightError) { weightRef.current?.focus(); weightRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    if (bodyTypeError) return;
    const first = invalidPoints[0];
    if (first) {
      const el = fieldRefs.current[first];
      el?.focus();
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  };

  const save = async () => {
    setError(""); setNotice("");
    setSubmitAttempted(true);
    const filledNow = BODY_POINT_IDS.filter((point) => !!values[point]?.trim()).length;
    if (!filledNow && !height.trim() && !weight.trim() && !sex && !bodyType) {
      setError("Add at least one measurement or body detail. You can complete the rest later.");
      return;
    }
    if (hasAnyIssue || serverInfoIssues.height || serverInfoIssues.weight || serverInfoIssues.sex || serverInfoIssues.bodyType) {
      setError("Some values need a check. See the highlighted fields below.");
      focusFirstInvalid();
      return;
    }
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
        body: JSON.stringify({
          measurements,
          removeMeasurements: BODY_POINT_IDS.filter((point) => !values[point]?.trim()),
          fitPreference,
          unitPreference: unit,
          consent: true,
          bodyInfo: {
            height: height.trim() || "",
            heightUnit: unit,
            weightKg: weight.trim(),
            sex: sex || "",
            bodyType: bodyType || "",
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const nextPointIssues: Partial<Record<string, string>> = {};
        const nextInfoIssues: Partial<Record<string, string>> = {};
        if (Array.isArray(data.issues)) {
          for (const item of data.issues) {
            if (item.point === "height" || item.point === "weight" || item.point === "sex" || item.point === "bodyType") {
              nextInfoIssues[item.point] = item.message;
            } else if (typeof item.point === "string") {
              nextPointIssues[item.point] = item.message;
            }
          }
        }
        setServerIssues(nextPointIssues);
        setServerInfoIssues(nextInfoIssues);
        const hasFieldIssues = Object.keys(nextPointIssues).length + Object.keys(nextInfoIssues).length > 0;
        throw new Error(hasFieldIssues ? "Some values need a check. See the highlighted fields below." : (data.error || "Could not save your measurements."));
      }
      setServerIssues({});
      setServerInfoIssues({});
      setTouched({});
      setSubmitAttempted(false);
      setVersion(data.profile?.version || version + 1);
      setNotice("Your measurements have been saved.");
    } catch (err: any) {
      setError(err?.message || "Could not save your measurements.");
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
            <p className="mt-1 text-[13px] leading-relaxed text-gray-500">Add the measurements you know. You don&apos;t need to complete everything now — Parrel asks only for the details a garment needs when you tap Check fit.</p>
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
        <p className="text-[11px] leading-relaxed text-gray-500">Type a number like 92, or add your own unit like 36 in. Each box shows the expected range while you type.</p>
      </section>

      <section className="ui-card p-4 md:p-6 space-y-4">
        <div>
          <h2 className="text-[15px] font-extrabold">Quick body info <span className="text-[11px] font-semibold text-gray-400">(optional)</span></h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-gray-500">Sex, height, weight and body type give Parrel extra context. They do not replace your measurements or change fit thresholds: Parrel matches sizes from real body measurements and the seller&apos;s garment measurements.</p>
        </div>
        <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
          <h3 className="text-[13px] font-bold">These measurements are for a <span className="text-gray-500 font-semibold">(optional)</span></h3>
          <p className="mt-1 text-[11px] leading-relaxed text-gray-500">Used only to label your chest measurement (Bust or Chest) and show the matching body types. You can change it any time; sellers never see it.</p>
          <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label="Female or male">
            {BODY_SEXES.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  const next = sex === id ? "" : id;
                  setSex(next);
                  if (bodyType && !isBodyTypeForSex(next, bodyType)) setBodyType("");
                  if (serverInfoIssues.sex) setServerInfoIssues((prev) => ({ ...prev, sex: undefined }));
                  if (serverInfoIssues.bodyType) setServerInfoIssues((prev) => ({ ...prev, bodyType: undefined }));
                }}
                aria-pressed={sex === id}
                className={`min-h-11 rounded-xl border px-2 text-xs font-bold press ${sex === id ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--card-edge)] text-[var(--app-text)]"}`}
              >
                {BODY_SEX_LABELS[id]}
              </button>
            ))}
          </div>
          {sexError && <p role="alert" className="mt-2 text-[11px] font-semibold text-red-600 dark:text-red-300">{sexError}</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[var(--card-edge)] p-3">
            <label htmlFor="fit-height" className="mb-1.5 block text-[13px] font-bold">Height <span className="text-[10px] font-medium text-gray-400">({unit})</span></label>
            <input
              id="fit-height"
              ref={heightRef}
              className={`${inputClass} ${heightError ? "!border-red-500" : ""}`}
              inputMode="decimal"
              autoComplete="off"
              maxLength={12}
              value={height}
              onChange={(e) => { setHeight(e.target.value); if (serverInfoIssues.height) setServerInfoIssues((prev) => ({ ...prev, height: undefined })); }}
              placeholder={unit === "cm" ? "e.g. 170" : "e.g. 67"}
              aria-invalid={!!heightError}
              aria-describedby="fit-height-help"
            />
            <p id="fit-height-help" className="mt-1.5 text-[11px] text-gray-500">
              {heightError ? <span className="font-semibold text-red-600 dark:text-red-300">{heightError}</span> : `Expected ${heightRangeText(unit)}.`}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--card-edge)] p-3">
            <label htmlFor="fit-weight" className="mb-1.5 block text-[13px] font-bold">Weight <span className="text-[10px] font-medium text-gray-400">(kg)</span></label>
            <input
              id="fit-weight"
              ref={weightRef}
              className={`${inputClass} ${weightError ? "!border-red-500" : ""}`}
              inputMode="decimal"
              autoComplete="off"
              maxLength={8}
              value={weight}
              onChange={(e) => { setWeight(e.target.value); if (serverInfoIssues.weight) setServerInfoIssues((prev) => ({ ...prev, weight: undefined })); }}
              placeholder="e.g. 68"
              aria-invalid={!!weightError}
              aria-describedby="fit-weight-help"
            />
            <p id="fit-weight-help" className="mt-1.5 text-[11px] text-gray-500">
              {weightError ? <span className="font-semibold text-red-600 dark:text-red-300">{weightError}</span> : `Expected ${weightRangeText()}.`}
            </p>
          </div>
        </div>
        <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
          <h3 className="text-[13px] font-bold">Body type <span className="text-[11px] font-semibold text-gray-400">(optional)</span></h3>
          {sex ? (
            <>
              <p className="mt-1 text-[11px] leading-relaxed text-gray-500">Choose the option that best describes your build. This is self-described context only and is not used to pick a size.</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3" role="group" aria-label="Body type">
                {bodyTypeOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => { setBodyType(bodyType === option.id ? "" : option.id); if (serverInfoIssues.bodyType) setServerInfoIssues((prev) => ({ ...prev, bodyType: undefined })); }}
                    aria-pressed={bodyType === option.id}
                    className={`min-h-11 rounded-xl border px-3 py-2 text-left press ${bodyType === option.id ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--card-edge)] text-[var(--app-text)]"}`}
                  >
                    <span className="block text-xs font-bold">{option.label}</span>
                    <span className={`mt-0.5 block text-[10.5px] leading-snug ${bodyType === option.id ? "text-white/80" : "text-gray-500"}`}>{option.hint}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-1 text-[11.5px] leading-relaxed text-gray-500">Choose Female or Male above to see the three body-type options for that group.</p>
          )}
          {bodyTypeError && <p role="alert" className="mt-2 text-[11px] font-semibold text-red-600 dark:text-red-300">{bodyTypeError}</p>}
        </div>
      </section>

      <section className="ui-card p-4 md:p-6 space-y-3">
        <div>
          <h2 className="text-[15px] font-extrabold">Body measurements</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-gray-500">
            {sex === "male"
              ? "Use a soft tape. Chest, waist and hip are the ones most men's garments ask for. Keep the tape level and do not pull it tight; values are stored in centimetres."
              : sex === "female"
                ? "Use a soft tape. Bust, waist and hip are the ones most women's garments ask for. Keep the tape level and do not pull it tight; values are stored in centimetres."
                : "Use a soft tape. Keep it level and do not pull it tight. All values are stored in centimetres. You can leave any field blank: when you use Check fit, Parrel asks only for the measurements that garment needs."}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {BODY_POINT_IDS.map((point) => {
            const def = BODY_POINTS[point];
            const raw = values[point] || "";
            const message = visiblePointIssues[point];
            const liveOk = !!raw.trim() && !pointIssues[point];
            const hintId = `${point}-help`;
            const errorId = `${point}-error`;
            return (
              <div key={point} className={`rounded-2xl border p-3 ${message ? "border-red-400" : "border-[var(--card-edge)]"}`}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <label htmlFor={`fit-${point}`} className="block text-[13px] font-bold">{bodyPointLabel(point, sex || null)}</label>
                  <span className="text-[10px] font-semibold text-gray-400">Expected {rangeHint(def, unit)}</span>
                </div>
                <input
                  id={`fit-${point}`}
                  ref={(el) => { fieldRefs.current[point] = el; }}
                  className={`${inputClass} ${message ? "!border-red-500" : ""}`}
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={12}
                  value={raw}
                  onChange={(e) => setPoint(point, e.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, [point]: true }))}
                  placeholder={unit === "cm" ? "e.g. 92" : "e.g. 36 or 36 1/2"}
                  aria-invalid={!!message}
                  aria-describedby={message ? `${hintId} ${errorId}` : hintId}
                />
                <p id={hintId} className="mt-1.5 text-[11px] leading-relaxed text-gray-500">{def.protocol}</p>
                {message && (
                  <p id={errorId} className="mt-1 text-[11.5px] font-semibold leading-relaxed text-red-600 dark:text-red-300">{message}</p>
                )}
                {!message && liveOk && (
                  <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">✓ Looks good</p>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-[10px] leading-relaxed text-gray-500">Ranges catch typing mistakes and unit mix-ups. They are not fit thresholds. Measurement instructions are drafts pending review by a tailor.</p>
      </section>

      <section className="ui-card p-4 md:p-6 space-y-4">
        <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
          <h3 className="text-[13px] font-bold">How do you prefer your clothes to fit?</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-gray-500">This is compared with how each garment is designed to fit. Parrel keeps the two separate and asks for the missing body measurements a specific garment needs when you use Check fit.</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {FIT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFitPreference(option.value)}
                aria-pressed={fitPreference === option.value}
                className={`min-h-11 rounded-xl border px-2 py-1.5 text-xs font-bold press ${fitPreference === option.value ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--card-edge)] text-[var(--app-text)]"}`}
              >
                <span className="block">{option.label}</span>
                <span className={`block text-[10px] font-medium ${fitPreference === option.value ? "text-white/80" : "text-gray-500"}`}>{option.hint}</span>
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-start gap-3 text-xs leading-relaxed text-gray-500">
          <input type="checkbox" className="mt-0.5 accent-[var(--accent)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>I agree to Parrel securely storing my body measurements to provide personalized clothing-fit recommendations. These measurements are private to my account and are not shown to sellers.</span>
        </label>

        {(submitAttempted && (hasAnyIssue || serverInfoIssues.height || serverInfoIssues.weight || serverInfoIssues.sex || serverInfoIssues.bodyType)) && (
          <div role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
            <p className="font-bold">Fix these before saving:</p>
            <ul className="mt-1.5 space-y-1">
              {heightError && <li><button type="button" className="text-left underline" onClick={() => heightRef.current?.focus()}>Height</button></li>}
              {weightError && <li><button type="button" className="text-left underline" onClick={() => weightRef.current?.focus()}>Weight</button></li>}
              {sexError && <li>Sex</li>}
              {bodyTypeError && <li>Body type</li>}
              {invalidPoints.map((point) => (
                <li key={point}>
                  <button type="button" className="text-left underline" onClick={() => { fieldRefs.current[point]?.focus(); fieldRefs.current[point]?.scrollIntoView({ block: "center", behavior: "smooth" }); }}>
                    {bodyPointLabel(point, sex || null)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {error && <div role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300"><p>{error}</p>{loadFailed && <button type="button" onClick={() => setReloadKey((v) => v + 1)} className="mt-2 min-h-11 font-bold underline">Try again</button>}</div>}
        {notice && <p role="status" className="rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">{notice} <span className="text-gray-500">Profile version {version}.</span></p>}
        <button
          type="button"
          onClick={save}
          disabled={saving || loadFailed}
          aria-describedby={hasAnyIssue ? "fit-save-hint" : undefined}
          className="ui-btn w-full h-12 rounded-full font-bold disabled:opacity-50"
        >
          {saving ? "Saving measurements…" : "Save measurements"}
        </button>
        {hasAnyIssue && <p id="fit-save-hint" className="text-center text-[11px] text-gray-500">Some fields still need a check. You can save once they are fixed.</p>}
      </section>
    </div>
  );
}
