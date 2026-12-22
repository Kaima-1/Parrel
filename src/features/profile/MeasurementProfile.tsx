"use client";

import { useEffect, useMemo, useState } from "react";
import FitMannequin from "@/features/shop/FitMannequin";
import { getAuthUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { confirmAsk } from "@/lib/confirm";
import { showToast } from "@/lib/toast";
import {
  AGE_OPTIONS,
  BODY_SHAPES,
  bodySummary,
  canonicalToDisplay,
  cleanDetails,
  cleanPreferences,
  DEFAULT_MANNEQUIN_TONE,
  deleteFitProfile,
  displayRange,
  displayToCanonical,
  FIT_PREFERENCES,
  GENDER_OPTIONS,
  loadFitProfile,
  MEASUREMENT_FIELDS,
  MOTHERHOOD_OPTIONS,
  PREFERENCE_BUY_FOR,
  PREFERENCE_CATEGORIES,
  PREFERENCE_STYLES,
  saveFitProfile,
  unitLabel,
  type FitDetails,
  type FitPreference,
  type FitProfile,
  type MeasurementKey,
  type MeasurementValues,
  type SavedPreferences,
  type UnitSystem,
} from "@/lib/fit";

const toggleValue = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

function Chip({
  active,
  children,
  onClick,
  ariaPressed,
}: {
  active?: boolean;
  children: React.ReactNode;
  onClick: () => void;
  ariaPressed?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={ariaPressed ?? active}
      onClick={onClick}
      className={`min-h-[44px] rounded-xl border px-3.5 text-[13px] font-semibold press ${
        active ? "border-[var(--app-text)] bg-[var(--app-text)] text-[var(--app-bg)]" : "border-black/15 text-[var(--app-text)] dark:border-white/20"
      }`}
    >
      {children}
    </button>
  );
}

export default function MeasurementProfile({ onSaved, onDeleted }: { onSaved?: () => void; onDeleted?: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [units, setUnits] = useState<UnitSystem>("metric");
  const [measurements, setMeasurements] = useState<MeasurementValues>({});
  const [fitPreference, setFitPreference] = useState<FitPreference>("regular");
  const [details, setDetails] = useState<FitDetails>({});
  const [preferences, setPreferences] = useState<SavedPreferences>({ categories: [], buyFor: [], styles: [] });
  const [consent, setConsent] = useState(false);
  const [consentAt, setConsentAt] = useState<string | null>(null);
  const [existing, setExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const applyProfile = (profile: FitProfile | null) => {
    setMeasurements(profile?.measurements ?? {});
    setFitPreference(profile?.fitPreference ?? "regular");
    setDetails(profile?.details ?? {});
    setPreferences(profile?.preferences ?? { categories: [], buyFor: [], styles: [] });
    setConsent(!!profile?.consentAt);
    setConsentAt(profile?.consentAt ?? null);
    setExisting(!!profile);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!active) return;
      if (!user) {
        setSignedOut(true);
        setLoading(false);
        return;
      }
      setUserId(user.id);
      const profile = await loadFitProfile(supabase, user.id);
      if (!active) return;
      applyProfile(profile);
      setLoading(false);
    })().catch(() => {
      if (!active) return;
      setError("Could not load your measurement profile. Please try again.");
      setLoading(false);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  const hasMeasurements = Object.keys(measurements).length > 0;
  const summaryProfile: FitProfile | null = hasMeasurements
    ? { measurements, fitPreference, details, preferences, consentAt }
    : null;

  const handleSave = async () => {
    if (!userId) return;
    setError("");
    if (!hasMeasurements) {
      setError("Add at least one measurement before saving.");
      return;
    }
    if (!consent) {
      setError("Tick the consent box to save your measurement profile.");
      return;
    }
    setBusy(true);
    try {
      const nextConsentAt = consentAt || new Date().toISOString();
      await saveFitProfile(supabase, userId, {
        measurements,
        fitPreference,
        details: cleanDetails(details),
        preferences: cleanPreferences(preferences),
        consentAt: nextConsentAt,
      });
      setConsentAt(nextConsentAt);
      setExisting(true);
      setConsent(true);
      showToast("Measurement profile saved");
      onSaved?.();
    } catch (e: any) {
      setError(e?.message || "Could not save your measurement profile. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!userId || !existing) return;
    const ok = await confirmAsk({
      title: "Delete measurement profile?",
      body: "Your body measurements and style preferences will be removed. The rest of your profile stays as it is.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    setError("");
    try {
      await deleteFitProfile(supabase, userId);
      applyProfile(null);
      showToast("Measurement profile deleted");
      onDeleted?.();
    } catch (e: any) {
      setError(e?.message || "Could not delete your measurement profile. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <section id="measurement-profile" className="ui-card scroll-mt-24 p-4 md:p-5" aria-label="Measurement profile">
        <div className="h-5 w-44 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
        <div className="mt-4 space-y-3">
          <div className="h-11 w-full animate-pulse rounded-xl bg-black/5 dark:bg-white/10" />
          <div className="h-11 w-full animate-pulse rounded-xl bg-black/5 dark:bg-white/10" />
          <div className="h-11 w-2/3 animate-pulse rounded-xl bg-black/5 dark:bg-white/10" />
        </div>
      </section>
    );
  }

  if (signedOut) {
    return (
      <section id="measurement-profile" className="ui-card scroll-mt-24 p-4 md:p-5" aria-label="Measurement profile">
        <h2 className="text-[16px] font-bold">Measurement profile</h2>
        <p className="mt-1 text-[13.5px] text-gray-500 dark:text-gray-400">Sign in to save your measurements and get size recommendations.</p>
      </section>
    );
  }

  return (
    <section id="measurement-profile" className="ui-card scroll-mt-24 overflow-hidden" aria-label="Measurement profile">
      <div className="flex items-center gap-4 bg-[#151518] p-4 text-white md:p-5">
        <div className="h-[112px] w-[78px] shrink-0 overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_40%,#35363c,#111113)]">
          <FitMannequin tone={DEFAULT_MANNEQUIN_TONE} compact className="h-full w-full" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-white/50">Parrel Fit</p>
          <h2 className="text-[18px] font-extrabold">Measurement profile</h2>
          <p className="mt-1 text-[13px] leading-snug text-white/65">Used for product size recommendations and your outfit mannequin.</p>
          {summaryProfile && bodySummary(summaryProfile) ? (
            <p className="mt-2 truncate text-xs font-bold text-white/90">{bodySummary(summaryProfile)}</p>
          ) : (
            <p className="mt-2 text-xs font-semibold text-white/55">No measurements saved yet.</p>
          )}
        </div>
      </div>

      <div className="space-y-5 p-4 md:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-bold">Body measurements</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">Slide to your closest numbers. Everything is optional until you save.</p>
          </div>
          <div className="inline-flex shrink-0 rounded-full border border-black/15 p-1 dark:border-white/20" role="group" aria-label="Measurement units">
            <button
              type="button"
              aria-pressed={units === "metric"}
              onClick={() => setUnits("metric")}
              className={`h-10 rounded-full px-3 text-xs font-extrabold press ${units === "metric" ? "bg-[var(--app-text)] text-[var(--app-bg)]" : "text-[var(--app-text)]"}`}
            >
              cm, kg
            </button>
            <button
              type="button"
              aria-pressed={units === "imperial"}
              onClick={() => setUnits("imperial")}
              className={`h-10 rounded-full px-3 text-xs font-extrabold press ${units === "imperial" ? "bg-[var(--app-text)] text-[var(--app-bg)]" : "text-[var(--app-text)]"}`}
            >
              in, lb
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {MEASUREMENT_FIELDS.map((field) => {
            const key: MeasurementKey = field.key;
            const raw = measurements[key];
            const display = raw != null ? canonicalToDisplay(key, raw, units) : null;
            const range = displayRange(key, units);
            const rangeValue = display ?? Math.round(((range.min + range.max) / 2) * 10) / 10;
            const setValue = (next: number) => {
              if (!Number.isFinite(next)) return;
              setMeasurements((prev) => ({ ...prev, [key]: displayToCanonical(key, next, units) }));
              setError("");
            };
            return (
              <div key={key}>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <label htmlFor={`measure-${key}`} className="text-[13px] font-semibold text-gray-600 dark:text-gray-300">
                    {field.label}
                  </label>
                  <output htmlFor={`measure-${key}`} className="text-[15px] font-extrabold tabular-nums">
                    {display != null ? `${display} ${unitLabel(key, units)}` : `-- ${unitLabel(key, units)}`}
                  </output>
                </div>
                <input
                  id={`measure-${key}`}
                  type="range"
                  min={range.min}
                  max={range.max}
                  step={range.step}
                  value={rangeValue}
                  onChange={(e) => setValue(Number(e.target.value))}
                  className="h-11 w-full cursor-pointer accent-[var(--accent)]"
                  aria-valuetext={display != null ? `${display} ${unitLabel(key, units)}` : "Not set"}
                />
                <div className="flex justify-between px-0.5 text-[11px] font-medium tabular-nums text-gray-400 dark:text-gray-500" aria-hidden>
                  {range.marks.map((m) => (
                    <span key={m}>{Math.round(m * 10) / 10}</span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <h3 className="mb-2 text-[13px] font-semibold text-gray-600 dark:text-gray-300">Consumer preference</h3>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Fit preference">
            {FIT_PREFERENCES.map((p) => (
              <Chip key={p.value} active={fitPreference === p.value} onClick={() => setFitPreference(p.value)}>
                {p.label}
              </Chip>
            ))}
          </div>
        </div>

        <details className="rounded-2xl border border-black/10 p-3 dark:border-white/10">
          <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 text-[14px] font-bold">
            Optional details & style preferences
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">More accurate recommendations</span>
          </summary>
          <div className="mt-4 space-y-5">
            <div>
              <p className="mb-2 text-[13px] font-semibold text-gray-600 dark:text-gray-300">My information</p>
              <div className="space-y-3">
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-gray-500">Gender</p>
                  <div className="flex flex-wrap gap-2">
                    {GENDER_OPTIONS.map((o) => (
                      <Chip key={o.value} active={details.gender === o.value} onClick={() => setDetails((d) => ({ ...d, gender: d.gender === o.value ? undefined : o.value }))}>
                        {o.label}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-gray-500">Age range</p>
                  <div className="flex flex-wrap gap-2">
                    {AGE_OPTIONS.map((o) => (
                      <Chip key={o.value} active={details.ageRange === o.value} onClick={() => setDetails((d) => ({ ...d, ageRange: d.ageRange === o.value ? undefined : o.value }))}>
                        {o.label}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-gray-500">Body shape</p>
                  <div className="flex flex-wrap gap-2">
                    {BODY_SHAPES.map((o) => (
                      <Chip key={o.value} active={details.bodyShape === o.value} onClick={() => setDetails((d) => ({ ...d, bodyShape: d.bodyShape === o.value ? undefined : o.value }))}>
                        {o.label}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-gray-500">Motherhood journey</p>
                  <div className="flex flex-wrap gap-2">
                    {MOTHERHOOD_OPTIONS.map((o) => (
                      <Chip key={o.value} active={details.motherhood === o.value} onClick={() => setDetails((d) => ({ ...d, motherhood: d.motherhood === o.value ? undefined : o.value }))}>
                        {o.label}
                      </Chip>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[13px] font-semibold text-gray-600 dark:text-gray-300">Favorite categories</p>
              <div className="flex flex-wrap gap-2">
                {PREFERENCE_CATEGORIES.map((o) => (
                  <Chip
                    key={o.value}
                    active={preferences.categories.includes(o.value)}
                    onClick={() => setPreferences((p) => ({ ...p, categories: toggleValue(p.categories, o.value) }))}
                  >
                    {o.label}
                  </Chip>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold text-gray-600 dark:text-gray-300">Who do you usually buy clothes for?</p>
              <div className="flex flex-wrap gap-2">
                {PREFERENCE_BUY_FOR.map((o) => (
                  <Chip
                    key={o.value}
                    active={preferences.buyFor.includes(o.value)}
                    onClick={() => setPreferences((p) => ({ ...p, buyFor: toggleValue(p.buyFor, o.value) }))}
                  >
                    {o.label}
                  </Chip>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold text-gray-600 dark:text-gray-300">Favorite styles</p>
              <div className="flex flex-wrap gap-2">
                {PREFERENCE_STYLES.map((o) => (
                  <Chip
                    key={o.value}
                    active={preferences.styles.includes(o.value)}
                    onClick={() => setPreferences((p) => ({ ...p, styles: toggleValue(p.styles, o.value) }))}
                  >
                    {o.label}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        </details>

        <div className="rounded-2xl bg-black/[0.03] p-3 dark:bg-white/5">
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-[12.5px] leading-relaxed text-gray-600 dark:text-gray-300">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]" />
            <span>
              By saving, you consent to Parrel processing your measurements and optional details to give personalized size recommendations. Avoid personal identifiers like names or addresses. You can edit or delete this profile at any time, which stops processing associated measurement data. Read our{" "}
              <a href="/privacy" className="font-bold text-[var(--app-text)] underline">Privacy Policy</a>.
            </span>
          </label>
        </div>

        {error && <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-500">{error}</p>}

        <div className="flex gap-2">
          {existing && (
            <button type="button" onClick={handleDelete} disabled={busy} className="ui-btn h-12 min-w-[104px] bg-transparent !text-[var(--app-text)] border border-black/15 dark:border-white/20 text-[14px] disabled:opacity-50">
              Delete
            </button>
          )}
          <button type="button" onClick={handleSave} disabled={busy} className="ui-btn h-12 flex-1 text-[14px] disabled:opacity-50">
            {busy ? "Saving..." : existing ? "Save measurement profile" : "Save measurement profile"}
          </button>
        </div>
      </div>
    </section>
  );
}
