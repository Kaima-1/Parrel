"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import BottomSheet from "@/components/ui/BottomSheet";
import FitMannequin from "@/features/shop/FitMannequin";
import { addToLocalCart, readCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { writeJson } from "@/lib/storage";
import { getAuthUser, loginUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { showToast } from "@/lib/toast";
import {
  cleanRefs,
  cleanOutfitName,
  loadFitProfile,
  loadOutfits,
  MANNEQUIN_TONES,
  recommendSize,
  refKey,
  saveOutfit,
  type FitProfile,
  type FitRef,
  type Outfit,
} from "@/lib/fit";

const toneDefault = "#c68b66";

export default function ProductFitTray({
  product,
  variants,
  initialVariant,
  initialQty,
  mode,
  onClose,
}: {
  product: any;
  variants: any[];
  initialVariant: any | null;
  initialQty: number;
  mode: "cart" | "buy";
  onClose: () => void;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const store = Array.isArray(product.stores) ? product.stores[0] : product.stores;
  const away = !!store?.vacation_mode;
  const [variant, setVariant] = useState<any | null>(
    () => initialVariant ?? variants.find((v: any) => (v.stock ?? 0) > 0) ?? variants[0] ?? null,
  );
  const [qty, setQty] = useState(Math.max(1, initialQty || 1));
  const [tab, setTab] = useState<"options" | "fit">("options");
  const [expanded, setExpanded] = useState(false);
  const [tone, setTone] = useState(toneDefault);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<FitProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [outfitPanel, setOutfitPanel] = useState<"none" | "list" | "create">("none");
  const [outfitName, setOutfitName] = useState("");
  const [outfitBusy, setOutfitBusy] = useState(false);
  const [error, setError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!active) return;
      if (!user) {
        setProfileLoading(false);
        return;
      }
      setUserId(user.id);
      const [p, o] = await Promise.all([loadFitProfile(supabase, user.id), loadOutfits(supabase, user.id)]);
      if (!active) return;
      setProfile(p);
      setOutfits(o);
      setProfileLoading(false);
    })().catch(() => {
      if (active) setProfileLoading(false);
    });
    return () => {
      active = false;
    };
  }, [supabase]);

  const hasVariants = variants.length > 0;
  const chosenVariant = hasVariants ? variant : null;
  const price: number = chosenVariant?.price ?? product.price ?? 0;
  const stock: number = hasVariants ? chosenVariant?.stock ?? 0 : product.stock ?? 0;
  const maxQty = Math.max(1, Math.min(stock || 1, 10));
  const canBuy = !away && stock > 0 && !(hasVariants && !chosenVariant);
  const image: string | null = chosenVariant?.image_url || product.image_urls?.[0] || product.image_url || null;
  const recommendation = useMemo(
    () => (profile ? recommendSize(product.size_guide, profile.measurements, profile.fitPreference) : null),
    [product.size_guide, profile],
  );
  const signedInUrl = loginUrl(`/product/${product.id}`);

  useEffect(() => {
    if (qty > maxQty) setQty(maxQty);
  }, [qty, maxQty]);

  const chooseVariant = (next: any) => {
    setVariant(next);
    setError("");
  };

  const currentRef: FitRef | null = useMemo(() => {
    if (hasVariants && !chosenVariant) return null;
    return { productId: product.id, variantId: hasVariants ? chosenVariant?.id ?? null : null };
  }, [hasVariants, chosenVariant, product.id]);

  const handleAdd = () => {
    if (!canBuy) return;
    addToLocalCart({
      product: { id: product.id, title: product.title, price: product.price, image_urls: product.image_urls, image_url: product.image_url },
      variant: chosenVariant ? { id: chosenVariant.id, name: chosenVariant.name, price: chosenVariant.price, image_url: chosenVariant.image_url } : null,
      quantity: qty,
    });
    onClose();
  };

  const handleBuy = () => {
    if (!canBuy) return;
    const cartItemId = addToLocalCart({
      product: { id: product.id, title: product.title, price: product.price, image_urls: product.image_urls, image_url: product.image_url },
      variant: chosenVariant ? { id: chosenVariant.id, name: chosenVariant.name, price: chosenVariant.price, image_url: chosenVariant.image_url } : null,
      quantity: qty,
      silent: true,
    });
    const line = readCart().find((l) => l.cartItemId === cartItemId);
    if (line) writeJson("local", "checkout_items", [line]);
    onClose();
    router.push("/checkout");
  };

  const requireUserForOutfit = () => {
    if (!userId) {
      setError("Sign in to save outfits.");
      return false;
    }
    if (!currentRef) {
      setError("Choose an option first.");
      return false;
    }
    if (!canBuy) {
      setError("This option is sold out.");
      return false;
    }
    return true;
  };

  const openOutfitList = () => {
    setError("");
    if (!requireUserForOutfit()) return;
    setOutfitPanel((p) => (p === "list" ? "none" : "list"));
  };

  const openCreateOutfit = () => {
    setError("");
    if (!requireUserForOutfit()) return;
    setOutfitName((n) => n || `${String(product.title || "Item").slice(0, 52)} outfit`);
    setOutfitPanel((p) => (p === "create" ? "none" : "create"));
  };

  const addToExistingOutfit = async (outfit: Outfit) => {
    if (!userId || !currentRef || !canBuy) return;
    const key = refKey(currentRef.productId, currentRef.variantId);
    if (outfit.items.some((i) => refKey(i.productId, i.variantId) === key)) {
      setError("This item is already in that outfit.");
      return;
    }
    setOutfitBusy(true);
    setError("");
    try {
      const nextRefs = cleanRefs([...outfit.items, currentRef]);
      const saved = await saveOutfit(supabase, userId, { id: outfit.id, name: outfit.name, items: nextRefs });
      setOutfits((prev) => [saved, ...prev.filter((o) => o.id !== saved.id)]);
      showToast(`Added to ${saved.name}`);
      onClose();
    } catch (e: any) {
      setError(e?.message || "Could not update that outfit.");
    } finally {
      setOutfitBusy(false);
    }
  };

  const createOutfit = async () => {
    if (!userId || !currentRef || !canBuy) return;
    const name = cleanOutfitName(outfitName);
    if (!name) {
      setError("Give this outfit a name.");
      return;
    }
    setOutfitBusy(true);
    setError("");
    try {
      const saved = await saveOutfit(supabase, userId, { name, items: [currentRef] });
      setOutfits((prev) => [saved, ...prev]);
      showToast(`Outfit "${saved.name}" created`);
      onClose();
    } catch (e: any) {
      setError(e?.message || "Could not create that outfit.");
    } finally {
      setOutfitBusy(false);
    }
  };

  const runFitCheck = async () => {
    if (!userId || !profile || !profile.consentAt) return;
    setAiBusy(true);
    setAiError("");
    setAiText("");
    try {
      const res = await fetch("/api/fit/check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: product.id, variantId: chosenVariant?.id ?? null }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setAiError(data?.error || "The AI fit check is busy. Try again in a moment.");
        return;
      }
      setAiText(typeof data?.text === "string" ? data.text : "");
    } catch {
      setAiError("Could not reach the AI fit check. Check your connection and try again.");
    } finally {
      setAiBusy(false);
    }
  };

  const sheetClass = expanded
    ? "bg-[#101012] text-white h-[95dvh] max-h-[960px] md:h-[88dvh] md:max-h-[860px]"
    : "bg-[#101012] text-white h-[86dvh] max-h-[860px] md:h-auto md:max-h-[90dvh]";
  const desktopClass = expanded
    ? "md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[760px] md:max-h-[88dvh]"
    : "md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[470px] md:max-h-[90dvh]";

  return (
    <BottomSheet
      onClose={onClose}
      className={sheetClass}
      desktopClass={desktopClass}
      expand={{
        expanded,
        onExpand: () => setExpanded(true),
        onCollapse: () => {
          setExpanded(false);
          setTab("options");
        },
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div data-sheet-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="relative bg-[radial-gradient(circle_at_50%_42%,#35363c_0%,#151518_52%,#0b0b0d_100%)] px-4 pb-3 pt-2">
            <div className="flex items-center justify-between">
              <button type="button" onClick={onClose} aria-label="Close product options" className="grid h-11 w-11 place-items-center rounded-full bg-black/45 text-white press">
                <span className="text-xl leading-none" aria-hidden>×</span>
              </button>
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="h-11 rounded-full bg-white px-4 text-sm font-extrabold text-black press"
                aria-label={expanded ? "Collapse tray" : "Expand tray to fullscreen"}
              >
                {expanded ? "Collapse" : "Expand"}
              </button>
            </div>
            <div className="relative mx-auto mt-1 flex h-[190px] w-full max-w-[320px] items-center justify-center">
              <FitMannequin
                items={[{ productId: product.id, title: product.title, category: product.category, variantName: chosenVariant?.name }]}
                tone={tone}
                className="h-full w-full"
              />
              <div className="absolute right-0 top-1/2 flex -translate-y-1/2 flex-col gap-2.5">
                {MANNEQUIN_TONES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-label={`Mannequin tone ${t}`}
                    aria-pressed={tone === t}
                    onClick={() => setTone(t)}
                    className={`h-8 w-8 rounded-full border-2 ${tone === t ? "border-white ring-2 ring-white/60" : "border-white/45"}`}
                    style={{ backgroundColor: t }}
                  />
                ))}
              </div>
              {image && (
                <img src={image} alt="" className="absolute bottom-1 left-0 h-14 w-14 rounded-xl border border-white/20 object-cover shadow-lg" />
              )}
            </div>
            <div className="mt-1 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold">{product.title}</p>
                <p className="text-xs text-white/60">{store?.name || "Parrel store"}</p>
              </div>
              <p className="shrink-0 text-base font-extrabold">{formatPrice(price)}</p>
            </div>
            <div role="tablist" aria-label="Product and fit check" className="mt-3 inline-flex rounded-full bg-white/10 p-1">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "options"}
                onClick={() => setTab("options")}
                className={`h-10 rounded-full px-4 text-[13px] font-extrabold press ${tab === "options" ? "bg-white text-black" : "text-white/75"}`}
              >
                Product options
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "fit"}
                onClick={() => {
                  setTab("fit");
                  setExpanded(true);
                }}
                className={`h-10 rounded-full px-4 text-[13px] font-extrabold press ${tab === "fit" ? "bg-white text-black" : "text-white/75"}`}
              >
                Fit check
              </button>
            </div>
          </div>

          <div className="space-y-4 px-4 pb-5 pt-1">
            {tab === "options" ? (
              <>
                {hasVariants && (
                  <section>
                    <div className="mb-2 flex items-center justify-between">
                      <h2 className="text-[13px] font-extrabold">Choose an option</h2>
                      {chosenVariant && (
                        <span className="text-xs text-white/60">
                          {(chosenVariant.stock ?? 0) > 0 && (chosenVariant.stock ?? 0) <= 5 ? `Only ${chosenVariant.stock} left` : chosenVariant.name}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {variants.map((v: any) => {
                        const active = chosenVariant?.id === v.id;
                        const out = (v.stock ?? 0) <= 0;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => chooseVariant(v)}
                            aria-pressed={active}
                            className={`flex min-h-[44px] items-center gap-2 rounded-2xl border px-3 text-left text-[13px] font-bold press ${
                              active ? "border-white bg-white text-black" : "border-white/15 bg-white/5 text-white"
                            } ${out ? "opacity-45" : ""}`}
                          >
                            {v.image_url && <img src={v.image_url} alt="" className="h-8 w-8 rounded-lg object-cover" />}
                            <span>
                              {v.name}
                              {out && <span className="ml-1 text-[11px] font-semibold">Sold out</span>}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}
                <section className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-3">
                  <span className="text-sm font-bold">Quantity</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease quantity" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-lg font-bold press disabled:opacity-35">
                      −
                    </button>
                    <span className="w-8 text-center text-base font-extrabold" aria-live="polite">{qty}</span>
                    <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} aria-label="Increase quantity" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-lg font-bold press disabled:opacity-35">
                      +
                    </button>
                  </div>
                </section>
                {away && <p className="rounded-2xl bg-amber-500/15 p-3 text-[13px] font-semibold text-amber-200">This store is on a break, so this item cannot be bought right now. You can still add it to an outfit.</p>}
                {hasVariants && !chosenVariant && <p className="text-[13px] text-white/70">Choose an option to continue.</p>}
              </>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <h2 className="text-base font-extrabold">Your fit check</h2>
                  {profileLoading ? (
                    <div className="mt-3 space-y-2" aria-label="Loading your fit profile">
                      <div className="h-4 w-2/3 animate-pulse rounded-full bg-white/10" />
                      <div className="h-4 w-1/2 animate-pulse rounded-full bg-white/10" />
                    </div>
                  ) : !userId ? (
                    <div className="mt-2 space-y-3 text-[13px] text-white/75">
                      <p>Sign in to save your measurements and get size recommendations.</p>
                      <a href={signedInUrl} className="inline-flex h-11 items-center rounded-full bg-white px-4 font-extrabold text-black press">
                        Sign in
                      </a>
                    </div>
                  ) : !profile || !Object.keys(profile.measurements).length ? (
                    <div className="mt-2 space-y-3 text-[13px] text-white/75">
                      <p>Add your body measurements once and Parrel Fit will recommend sizes from each store&apos;s size chart.</p>
                      <a href="/profile/edit#measurement-profile" className="inline-flex h-11 items-center rounded-full bg-white px-4 font-extrabold text-black press">
                        Add measurement profile
                      </a>
                    </div>
                  ) : (
                    <div className="mt-3 space-y-3">
                      {recommendation ? (
                        <div className="rounded-2xl bg-white p-3 text-black">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-[11px] font-extrabold uppercase tracking-wide text-black/50">Recommended size</p>
                              <p className="text-2xl font-black">{recommendation.size}</p>
                            </div>
                            <span className="rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-extrabold">{recommendation.confidence === "good" ? "Good match" : "Approximate"}</span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-black/65">{recommendation.reason}</p>
                        </div>
                      ) : (
                        <p className="rounded-2xl bg-white/5 p-3 text-[13px] text-white/70">
                          This store&apos;s chart does not have measurements to compare. Check the size guide below or ask the AI fit check for general advice.
                        </p>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/65">
                        <span>{profile.measurements.height ? `${Math.round(profile.measurements.height)} cm` : ""} {profile.measurements.weight ? `· ${Math.round(profile.measurements.weight)} kg` : ""}</span>
                        <a href="/profile/edit#measurement-profile" className="inline-flex h-11 items-center font-extrabold text-white underline underline-offset-4">
                          Edit measurements
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {userId && profile && profile.consentAt && (
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <h2 className="text-sm font-extrabold">Optional AI fit check</h2>
                    <p className="mt-1 text-xs leading-relaxed text-white/60">
                      Uses your saved measurements and this product&apos;s size chart to suggest how it may fit. It is guidance only.
                    </p>
                    <button
                      type="button"
                      onClick={runFitCheck}
                      disabled={aiBusy || !Object.keys(profile.measurements).length}
                      className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-full bg-white px-4 text-sm font-extrabold text-black press disabled:opacity-45"
                    >
                      {aiBusy ? "Checking fit…" : aiText ? "Run fit check again" : "Check fit with AI"}
                    </button>
                    {aiError && <p role="alert" className="mt-2 text-xs font-semibold text-red-300">{aiError}</p>}
                    {aiText && (
                      <div className="mt-3 rounded-2xl bg-black/30 p-3 text-[13px] leading-relaxed text-white/90">
                        <p className="whitespace-pre-line">{aiText}</p>
                        <p className="mt-2 text-[11px] text-white/45">AI advice can be wrong. Always check the store size chart before buying.</p>
                      </div>
                    )}
                  </div>
                )}

                {product.size_guide && (
                  <details className="rounded-2xl border border-white/10 bg-white/5 p-3">
                    <summary className="cursor-pointer text-sm font-extrabold">Store size chart</summary>
                    <div className="mt-2 space-y-1.5 text-xs text-white/70">
                      {String(product.size_guide)
                        .split("|")
                        .map((row) => row.trim())
                        .filter(Boolean)
                        .map((row, i) => <p key={i}>{row}</p>)}
                    </div>
                  </details>
                )}
              </div>
            )}

            {outfitPanel !== "none" && (
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3">
                {outfitPanel === "list" ? (
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-extrabold">Add to an outfit</h2>
                      <button type="button" onClick={() => setOutfitPanel("none")} className="h-10 px-2 text-xs font-bold text-white/65 press">
                        Close
                      </button>
                    </div>
                    {outfits.length ? (
                      <div className="mt-2 space-y-2">
                        {outfits.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            disabled={outfitBusy}
                            onClick={() => addToExistingOutfit(o)}
                            className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl bg-white/10 px-3 text-left text-sm font-bold press disabled:opacity-50"
                          >
                            <span className="min-w-0 truncate">{o.name}</span>
                            <span className="shrink-0 text-xs text-white/60">{o.items.length} item{o.items.length === 1 ? "" : "s"}</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-white/65">No outfits yet. Use Create new outfit below.</p>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-extrabold">Create new outfit</h2>
                      <button type="button" onClick={() => setOutfitPanel("none")} className="h-10 px-2 text-xs font-bold text-white/65 press">
                        Close
                      </button>
                    </div>
                    <label className="mt-2 block text-xs font-semibold text-white/70" htmlFor="fit-tray-outfit-name">
                      Outfit name
                    </label>
                    <input
                      id="fit-tray-outfit-name"
                      value={outfitName}
                      onChange={(e) => setOutfitName(e.target.value.slice(0, 80))}
                      maxLength={80}
                      placeholder="Weekend look"
                      className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-black/25 px-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-white/60"
                    />
                    <button
                      type="button"
                      disabled={outfitBusy || !outfitName.trim()}
                      onClick={createOutfit}
                      className="mt-2 h-11 w-full rounded-full bg-white text-sm font-extrabold text-black press disabled:opacity-45"
                    >
                      {outfitBusy ? "Saving…" : "Create outfit with this item"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-2xl bg-red-500/15 p-3 text-[13px] font-semibold text-red-200">
                {error}
                {!userId && (
                  <>
                    {" "}
                    <a href={signedInUrl} className="underline">Sign in</a>
                  </>
                )}
              </div>
            )}
            {outfitPanel === "none" && error && !userId && (
              <div className="text-right text-xs">
                <a href={signedInUrl} className="font-bold text-white underline">Sign in</a>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 space-y-2 border-t border-white/10 bg-[#101012] px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!canBuy}
              className={`min-h-[48px] rounded-full px-3 text-sm font-extrabold press disabled:opacity-40 ${mode === "cart" ? "bg-white text-black" : "bg-white/15 text-white"}`}
            >
              {canBuy ? "Add to cart" : away ? "Store on break" : "Sold out"}
            </button>
            <button
              type="button"
              onClick={handleBuy}
              disabled={!canBuy}
              className={`min-h-[48px] rounded-full px-3 text-sm font-extrabold press disabled:opacity-40 ${mode === "buy" ? "bg-white text-black" : "bg-white/15 text-white"}`}
            >
              Buy now
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={openOutfitList}
              disabled={!canBuy || (hasVariants && !chosenVariant)}
              className="min-h-[44px] rounded-full border border-white/20 bg-transparent px-3 text-[13px] font-extrabold text-white press disabled:opacity-40"
            >
              Add to outfit
            </button>
            <button
              type="button"
              onClick={openCreateOutfit}
              disabled={!canBuy || (hasVariants && !chosenVariant)}
              className="min-h-[44px] rounded-full border border-white/20 bg-transparent px-3 text-[13px] font-extrabold text-white press disabled:opacity-40"
            >
              Create new outfit
            </button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
