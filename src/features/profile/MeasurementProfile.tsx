"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import FitMannequin from "@/features/shop/FitMannequin";
import { getAuthUser, loginUrl } from "@/lib/auth";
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
  type MeasurementField,
  type MeasurementKey,
  type MeasurementValues,
  type SavedPreferences,
  type UnitSystem,
} from "@/lib/fit";

const toggleValue = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

const roundToStep = (value: number, step: number) => Number((Math.round(value / step) * step).toFixed(2));
const clampValue = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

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
  const [loadError, setLoadError] = useState("");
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
      setLoadError("Could not load your measurement profile. Check your connection and try again.");
      setLoading(false);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  const hasMeasurements = Object.keys(measurements).length > 0;
  const savedCount = MEASUREMENT_FIELDS.filter((f) => measurements[f.key] != null).length;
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
      <div className="mx-auto max-w-5xl pb-24 md:pb-8" aria-label="Loading measurement profile">
        <div className="grid items-start gap-4 md:grid-cols-[248px_minmax(0,1fr)] lg:grid-cols-[286px_minmax(0,1fr)]">
          <div className="ui-card overflow-hidden">
            <div className="h-48 animate-pulse bg-black/10 dark:bg-white/10 md:h-64" />
            <div className="space-y-2 p-4">
              <div className="h-4 w-2/3 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
              <div className="h-3 w-1/2 animate-pulse rounded-full bg-black/5 dark:bg-white/10" />
            </div>
          </div>
          <div className="space-y-4">
            <div className="ui-card space-y-4 p-4 md:p-5">
              <div className="h-5 w-44 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="h-4 w-1/3 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
                  <div className="h-11 w-full animate-pulse rounded-xl bg-black/5 dark:bg-white/10" />
                </div>
              ))}
            </div>
            <div className="ui-card p-4 md:p-5">
              <div className="h-11 w-full animate-pulse rounded-xl bg-black/5 dark:bg-white/10" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (signedOut) {
    return (
      <div className="mx-auto max-w-md">
        <div className="ui-card p-6 text-center">
          <div className="mx-auto h-32 w-24 overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_40%,#35363c,#111113)]">
            <FitMannequin compact tone={DEFAULT_MANNEQUIN_TONE} className="h-full w-full" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold">Sign in to save your measurements</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Your measurement profile is private and used only for size recommendations.</p>
          <Link href={loginUrl("/profile/edit")} className="ui-btn mt-4 inline-flex h-11 items-center px-5 text-sm">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const groups: { id: MeasurementField["group"]; title: string; note: string }[] = [
    { id: "core", title: "Core measurements", note: "The essentials for everyday tops, bottoms and dresses." },
    { id: "tailoring", title: "Tailoring & professional measurements", note: "More precise numbers for fitted, tailored and formal pieces." },
  ];

  const renderField = (field: MeasurementField) => {
    const key: MeasurementKey = field.key;
    const raw = measurements[key];
    const displayValue = raw != null ? canonicalToDisplay(key, raw, units) : null;
    const range = displayRange(key, units);
    const step = range.step;
    const midpoint = clampValue(roundToStep((range.min + range.max) / 2, step), range.min, range.max);
    const rangeValue = displayValue ?? midpoint;
    const unit = unitLabel(key, units);
    const setValue = (next: number) => {
      if (!Number.isFinite(next)) return;
      setMeasurements((prev) => ({ ...prev, [key]: displayToCanonical(key, clampValue(next, range.min, range.max), units) }));
      setError("");
    };
    const adjust = (direction: -1 | 1) => {
      const base = displayValue ?? midpoint;
      const next = roundToStep(clampValue(base + direction * step, range.min, range.max), step);
      setValue(next);
    };
    const atMin = displayValue != null && displayValue <= range.min + 1e-9;
    const atMax = displayValue != null && displayValue >= range.max - 1e-9;
    const marks = field.marks.map((m) => canonicalToDisplay(key, m, units));

    return (
      <div key={key} className="space-y-1.5">
        <div className="flex items-start justify-between gap-3">
          <label htmlFor={`measure-${key}`} className="min-w-0">
            <span className="block text-[13.5px] font-bold">{field.label}</span>
            <span className="block text-[11.5px] leading-snug text-gray-500 dark:text-gray-400">{field.hint}</span>
          </label>
          <output htmlFor={`measure-${key}`} className="shrink-0 pt-0.5 text-right text-[15px] font-extrabold tabular-nums">
            {displayValue != null ? (
              `${displayValue} ${unit}`
            ) : (
              <span className="text-[12px] font-semibold text-gray-400 dark:text-gray-500">Not set</span>
            )}
          </output>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => adjust(-1)}
            disabled={atMin}
            aria-label={`Decrease ${field.label}`}
            className="ui-btn-ghost grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl font-bold leading-none press disabled:opacity-35"
          >
            −
          </button>
          <input
            id={`measure-${key}`}
            type="range"
            min={range.min}
            max={range.max}
            step={step}
            value={rangeValue}
            onChange={(e) => setValue(Number(e.target.value))}
            className="h-11 min-w-0 flex-1 cursor-pointer accent-[var(--accent)]"
            aria-valuetext={displayValue != null ? `${displayValue} ${unit}` : "Not set. Use minus or plus to set."}
          />
          <button
            type="button"
            onClick={() => adjust(1)}
            disabled={atMax}
            aria-label={`Increase ${field.label}`}
            className="ui-btn-ghost grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl font-bold leading-none press disabled:opacity-35"
          >
            +
          </button>
        </div>
        <div className="relative mx-3 h-5" aria-hidden>
          {marks.map((m) => {
            const pct = clampValue(((m - range.min) / (range.max - range.min)) * 100, 0, 100);
            return (
              <span
                key={m}
                className="absolute top-0 -translate-x-1/2 text-[10.5px] font-medium tabular-nums text-gray-400 dark:text-gray-500"
                style={{ left: `${pct}%` }}
              >
                {Math.round(m * 10) / 10}
              </span>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div id="measurement-profile" className="mx-auto max-w-5xl pb-24 md:pb-8" aria-label="Measurement profile">
      <div className="grid items-start gap-4 md:grid-cols-[248px_minmax(0,1fr)] lg:grid-cols-[286px_minmax(0,1fr)]">
        <aside className="ui-card overflow-hidden md:sticky md:top-20">
          <div className="relative h-48 bg-[radial-gradient(circle_at_50%_38%,#3a3b42_0%,#17171a_58%,#0b0b0d_100%)] sm:h-56 md:h-64">
            <FitMannequin tone={DEFAULT_MANNEQUIN_TONE} compact className="h-full w-full p-2" />
            <span className="absolute left-3 top-3 rounded-full bg-black/40 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white/75">
              Parrel Fit
            </span>
            <span className="absolute right-3 top-3 rounded-full bg-black/40 px-2.5 py-1 text-[10px] font-extrabold tabular-nums text-white/80">
              {savedCount}/{MEASUREMENT_FIELDS.length} saved
            </span>
          </div>
          <div className="space-y-2.5 p-4">
            <div>
              <h2 className="text-[17px] font-extrabold leading-tight">Measurement profile</h2>
              <p className="mt-1 text-[12.5px] leading-snug text-gray-500 dark:text-gray-400">
                Used for product size recommendations and your outfit mannequin.
              </p>
            </div>
            <div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                <div className="h-full rounded-full bg-[var(--accent)] transition-[width]" style={{ width: `${(savedCount / MEASUREMENT_FIELDS.length) * 100}%` }} />
              </div>
            </div>
            {summaryProfile && bodySummary(summaryProfile) ? (
              <p className="text-[12.5px] font-bold leading-snug">{bodySummary(summaryProfile)}</p>
            ) : (
              <p className="text-[12px] font-semibold text-gray-500 dark:text-gray-400">No measurements saved yet.</p>
            )}
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          {loadError && (
            <p role="alert" className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-500">
              {loadError}
            </p>
          )}

          <section className="ui-card space-y-5 p-4 md:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[16px] font-extrabold">Body measurements</h2>
                <p className="mt-0.5 text-[12.5px] leading-snug text-gray-500 dark:text-gray-400">
                  Measure over light clothing. Drag the ruler or use − and + for precise adjustments.
                </p>
              </div>
              <div className="inline-flex shrink-0 rounded-full border border-black/15 bg-[var(--inset-bg)] p-1 dark:border-white/20" role="group" aria-label="Measurement units">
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

            {groups.map((group) => (
              <div key={group.id} className="space-y-4">
                <div className="border-t border-[var(--card-edge)] pt-4">
                  <h3 className="text-[14px] font-extrabold">{group.title}</h3>
                  <p className="mt-0.5 text-[12px] text-gray-500 dark:text-gray-400">{group.note}</p>
                </div>
                <div className="space-y-5">
                  {MEASUREMENT_FIELDS.filter((f) => f.group === group.id).map(renderField)}
                </div>
              </div>
            ))}
          </section>

          <section className="ui-card space-y-4 p-4 md:p-5">
            <div>
              <h2 className="text-[15px] font-extrabold">Consumer preference</h2>
              <p className="mt-0.5 text-[12px] text-gray-500 dark:text-gray-400">How do you like your clothes to fit?</p>
            </div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Fit preference">
              {FIT_PREFERENCES.map((p) => (
                <Chip key={p.value} active={fitPreference === p.value} onClick={() => setFitPreference(p.value)}>
                  {p.label}
                </Chip>
              ))}
            </div>
          </section>

          <section className="ui-card p-4 md:p-5">
            <details>
              <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 text-[14px] font-extrabold">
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
                      <Chip key={o.value} active={preferences.categories.includes(o.value)} onClick={() => setPreferences((p) => ({ ...p, categories: toggleValue(p.categories, o.value) }))}>
                        {o.label}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-[13px] font-semibold text-gray-600 dark:text-gray-300">Who do you usually buy clothes for?</p>
                  <div className="flex flex-wrap gap-2">
                    {PREFERENCE_BUY_FOR.map((o) => (
                      <Chip key={o.value} active={preferences.buyFor.includes(o.value)} onClick={() => setPreferences((p) => ({ ...p, buyFor: toggleValue(p.buyFor, o.value) }))}>
                        {o.label}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-[13px] font-semibold text-gray-600 dark:text-gray-300">Favorite styles</p>
                  <div className="flex flex-wrap gap-2">
                    {PREFERENCE_STYLES.map((o) => (
                      <Chip key={o.value} active={preferences.styles.includes(o.value)} onClick={() => setPreferences((p) => ({ ...p, styles: toggleValue(p.styles, o.value) }))}>
                        {o.label}
                      </Chip>
                    ))}
                  </div>
                </div>
              </div>
            </details>
          </section>

          <section className="ui-card space-y-4 p-4 md:p-5">
            <div className="rounded-2xl bg-[var(--inset-bg)] p-3">
              <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-[12.5px] leading-relaxed text-gray-600 dark:text-gray-300">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]" />
                <span>
                  By saving, you consent to Parrel processing your measurements and optional details to give personalized size recommendations. Avoid personal identifiers like names or addresses. You can edit or delete this profile at any time, which stops processing associated measurement data. Read our{" "}
                  <a href="/privacy" className="font-bold text-[var(--app-text)] underline">Privacy Policy</a>.
                </span>
              </label>
            </div>

            {error && <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-500">{error}</p>}

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              {existing && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busy}
                  className="ui-btn h-12 border border-black/15 bg-transparent !text-[var(--app-text)] text-[14px] dark:border-white/20 disabled:opacity-50 sm:min-w-[112px]"
                >
                  Delete
                </button>
              )}
              <button type="button" onClick={handleSave} disabled={busy} className="ui-btn h-12 flex-1 text-[14px] disabled:opacity-50">
                {busy ? "Saving..." : "Save measurement profile"}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
