"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar3D, { DEFAULT_LOOK, type AvatarLook } from "@/features/shop/Avatar3D";
import MeasurementProfile from "@/features/profile/MeasurementProfile";
import { getAuthUser, loginUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { confirmAsk } from "@/lib/confirm";
import { showToast } from "@/lib/toast";
import { formatPrice } from "@/lib/format";
import {
  cleanRefs,
  defaultRefForItem,
  deleteOutfit,
  isVariantSoldOut,
  loadOutfits,
  loadWardrobe,
  refKey,
  resolveVariant,
  saveOutfit,
  type FitRef,
  type Outfit,
  type WardrobeItem,
} from "@/lib/fit";

// --- Icons ---

const SilhouetteIcon = ({ d, active }: { d: string; active?: boolean }) => (
  <svg className={`h-6 w-6 transition-colors ${active ? "text-white" : "text-white/40"}`} viewBox="0 0 24 24" fill="currentColor">
    <path d={d} />
  </svg>
);

const ICONS = {
  fashion: "M4 10h16v10H4V10zm0-4h16l1 4H3l1-4zm4 4v6m4-6v6m4-6v6",
  wardrobe: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
  avatar: "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z",
  hanger: "M12 4a2 2 0 0 1 2 2c0 .74-.4 1.38-1 1.72V9l8 5.5a1 1 0 0 1-.55 1.83H3.55a1 1 0 0 1-.55-1.83L11 9V7.72A2 2 0 0 1 12 4z",
  top: "M6 2L2 6l3 2v12h14V8l3-2-4-4-3 2a4 4 0 0 1-6 0L6 2z",
  bottom: "M6 2h12v7l-2 13h-3l-1-9-1 9H8L6 9V2z",
  dress: "M9 2h6l2 5-2 3 4 12H5l4-12-2-3 2-5z",
  shoes: "M2 17h19v2H2v-2zm1.5-3.5L7 13h3l4-4 4 1 2.5 3.5H20v2H3.5v-2z",
  socks: "M7 2h6v8l4 4-2 4-6-4V2z",
  bag: "M6 7V5a3 3 0 0 1 6 0v2h5l-1.5 13h-13L4 7h2zm2 0h4V5a1 1 0 0 0-2 0v2z",
  jacket: "M4 3l4 2 4-2 4 2 4-2v17l-6-2v-8l-2 1-2-1v8l-6 2V3z",
};

// --- Types ---

type MainTab = "fashion" | "wardrobe" | "avatar";
type WardrobeTab = "outfits" | "top" | "bottom" | "dress" | "shoes" | "socks" | "bag" | "jacket";

const WARDROBE_TABS: { id: WardrobeTab; icon: string }[] = [
  { id: "outfits", icon: ICONS.hanger },
  { id: "top", icon: ICONS.top },
  { id: "bottom", icon: ICONS.bottom },
  { id: "dress", icon: ICONS.dress },
  { id: "shoes", icon: ICONS.shoes },
  { id: "socks", icon: ICONS.socks },
  { id: "bag", icon: ICONS.bag },
  { id: "jacket", icon: ICONS.jacket },
];

const clothingType = (item: WardrobeItem): WardrobeTab => {
  const title = item.title.toLowerCase();
  if (/\b(jacket|coat|blazer|cardigan|hoodie)s?\b/.test(title)) return "jacket";
  if (/\b(shoe|sneaker|boot|sandal)s?\b/.test(title)) return "shoes";
  if (/\b(sock)s?\b/.test(title)) return "socks";
  if (/\b(bag|tote|purse)s?\b/.test(title)) return "bag";
  if (/\b(dress|gown)s?\b/.test(title)) return "dress";
  if (/\b(pant|jean|trouser|short|skirt)s?\b/.test(title)) return "bottom";
  return "top";
};

const SWATCHES = ["#f3d2b3", "#dcae86", "#c68b66", "#8d5a3b", "#6b4029", "#43281b"];

export default function OutfitStudio() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [loading, setLoading] = useState(true);
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);

  // Tabs
  const [mainTab, setMainTab] = useState<MainTab>("wardrobe");
  const [wardrobeTab, setWardrobeTab] = useState<WardrobeTab>("outfits");

  // Mannequin State
  const [look, setLook] = useState<AvatarLook>(DEFAULT_LOOK);
  const [refs, setRefs] = useState<FitRef[]>([]);
  const [history, setHistory] = useState<FitRef[][]>([]);
  const [future, setFuture] = useState<FitRef[][]>([]);
  const [outfitId, setOutfitId] = useState<string | null>(null);
  const [outfitName, setOutfitName] = useState("My outfit");
  const [saving, setSaving] = useState(false);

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
      const [wardrobeItems, savedOutfits, profileRow] = await Promise.all([
        loadWardrobe(supabase, user.id),
        loadOutfits(supabase, user.id),
        supabase.from("fit_profiles").select("avatar").eq("user_id", user.id).maybeSingle()
      ]);
      if (!active) return;
      setWardrobe(wardrobeItems);
      setOutfits(savedOutfits);
      if (profileRow.data?.avatar) setLook({ ...DEFAULT_LOOK, ...profileRow.data.avatar });
      setLoading(false);
    })().catch(() => {
      if (!active) return;
      setLoading(false);
    });
    return () => { active = false; };
  }, [supabase]);

  const byId = useMemo(() => new Map(wardrobe.map((item) => [item.productId, item])), [wardrobe]);

  const mannequinItems = useMemo(
    () => refs.map((ref) => {
      const item = byId.get(ref.productId);
      const variant = resolveVariant(item, ref.variantId);
      return { productId: ref.productId, title: item?.title || "Item", category: item?.category, variantName: variant?.name };
    }),
    [refs, byId]
  );

  const commitRefs = (next: FitRef[]) => {
    setHistory((h) => [...h.slice(-19), refs]);
    setFuture([]);
    setRefs(cleanRefs(next));
  };

  const undo = () => {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [refs, ...f].slice(0, 20));
    setRefs(previous);
  };

  const redo = () => {
    if (!future.length) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, refs].slice(-20));
    setRefs(next);
  };

  const toggleItem = (item: WardrobeItem) => {
    const existing = refs.find((r) => r.productId === item.productId);
    if (existing) {
      commitRefs(refs.filter((r) => r.productId !== item.productId));
      return;
    }
    const ref = defaultRefForItem(item);
    if (isVariantSoldOut(item, ref.variantId)) return;
    commitRefs([...refs, ref]);
  };

  const deselectCategory = () => {
    const next = refs.filter(ref => {
      const item = byId.get(ref.productId);
      return item ? clothingType(item) !== wardrobeTab : true;
    });
    commitRefs(next);
  };

  const loadSavedOutfit = (outfit: Outfit) => {
    setOutfitId(outfit.id);
    setOutfitName(outfit.name);
    setRefs(cleanRefs(outfit.items));
    setHistory([]);
    setFuture([]);
  };

  const handleSaveOutfit = async () => {
    if (!userId || !refs.length) return;
    setSaving(true);
    try {
      const saved = await saveOutfit(supabase, userId, { id: outfitId, name: outfitName || "My outfit", items: refs });
      setOutfits((prev) => [saved, ...prev.filter((o) => o.id !== saved.id)]);
      setOutfitId(saved.id);
      showToast("Outfit saved");
    } catch (e: any) {
      showToast(e?.message || "Could not save outfit");
    } finally {
      setSaving(false);
    }
  };

  if (signedOut) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center bg-black p-6 text-center text-white">
        <SilhouetteIcon d={ICONS.hanger} />
        <h2 className="mt-4 text-xl font-bold">Sign in to use Outfit Studio</h2>
        <p className="mt-2 text-sm text-white/50">Your wardrobe follows you when you are signed in.</p>
        <Link href={loginUrl("/profile/outfits")} className="mt-6 rounded-full bg-white px-8 py-3 text-sm font-bold text-black press">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden bg-black font-sans text-white select-none">
      {/* Stage Area */}
      <div className="relative flex-1 bg-[radial-gradient(ellipse_at_50%_35%,#2c2d33_0%,#151619_50%,#000000_100%)]">
        {/* Top Controls */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-start justify-between p-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
          <button onClick={() => router.push("/profile")} className="grid h-11 w-11 place-items-center rounded-full bg-black/50 text-2xl border border-white/5 press">
            ×
          </button>

          <button
            onClick={handleSaveOutfit}
            disabled={saving || !refs.length}
            className="rounded-full bg-white px-6 py-2.5 text-[15px] font-extrabold text-black shadow-lg press disabled:opacity-50"
          >
            {saving ? "..." : "Save"}
          </button>
        </div>

        {/* Right Side Look Toggles */}
        <div className="absolute right-4 top-[calc(env(safe-area-inset-top)+6rem)] z-20 flex flex-col gap-3">
          {SWATCHES.slice(0, 2).map((c, i) => (
            <button
              key={c}
              onClick={() => setLook(l => ({ ...l, skin: c }))}
              className={`h-9 w-9 rounded-full border-2 transition-transform press ${look.skin === c ? "border-white scale-110" : "border-white/40"}`}
              style={{ backgroundColor: i === 0 ? "transparent" : c }}
            />
          ))}
        </div>

        {/* 3D Avatar */}
        <div className="absolute inset-0 flex items-center justify-center pt-8">
          <Avatar3D items={mannequinItems} look={look} />
        </div>

        {/* Bottom Left Undo/Redo */}
        <div className="absolute bottom-6 left-4 z-20 flex gap-2.5">
          <button onClick={undo} disabled={!history.length} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 backdrop-blur-md border border-white/5 text-lg press disabled:opacity-20">
            ↶
          </button>
          <button onClick={redo} disabled={!future.length} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 backdrop-blur-md border border-white/5 text-lg press disabled:opacity-20">
            ↷
          </button>
        </div>
      </div>

      {/* Content Tray */}
      <div className="relative z-30 flex h-[52dvh] min-h-[400px] flex-col rounded-t-[32px] bg-[#0c0c0e] shadow-[0_-8px_30px_rgba(0,0,0,0.5)]">
        {/* Grab Handle */}
        <div className="mt-3 flex justify-center">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        {/* Primary Tabs */}
        <div className="mt-2 flex border-b border-white/5">
          {(["fashion", "wardrobe", "avatar"] as const).map((t) => {
            const active = mainTab === t;
            return (
              <button
                key={t}
                onClick={() => setMainTab(t)}
                className={`flex flex-1 flex-col items-center py-2.5 transition-opacity press ${active ? "opacity-100" : "opacity-40"}`}
              >
                <div className="mb-1">
                  <SilhouetteIcon d={ICONS[t]} active={active} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider">{t}</span>
              </button>
            );
          })}
        </div>

        {/* Sub-tabs & Grid Content */}
        <div className="flex min-h-0 flex-1 flex-col">
          {mainTab === "wardrobe" && (
            <>
              {/* Wardrobe Sub-tabs */}
              <div className="flex gap-1 overflow-x-auto px-4 py-3 no-scrollbar">
                {WARDROBE_TABS.map((t) => {
                  const active = wardrobeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setWardrobeTab(t.id)}
                      className={`relative flex min-w-[54px] flex-col items-center pb-2 pt-1 transition-transform press ${active ? "scale-110" : "opacity-50"}`}
                    >
                      <SilhouetteIcon d={t.icon} active={active} />
                      {active && <div className="absolute bottom-0 h-0.5 w-6 rounded-full bg-white" />}
                    </button>
                  );
                })}
              </div>

              {/* Action Bar */}
              <div className="flex items-center px-4 py-1">
                {wardrobeTab !== "outfits" && (
                  <button onClick={deselectCategory} className="rounded-full bg-white px-4 py-1.5 text-[11px] font-extrabold text-black press">
                    Deselect
                  </button>
                )}
                {wardrobeTab === "outfits" && (
                  <input
                    value={outfitName}
                    onChange={(e) => setOutfitName(e.target.value)}
                    className="flex-1 bg-transparent text-sm font-bold outline-none placeholder:text-white/20"
                    placeholder="Name your outfit..."
                  />
                )}
              </div>

              {/* Grid */}
              <div className="mt-2 flex-1 overflow-y-auto px-4 pb-8 no-scrollbar">
                {loading ? (
                  <div className="grid grid-cols-3 gap-3">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <div key={i} className="aspect-square animate-pulse rounded-[22px] bg-white/5" />
                    ))}
                  </div>
                ) : wardrobeTab === "outfits" ? (
                  <div className="grid grid-cols-3 gap-3">
                    {outfits.map((o) => (
                      <button
                        key={o.id}
                        onClick={() => loadSavedOutfit(o)}
                        className={`aspect-square overflow-hidden rounded-[22px] bg-[#2a2b30] border-2 transition-colors press ${outfitId === o.id ? "border-[#3897f0]" : "border-transparent"}`}
                      >
                         <div className="flex h-full w-full items-center justify-center opacity-50">
                            <Avatar3D items={o.items.map(r => ({ productId: r.productId, category: byId.get(r.productId)?.category }))} look={look} className="h-[120%] w-[120%] pointer-events-none" />
                         </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    {wardrobe.filter(item => clothingType(item) === wardrobeTab).map((item) => {
                      const selected = refs.some(r => r.productId === item.productId);
                      return (
                        <button
                          key={item.productId}
                          onClick={() => toggleItem(item)}
                          className={`aspect-square overflow-hidden rounded-[22px] bg-[#2a2b30] border-2 transition-colors press ${selected ? "border-[#3897f0]" : "border-transparent"}`}
                        >
                          {item.image ? (
                            <img src={item.image} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-white/20">
                              <SilhouetteIcon d={WARDROBE_TABS.find(t => t.id === wardrobeTab)?.icon || ""} />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {mainTab === "fashion" && (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-white/50">
              <SilhouetteIcon d={ICONS.fashion} />
              <p className="mt-4 text-sm font-medium">Browse products from the shop to try on.</p>
              <Link href="/explore" className="mt-4 text-xs font-bold text-white underline">Go to Shop</Link>
            </div>
          )}

          {mainTab === "avatar" && (
            <div className="flex-1 overflow-y-auto px-4 pb-8 no-scrollbar">
               <div className="space-y-6 pt-4">
                  <section>
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-white/40">Skin Tone</h3>
                    <div className="flex flex-wrap gap-3">
                      {SWATCHES.map(c => (
                        <button
                          key={c}
                          onClick={() => setLook(l => ({ ...l, skin: c }))}
                          className={`h-10 w-10 rounded-full border-2 transition-transform press ${look.skin === c ? "border-white scale-110" : "border-transparent"}`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </section>
                  <section>
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-white/40">Base Model</h3>
                    <div className="flex gap-2">
                      {(["woman", "man"] as const).map(b => (
                        <button
                          key={b}
                          onClick={() => setLook(l => ({ ...l, base: b }))}
                          className={`flex-1 rounded-xl py-3 text-sm font-bold capitalize transition-colors press ${look.base === b ? "bg-white text-black" : "bg-white/10 text-white"}`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </section>
                  <Link href="/profile/edit/measurements" className="flex w-full items-center justify-between rounded-2xl bg-white/5 p-4 press">
                    <span className="text-sm font-bold">The Tailor (Measurements)</span>
                    <span className="text-white/40">→</span>
                  </Link>
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
