"use client";

import { useEffect, useState } from "react";
import { Group, Row, SettingsShell } from "@/components/ui/Surface";
import { showToast } from "@/lib/toast";
import { readJson, writeJson } from "@/lib/storage";

const KEY = "parrel_ad_prefs";
const OPTIONS: { id: string; label: string; hint: string }[] = [
  { id: "interests", label: "Show promotions based on my interests", hint: "Uses the stores and posts you like" },
  { id: "stores", label: "Promotions from stores I follow", hint: "Offers and new arrivals" },
  { id: "nearby", label: "Promotions near my delivery area", hint: "Local sellers first" },
];
const ICON = "M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z";

/** Preview page: choices are kept on this device for now. They connect to promotions once ads launch. */
export default function AdPreferences() {
  const [on, setOn] = useState<Record<string, boolean>>({ interests: true, stores: true, nearby: true });
  useEffect(() => { const v = readJson<Record<string, boolean> | null>("local", KEY, null); if (v) setOn((o) => ({ ...o, ...v })); }, []);
  const toggle = (id: string) => {
    const next = { ...on, [id]: !on[id] };
    setOn(next);
    writeJson("local", KEY, next);
    showToast("Saved");
  };
  return (
    <SettingsShell title="Ad preferences" back="/settings/account">
      <p className="px-4 md:px-1 pb-3 text-[13.5px] text-gray-500">Promotions are not live yet. Your choices here are saved on this device and will apply when they start.</p>
      <Group title="What you see">
        {OPTIONS.map((o) => (
          <Row key={o.id} icon={ICON} label={o.label} hint={o.hint} onClick={() => toggle(o.id)} plain
            right={<span role="switch" aria-checked={on[o.id]} className={`relative w-12 h-7 rounded-full shrink-0 transition-colors ${on[o.id] ? "bg-[var(--accent)]" : "bg-black/20 dark:bg-white/20"}`}><span className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow transition-all ${on[o.id] ? "left-[22px]" : "left-0.5"}`} /></span>} />
        ))}
      </Group>
    </SettingsShell>
  );
}
