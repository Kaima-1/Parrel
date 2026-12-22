"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BottomSheet from "@/components/ui/BottomSheet";
import { SettingsShell } from "@/components/ui/Surface";
import FitMannequin from "@/features/shop/FitMannequin";
import { addToLocalCart, readCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { writeJson } from "@/lib/storage";
import { getAuthUser, loginUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { confirmAsk } from "@/lib/confirm";
import { showToast } from "@/lib/toast";
import {
  addOutfitToCart,
  buildProductInput,
  cleanRefs,
  defaultRefForItem,
  deleteOutfit,
  isPurchasedRef,
  isVariantSoldOut,
  loadOutfits,
  loadWardrobe,
  MANNEQUIN_TONES,
  refKey,
  resolveVariant,
  saveOutfit,
  type FitRef,
  type Outfit,
  type WardrobeItem,
  type WardrobeVariant,
} from "@/lib/fit";

interface ReviewLine {
  key: string;
  ref: FitRef;
  item: WardrobeItem;
  variant: WardrobeVariant | null;
  soldOut: boolean;
  purchased: boolean;
}

const categoryLabel = (value: string | null) => {
  if (!value) return "Other";
  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
};

const priceForRef = (item: WardrobeItem, ref: FitRef) => resolveVariant(item, ref.variantId)?.price ?? item.price;

export default function OutfitStudio() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [loading, setLoading] = useState(true);
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [category, setCategory] = useState("all");
  const [refs, setRefs] = useState<FitRef[]>([]);
  const [history, setHistory] = useState<FitRef[][]>([]);
  const [future, setFuture] = useState<FitRef[][]>([]);
  const [outfitId, setOutfitId] = useState<string | null>(null);
  const [outfitName, setOutfitName] = useState("My outfit");
  const [tone, setTone] = useState(MANNEQUIN_TONES[1]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<{ mode: "cart" | "buy"; lines: ReviewLine[]; checked: Record<string, boolean> } | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);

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
      const [wardrobeItems, savedOutfits] = await Promise.all([loadWardrobe(supabase, user.id), loadOutfits(supabase, user.id)]);
      if (!active) return;
      setWardrobe(wardrobeItems);
      setOutfits(savedOutfits);
      setLoading(false);
    })().catch(() => {
      if (!active) return;
      setError("Could not load your wardrobe. Check your connection and try again.");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [supabase]);

  const byId = useMemo(() => new Map(wardrobe.map((item) => [item.productId, item])), [wardrobe]);
  const categories = useMemo(() => {
    const seen = new Set<string>();
    for (const item of wardrobe) if (item.category) seen.add(item.category);
    return ["all", ...Array.from(seen).sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b)))];
  }, [wardrobe]);
  const filteredWardrobe = useMemo(
    () => (category === "all" ? wardrobe : wardrobe.filter((item) => (item.category || "other") === category)),
    [wardrobe, category],
  );

  const mannequinItems = useMemo(
    () =>
      refs.map((ref) => {
        const item = byId.get(ref.productId);
        const variant = resolveVariant(item, ref.variantId);
        return { productId: ref.productId, title: item?.title || "Item", category: item?.category, variantName: variant?.name };
      }),
    [refs, byId],
  );

  const commitRefs = (next: FitRef[]) => {
    setHistory((h) => [...h.slice(-19), refs]);
    setFuture([]);
    setRefs(cleanRefs(next));
    setError("");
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

  const selectedForProduct = (productId: string) => refs.find((r) => r.productId === productId);

  const toggleItem = (item: WardrobeItem) => {
    const existing = selectedForProduct(item.productId);
    if (existing) {
      commitRefs(refs.filter((r) => !(r.productId === item.productId && r.variantId === existing.variantId)));
      return;
    }
    const ref = defaultRefForItem(item);
    if (isVariantSoldOut(item, ref.variantId)) return;
    commitRefs([...refs, ref]);
  };

  const removeRef = (ref: FitRef) => {
    commitRefs(refs.filter((r) => refKey(r.productId, r.variantId) !== refKey(ref.productId, ref.variantId)));
  };

  const setRefVariant = (ref: FitRef, variantId: string) => {
    const next = refs.map((r) => (r.productId === ref.productId ? { ...r, variantId } : r));
    commitRefs(next);
  };

  const newOutfit = () => {
    setHistory((h) => (refs.length ? [...h, refs] : h));
    setRefs([]);
    setFuture([]);
    setOutfitId(null);
    setOutfitName("My outfit");
    setError("");
  };

  const loadSavedOutfit = (outfit: Outfit) => {
    setOutfitId(outfit.id);
    setOutfitName(outfit.name);
    setRefs(cleanRefs(outfit.items));
    setHistory([]);
    setFuture([]);
    setError("");
    // Scroll to the top stage on phones so the mannequin is visible.
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveOutfit = async () => {
    if (!userId) return;
    if (!refs.length) {
      setError("Add at least one item to save an outfit.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await saveOutfit(supabase, userId, { id: outfitId, name: outfitName || "My outfit", items: refs });
      setOutfits((prev) => [saved, ...prev.filter((o) => o.id !== saved.id)]);
      setOutfitId(saved.id);
      setOutfitName(saved.name);
      showToast("Outfit saved");
    } catch (e: any) {
      setError(e?.message || "Could not save this outfit. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOutfit = async (outfit: Outfit) => {
    if (!userId) return;
    const ok = await confirmAsk({
      title: `Delete "${outfit.name}"?`,
      body: "This removes the saved outfit. Products stay in your wardrobe.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteOutfit(supabase, userId, outfit.id);
      setOutfits((prev) => prev.filter((o) => o.id !== outfit.id));
      if (outfitId === outfit.id) setOutfitId(null);
      showToast("Outfit deleted");
    } catch (e: any) {
      setError(e?.message || "Could not delete that outfit.");
    }
  };

  const buildReviewLines = (): ReviewLine[] => {
    const lines: ReviewLine[] = [];
    for (const ref of refs) {
      const item = byId.get(ref.productId);
      if (!item) continue;
      const variant = resolveVariant(item, ref.variantId);
      const key = refKey(ref.productId, ref.variantId);
      if (lines.some((l) => l.key === key)) continue;
      lines.push({
        key,
        ref,
        item,
        variant,
        soldOut: isVariantSoldOut(item, ref.variantId),
        purchased: isPurchasedRef(item, ref.variantId),
      });
    }
    return lines;
  };

  const openReview = (mode: "cart" | "buy") => {
    if (!refs.length) {
      setError("Add at least one item first.");
      return;
    }
    const lines = buildReviewLines();
    if (!lines.length) {
      setError("No wardrobe items match this outfit anymore. Remove and add items again.");
      return;
    }
    const checked: Record<string, boolean> = {};
    for (const line of lines) checked[line.key] = !line.soldOut && !line.purchased;
    setError("");
    setReview({ mode, lines, checked });
  };

  const setAllReview = (predicate: (line: ReviewLine) => boolean) => {
    setReview((prev) => {
      if (!prev) return prev;
      const checked: Record<string, boolean> = {};
      for (const line of prev.lines) checked[line.key] = !line.soldOut && predicate(line);
      return { ...prev, checked };
    });
  };

  const confirmReview = () => {
    if (!review) return;
    const chosen = review.lines.filter((line) => !line.soldOut && review.checked[line.key]);
    if (!chosen.length) return;
    setReviewBusy(true);
    setError("");
    try {
      const items = chosen.map((line) => ({ ...buildProductInput(line.item, line.ref.variantId), quantity: 1 }));
      if (review.mode === "cart") {
        addOutfitToCart({ id: outfitId, name: outfitName || "My outfit", items });
        setReview(null);
        showToast("Outfit added to cart");
        return;
      }
      const lineIds: string[] = [];
      for (const item of items) {
        lineIds.push(addToLocalCart({ ...item, silent: true }));
      }
      const cart = readCart();
      const chosenLines = cart.filter((l) => lineIds.includes(l.cartItemId));
      writeJson("local", "checkout_items", chosenLines);
      setReview(null);
      router.push("/checkout");
    } catch (e: any) {
      setError(e?.message || "Could not add this outfit to checkout.");
    } finally {
      setReviewBusy(false);
    }
  };

  if (signedOut) {
    return (
      <SettingsShell title="Outfits" sub="Build looks with your saved and purchased pieces" back="/profile" wide>
        <div className="ui-card mx-auto max-w-md p-6 text-center">
          <div className="mx-auto h-28 w-20 overflow-hidden rounded-2xl bg-[#151518]">
            <FitMannequin compact className="h-full w-full" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold">Sign in to use Outfit Studio</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Your saved products and purchases become your wardrobe when you are signed in.</p>
          <Link href={loginUrl("/profile/outfits")} className="ui-btn mt-4 inline-flex h-11 items-center px-5 text-sm">
            Sign in
          </Link>
        </div>
      </SettingsShell>
    );
  }

  if (loading) {
    return (
      <SettingsShell title="Outfits" sub="Build looks with your saved and purchased pieces" back="/profile" wide>
        <div className="mx-auto max-w-5xl space-y-4" aria-label="Loading outfit studio">
          <div className="h-[340px] animate-pulse rounded-3xl bg-[#151518]/90" />
          <div className="h-12 w-2/3 animate-pulse rounded-full bg-black/5 dark:bg-white/10" />
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 md:gap-3">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-[22px] bg-black/5 dark:bg-white/10" />
            ))}
          </div>
        </div>
      </SettingsShell>
    );
  }

  const reviewChosen = review ? review.lines.filter((line) => !line.soldOut && review.checked[line.key]) : [];
  const reviewTotal = reviewChosen.reduce((sum, line) => sum + (line.variant?.price ?? line.item.price), 0);
  const soldOutCount = review?.lines.filter((l) => l.soldOut).length ?? 0;
  const purchasedCount = review?.lines.filter((l) => l.purchased && !l.soldOut).length ?? 0;

  return (
    <SettingsShell title="Outfits" sub="Build looks with your saved and purchased pieces" back="/profile" wide>
      <div className="mx-auto max-w-5xl space-y-4 pb-24 md:pb-8">
        <section className="overflow-hidden rounded-3xl bg-[#151518] text-white shadow-lg">
          <div className="relative h-[330px] bg-[radial-gradient(circle_at_50%_42%,#3a3b42_0%,#17171a_55%,#0b0b0d_100%)] md:h-[400px]">
            <Link href="/profile" aria-label="Back to profile" className="absolute left-4 top-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-black/45 text-xl press">
              ×
            </Link>
            <button
              type="button"
              onClick={handleSaveOutfit}
              disabled={saving || !refs.length}
              className="absolute right-4 top-4 z-10 h-11 rounded-full bg-white px-5 text-sm font-extrabold text-black press disabled:opacity-45"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <div className="absolute right-4 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2">
              {MANNEQUIN_TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  aria-label={`Mannequin tone ${t}`}
                  aria-pressed={tone === t}
                  className={`h-8 w-8 rounded-full border-2 ${tone === t ? "border-white ring-2 ring-white/60" : "border-white/40"}`}
                  style={{ backgroundColor: t }}
                />
              ))}
            </div>
            <div className="absolute inset-x-8 bottom-12 top-10 flex items-center justify-center">
              <FitMannequin items={mannequinItems} tone={tone} className="h-full w-full" />
            </div>
            <div className="absolute bottom-4 left-4 z-10 flex gap-2">
              <button type="button" onClick={undo} disabled={!history.length} aria-label="Undo" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-lg press disabled:opacity-35">
                ↶
              </button>
              <button type="button" onClick={redo} disabled={!future.length} aria-label="Redo" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-lg press disabled:opacity-35">
                ↷
              </button>
            </div>
            <div className="absolute bottom-4 right-4 z-10 rounded-full bg-black/40 px-3 py-1.5 text-[11px] font-bold text-white/80">
              {refs.length} item{refs.length === 1 ? "" : "s"} on mannequin
            </div>
          </div>

          <div className="space-y-3 border-t border-white/10 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="studio-outfit-name" className="sr-only">Outfit name</label>
              <input
                id="studio-outfit-name"
                value={outfitName}
                onChange={(e) => setOutfitName(e.target.value.slice(0, 80))}
                maxLength={80}
                placeholder="Outfit name"
                className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 text-sm font-bold text-white outline-none placeholder:text-white/35 focus:border-white/60"
              />
              <button type="button" onClick={handleSaveOutfit} disabled={saving || !refs.length} className="h-11 rounded-full bg-white px-4 text-[13px] font-extrabold text-black press disabled:opacity-45">
                {outfitId ? "Update outfit" : "Save outfit"}
              </button>
              <button type="button" onClick={newOutfit} disabled={!refs.length && !outfitId} className="h-11 rounded-full border border-white/20 px-4 text-[13px] font-extrabold text-white press disabled:opacity-40">
                New
              </button>
            </div>

            {refs.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Items on the mannequin">
                {refs.map((ref) => {
                  const item = byId.get(ref.productId);
                  if (!item) return null;
                  const variant = resolveVariant(item, ref.variantId);
                  const soldOut = isVariantSoldOut(item, ref.variantId);
                  return (
                    <div key={refKey(ref.productId, ref.variantId)} className="w-[176px] shrink-0 rounded-2xl border border-white/10 bg-white/5 p-2">
                      <div className="flex items-start gap-2">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-black/30">
                          {item.image ? <img src={variant?.imageUrl || item.image} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-xs font-bold text-white/40">{item.title.charAt(0)}</div>}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-bold">{item.title}</p>
                          <p className="text-[11px] text-white/55">{formatPrice(variant?.price ?? item.price)}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {soldOut && <span className="rounded-full bg-red-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-red-200">Sold out</span>}
                            {isPurchasedRef(item, ref.variantId) && <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-extrabold text-white/85">Purchased</span>}
                          </div>
                        </div>
                        <button type="button" onClick={() => removeRef(ref)} aria-label={`Remove ${item.title} from outfit`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-black/25 text-base press">
                          ×
                        </button>
                      </div>
                      {item.variants.length > 1 && (
                        <select
                          aria-label={`Option for ${item.title}`}
                          value={ref.variantId ?? ""}
                          onChange={(e) => setRefVariant(ref, e.target.value)}
                          className="mt-2 h-10 w-full rounded-lg border border-white/15 bg-[#1c1c20] px-2 text-[12px] font-semibold text-white"
                        >
                          {item.variants.map((v) => (
                            <option key={v.id} value={v.id} disabled={v.stock <= 0}>
                              {v.name}{v.stock <= 0 ? " — sold out" : ""}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {error && !review && (
          <p role="alert" className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-500">
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => openReview("cart")} disabled={!refs.length} className="ui-btn h-12 text-sm disabled:opacity-45">
            Add outfit to cart
          </button>
          <button type="button" onClick={() => openReview("buy")} disabled={!refs.length} className="h-12 rounded-full border border-[var(--app-text)] px-4 text-sm font-extrabold press disabled:opacity-45">
            Buy outfit now
          </button>
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          You can choose exactly which pieces to include or exclude at checkout, including already-purchased items and sold-out pieces.
        </p>

        {outfits.length > 0 && (
          <section>
            <h2 className="mb-2 text-[15px] font-extrabold">Saved outfits</h2>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {outfits.map((outfit) => (
                <div key={outfit.id} className={`flex shrink-0 items-center rounded-2xl border bg-[var(--app-bg)] ${outfitId === outfit.id ? "border-[var(--accent)]" : "border-black/10 dark:border-white/15"}`}>
                  <button type="button" onClick={() => loadSavedOutfit(outfit)} className="min-h-[48px] px-3 text-left press">
                    <span className="block max-w-[150px] truncate text-[13px] font-bold">{outfit.name}</span>
                    <span className="block text-[11px] text-gray-500 dark:text-gray-400">{outfit.items.length} item{outfit.items.length === 1 ? "" : "s"}</span>
                  </button>
                  <button type="button" onClick={() => handleDeleteOutfit(outfit)} aria-label={`Delete ${outfit.name}`} className="grid h-11 w-11 place-items-center rounded-full text-gray-500 press">
                    ×
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <section>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-extrabold">Your wardrobe</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Saved items and purchases across categories. Tap to add or remove from the mannequin.</p>
            </div>
          </div>
          {wardrobe.length === 0 ? (
            <div className="ui-card p-6 text-center">
              <p className="text-sm font-bold">Nothing in your wardrobe yet</p>
              <p className="mt-1 text-[13px] text-gray-500 dark:text-gray-400">Save products while browsing or buy something and it will appear here automatically.</p>
              <Link href="/explore" className="ui-btn mt-4 inline-flex h-11 items-center px-5 text-sm">
                Browse products
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter wardrobe by category">
                {categories.map((cat) => {
                  const active = category === cat;
                  const count = cat === "all" ? wardrobe.length : wardrobe.filter((i) => (i.category || "other") === cat).length;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      aria-pressed={active}
                      className={`min-h-[44px] shrink-0 rounded-full border px-3.5 text-[13px] font-bold press ${
                        active ? "border-[var(--app-text)] bg-[var(--app-text)] text-[var(--app-bg)]" : "border-black/10 bg-[var(--app-bg)] dark:border-white/15"
                      }`}
                    >
                      {cat === "all" ? "All" : categoryLabel(cat)} <span className="opacity-60">{count}</span>
                    </button>
                  );
                })}
              </div>

              {filteredWardrobe.length === 0 ? (
                <div className="ui-card p-5 text-sm text-gray-500 dark:text-gray-400">No saved items in this category yet.</div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 md:gap-3">
                  {filteredWardrobe.map((item) => {
                    const selected = !!selectedForProduct(item.productId);
                    const allSoldOut = isVariantSoldOut(item, null);
                    const firstAvailable = item.variants.find((v) => v.stock > 0) ?? null;
                    const itemPrice = firstAvailable?.price ?? item.price;
                    return (
                      <button
                        key={item.productId}
                        type="button"
                        onClick={() => toggleItem(item)}
                        disabled={allSoldOut && !selected}
                        aria-pressed={selected}
                        aria-label={`${selected ? "Remove" : "Add"} ${item.title} ${selected ? "from" : "to"} outfit`}
                        title={item.title}
                        className={`group relative aspect-square w-full overflow-hidden rounded-[22px] border bg-[var(--inset-bg)] text-left press disabled:cursor-not-allowed ${
                          selected
                            ? "border-[var(--accent)] ring-2 ring-[var(--accent)]"
                            : "border-[var(--card-edge)]"
                        } ${allSoldOut && !selected ? "opacity-60" : ""}`}
                      >
                        {(item.image || firstAvailable?.imageUrl) ? (
                          <img src={firstAvailable?.imageUrl || item.image || ""} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]" />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-2xl font-black text-gray-400">{item.title.charAt(0)}</div>
                        )}
                        {allSoldOut && (
                          <span className="absolute left-2 top-2 rounded-full bg-red-600 px-2 py-1 text-[9.5px] font-extrabold text-white shadow-sm">
                            Sold out
                          </span>
                        )}
                        {selected && (
                          <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-[var(--accent)] text-[12px] font-black text-white shadow-sm">
                            ✓
                          </span>
                        )}
                        <div className="absolute bottom-2 right-2 flex max-w-[calc(100%-16px)] items-center justify-end gap-1.5">
                          {item.purchased && (
                            <span className="shrink-0 rounded-full border border-[var(--card-edge)] bg-[var(--app-bg)]/90 px-1.5 py-1 text-[9px] font-extrabold leading-none text-[var(--app-text)] shadow-sm backdrop-blur">
                              Purchased
                            </span>
                          )}
                          <span className="shrink-0 rounded-full bg-black/75 px-2 py-1 text-[10px] font-extrabold leading-none text-white shadow-sm backdrop-blur">
                            {formatPrice(itemPrice)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {review && (
        <BottomSheet
          onClose={() => {
            if (!reviewBusy) setReview(null);
          }}
          className="bg-[var(--app-bg)] text-[var(--app-text)] h-[84dvh] max-h-[820px] md:h-auto md:max-h-[86dvh]"
          desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[500px] md:max-h-[86dvh]"
        >
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-black/10 px-4 py-3 dark:border-white/10">
              <div className="min-w-0">
                <h2 className="truncate text-base font-extrabold">{review.mode === "cart" ? "Add outfit to cart" : "Buy this outfit"}</h2>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">{outfitName || "My outfit"} · choose what to include</p>
              </div>
              <button type="button" onClick={() => setReview(null)} disabled={reviewBusy} aria-label="Close outfit checkout" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-black/5 text-xl press dark:bg-white/10">
                ×
              </button>
            </div>

            <div data-sheet-scroll className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3">
              {(soldOutCount > 0 || purchasedCount > 0) && (
                <div className="space-y-1 rounded-2xl bg-black/[0.04] p-3 text-[12px] dark:bg-white/5">
                  {soldOutCount > 0 && <p className="font-semibold text-red-500">{soldOutCount} sold-out item{soldOutCount === 1 ? "" : "s"} excluded from checkout.</p>}
                  {purchasedCount > 0 && <p className="font-semibold text-gray-600 dark:text-gray-300">{purchasedCount} already purchased item{purchasedCount === 1 ? "" : "s"} left out by default. Tick to buy again.</p>}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setAllReview(() => true)} className="h-11 rounded-full border border-black/15 px-3 text-[12px] font-bold press dark:border-white/20">
                  Select all available
                </button>
                <button type="button" onClick={() => setAllReview((line) => !line.purchased)} className="h-11 rounded-full border border-black/15 px-3 text-[12px] font-bold press dark:border-white/20">
                  Exclude purchased
                </button>
                <button type="button" onClick={() => setAllReview(() => false)} className="h-11 rounded-full border border-black/15 px-3 text-[12px] font-bold press dark:border-white/20">
                  Clear
                </button>
              </div>

              <div className="space-y-2">
                {review.lines.map((line) => {
                  const disabled = line.soldOut;
                  const ticked = !disabled && !!review.checked[line.key];
                  return (
                    <label
                      key={line.key}
                      className={`flex items-start gap-3 rounded-2xl border p-3 ${disabled ? "border-black/5 opacity-65 dark:border-white/10" : "border-black/10 dark:border-white/15"} ${ticked ? "bg-[var(--accent)]/[0.05]" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={ticked}
                        disabled={disabled}
                        onChange={(e) =>
                          setReview((prev) => (prev ? { ...prev, checked: { ...prev.checked, [line.key]: e.target.checked } } : prev))
                        }
                        className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]"
                        aria-label={`Include ${line.item.title} in ${review.mode === "cart" ? "cart" : "checkout"}`}
                      />
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-black/5 dark:bg-white/10">
                        {line.variant?.imageUrl || line.item.image ? (
                          <img src={line.variant?.imageUrl || line.item.image || ""} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-sm font-black text-gray-400">{line.item.title.charAt(0)}</div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[13px] font-bold leading-snug">{line.item.title}</p>
                        <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                          {line.variant?.name || "Standard"} · {formatPrice(line.variant?.price ?? line.item.price)}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {line.soldOut && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-extrabold text-red-600 dark:text-red-300">Sold out</span>}
                          {line.purchased && <span className="rounded-full bg-black/10 px-2 py-0.5 text-[10px] font-extrabold dark:bg-white/15">Already purchased, buy again?</span>}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
              {error && (
                <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-[13px] font-semibold text-red-500">
                  {error}
                </p>
              )}
            </div>

            <div className="shrink-0 space-y-2 border-t border-black/10 bg-[var(--app-bg)] px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-3 dark:border-white/10">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-gray-600 dark:text-gray-300">
                  {reviewChosen.length} item{reviewChosen.length === 1 ? "" : "s"} selected
                  {soldOutCount > 0 ? ` · ${soldOutCount} sold out excluded` : ""}
                </span>
                <span className="text-base font-extrabold">{formatPrice(reviewTotal)}</span>
              </div>
              <button type="button" onClick={confirmReview} disabled={reviewBusy || !reviewChosen.length} className="ui-btn h-12 w-full text-sm disabled:opacity-45">
                {reviewBusy ? "Please wait…" : review.mode === "cart" ? `Add ${reviewChosen.length || ""} item${reviewChosen.length === 1 ? "" : "s"} to cart` : `Buy ${reviewChosen.length || ""} item${reviewChosen.length === 1 ? "" : "s"} now`}
              </button>
            </div>
          </div>
        </BottomSheet>
      )}
    </SettingsShell>
  );
}
