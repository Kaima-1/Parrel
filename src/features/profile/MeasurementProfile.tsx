"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { confirmAsk } from "@/lib/confirm";
import { FitPreference, loadFitProfile, measurementFields, parseMeasurements } from "@/lib/fit";
import FitMannequin from "@/features/shop/FitMannequin";

export default function MeasurementProfile() {
  const client = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [values, setValues] = useState<Record<string,string>>({});
  const [imperial, setImperial] = useState(false);
  const [preference, setPreference] = useState<FitPreference>("regular");
  const [consent, setConsent] = useState(false);
  const [exists, setExists] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: { user } } = await getAuthUser(client);
        if (!active) return;
        setUserId(user?.id || null);
        if (user) {
          const p = await loadFitProfile(client, user.id);
          if (active && p) {
            setValues(Object.fromEntries(Object.entries(p.measurements).map(([k,v]) => [k,String(v)])));
            setPreference(p.preference); setConsent(true); setExists(true);
          }
        }
      } catch { if (active) setError("Could not load your measurements. Refresh to try again."); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [client]);
  const changeUnits = () => {
    setValues(old => Object.fromEntries(Object.entries(old).map(([k,v]) => [k, v.trim() && Number.isFinite(Number(v)) ? String(Math.round(Number(v) * (imperial ? 2.54 : 1/2.54)*10)/10) : v])));
    setImperial(!imperial);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !consent) return;
    setError(""); setMessage("");
    try {
      const measurements = parseMeasurements(values, imperial);
      if (!Object.keys(measurements).length) { setError("Enter at least one measurement."); return; }
      setBusy(true);
      const { error: err } = await client.from("fit_profiles").upsert({ user_id: userId, measurements, fit_preference: preference, consent_at: new Date().toISOString(), updated_at: new Date().toISOString() });
      if (err) throw new Error("Could not save your measurements. Please try again.");
      setExists(true); setMessage("Measurement profile saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save your measurements."); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!userId || !(await confirmAsk({ title: "Delete measurement profile?", body: "Your saved measurements will be removed.", confirmLabel: "Delete", danger: true }))) return;
    setBusy(true); setError(""); setMessage("");
    const { error: err } = await client.from("fit_profiles").delete().eq("user_id", userId);
    setBusy(false);
    if (err) { setError("Could not delete your profile."); return; }
    setValues({}); setConsent(false); setExists(false); setPreference("regular"); setMessage("Measurement profile deleted.");
  };
  if (loading) return <p role="status" className="p-4">Loading measurements…</p>;
  if (!userId) return <p className="ui-card p-5">{error || "Sign in to save your measurements."} <Link href="/login" className="text-[var(--accent)] font-bold">Sign in</Link></p>;
  return <form onSubmit={save} className="space-y-4">
    <div className="ui-card p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-black">Your measurements</h2><p className="text-sm text-gray-500">Enter the measurements you want to use for size estimates.</p></div>
        <button type="button" className="ui-chip shrink-0" onClick={changeUnits}>{imperial ? "inches" : "cm"} ⇄</button></div>
      <div className="grid sm:grid-cols-2 gap-3">
        {measurementFields.map(f => <label key={f.key} className="space-y-1 text-sm font-semibold"><span>{f.label} ({imperial ? "in" : "cm"})</span>
          <input type="number" step="any" inputMode="decimal" value={values[f.key] || ""} onChange={e => setValues({ ...values, [f.key]: e.target.value })} className="ui-field" placeholder="Optional"/></label>)}
      </div>
      <fieldset><legend className="font-bold mb-2">Fit preference</legend><div className="flex gap-2 flex-wrap">
        {(["slim","regular","relaxed"] as const).map(p => <button key={p} type="button" aria-pressed={preference === p} onClick={() => setPreference(p)} className={"ui-chip capitalize " + (preference === p ? "ring-2 ring-[var(--accent)]" : "")}>{p}</button>)}
      </div></fieldset>
      <label className="flex gap-3 items-start text-sm"><input type="checkbox" className="mt-1" checked={consent} onChange={e => setConsent(e.target.checked)} required/>I agree to save these measurements for personalized size estimates.</label>
      {error && <p role="alert" className="text-red-500 text-sm">{error}</p>}
      {message && <p role="status" className="text-[var(--accent)] text-sm">{message}</p>}
      <div className="flex gap-2">{exists && <button type="button" disabled={busy} onClick={remove} className="ui-btn-ghost">Delete profile</button>}
        <button type="submit" disabled={busy || !consent} className="ui-btn flex-1">{busy ? "Saving…" : "Save measurements"}</button></div>
    </div>
    <div className="hidden md:block"><FitMannequin/><p className="text-xs text-gray-500 mt-2">Illustration for reference. Size estimates depend on each seller’s chart.</p></div>
  </form>;
}
