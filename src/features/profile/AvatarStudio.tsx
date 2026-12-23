"use client";

import { useEffect, useState } from "react";
import Avatar3D, { DEFAULT_LOOK, type AvatarLook } from "@/features/shop/Avatar3D";
import MeasurementProfile from "@/features/profile/MeasurementProfile";
import { getAuthUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { showToast } from "@/lib/toast";

const SWATCHES = {
  skin: ["#f3d2b3", "#dcae86", "#c68b66", "#8d5a3b", "#6b4029", "#43281b"],
  eyes: ["#3b2314", "#6b4a21", "#3f6b4a", "#3d6288", "#6f7378"],
  hairColor: ["#17120f", "#4a2f1d", "#8a5a2b", "#c9a15a", "#7b2d35", "#9a9a9a"],
};
const pill = (on: boolean) => `h-11 rounded-full px-4 text-sm font-bold capitalize press ${on ? "bg-[var(--app-text)] text-[var(--app-bg)]" : "ui-btn-ghost"}`;

export default function AvatarStudio() {
  const [tab, setTab] = useState<"look" | "fit">("look");
  const [look, setLook] = useState<AvatarLook>(DEFAULT_LOOK);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return;
      const { data } = await supabase.from("fit_profiles").select("avatar").eq("user_id", user.id).maybeSingle();
      if ((data as any)?.avatar) setLook({ ...DEFAULT_LOOK, ...(data as any).avatar });
    })().catch(() => {});
  }, []);

  const save = async () => {
    setBusy(true);
    const supabase = createClient();
    const { data: { user } } = await getAuthUser(supabase);
    const { error } = user ? await supabase.from("fit_profiles").upsert({ user_id: user.id, avatar: look }) : { error: true };
    setBusy(false);
    showToast(error ? "Could not save your look" : "Look saved");
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-4 pb-24 md:pb-8 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
      <div className="ui-card h-[46dvh] min-h-[300px] lg:sticky lg:top-6 lg:h-[70dvh]">
        <Avatar3D key={version} look={look} />
      </div>
      <div className="min-w-0 space-y-4">
        <div role="tablist" className="grid grid-cols-2 gap-2">
          <button type="button" role="tab" aria-selected={tab === "look"} onClick={() => setTab("look")} className={pill(tab === "look")}>The Mirror</button>
          <button type="button" role="tab" aria-selected={tab === "fit"} onClick={() => setTab("fit")} className={pill(tab === "fit")}>The Tailor</button>
        </div>
        {tab === "fit" ? (
          <MeasurementProfile onSaved={() => setVersion((v) => v + 1)} onDeleted={() => setVersion((v) => v + 1)} />
        ) : (
          <div className="ui-card space-y-4 p-4">
            <div className="flex flex-wrap gap-2">
              {(["woman", "man"] as const).map((b) => <button key={b} type="button" onClick={() => setLook({ ...look, base: b })} className={pill(look.base === b)}>{b}</button>)}
            </div>
            {(Object.keys(SWATCHES) as (keyof typeof SWATCHES)[]).map((k) => (
              <div key={k}>
                <p className="mb-2 text-sm font-bold">{k === "skin" ? "Skin" : k === "eyes" ? "Eyes" : "Hair colour"}</p>
                <div className="flex flex-wrap gap-2">
                  {SWATCHES[k].map((c) => <button key={c} type="button" aria-label={`${k} ${c}`} aria-pressed={look[k] === c} onClick={() => setLook({ ...look, [k]: c })} className={`h-11 w-11 rounded-full border-2 ${look[k] === c ? "border-[var(--app-text)]" : "border-transparent"}`} style={{ backgroundColor: c }} />)}
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              {(["none", "buzz", "short", "afro", "long"] as const).map((h) => <button key={h} type="button" onClick={() => setLook({ ...look, hair: h })} className={pill(look.hair === h)}>{h === "none" ? "No hair" : h}</button>)}
            </div>
            <button type="button" onClick={save} disabled={busy} className="ui-btn h-12 w-full">{busy ? "Saving..." : "Save look"}</button>
          </div>
        )}
      </div>
    </div>
  );
}
