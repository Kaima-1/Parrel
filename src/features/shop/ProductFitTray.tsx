import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import BottomSheet from "@/components/ui/BottomSheet";
import Avatar3D from "@/features/shop/Avatar3D";
import { addToLocalCart, readCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { writeJson } from "@/lib/storage";
import { getAuthUser, loginUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import {
  cleanRefs,
  DEFAULT_MANNEQUIN_TONE,
  loadFitProfile,
  loadOutfits,
  recommendSize,
  refKey,
  saveOutfit,
  type FitProfile,
  type FitRef,
  type Outfit,
} from "@/lib/fit";

type TrayTab = "options" | "fit";

const TABS: { key: TrayTab; label: string }[] = [
  { key: "options", label: "Product options" },
  { key: "fit", label: "Fit check" },
];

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
  mode: "cart" | "buy" | "fit";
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
  const [tab, setTab] = useState<TrayTab>(mode === "fit" ? "fit" : "options");
  const [fitMode, setFitMode] = useState<"fit" | "ai">("fit");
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
  const variantName = chosenVariant?.name || "Standard";
  const hasMeasurements = !!profile && Object.keys(profile.measurements).length > 0;
  const canUseAi = !!userId && !!profile?.consentAt && hasMeasurements;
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

  const switchTab = (next: TrayTab) => {
    setTab(next);
    setError("");
    if (next !== "fit") setOutfitPanel("none");
  };

  const selectFitMode = (next: "fit" | "ai") => {
    setFitMode(next);
    setError("");
    if (next !== "fit") setOutfitPanel("none");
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
      setError(away ? "This store is on a break." : "This option is sold out.");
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
      if (saved) {
        setOutfits((prev) => prev.map((o) => (o.id === outfit.id ? saved : o)));
        setOutfitPanel("none");
      }
    } catch (e) {
      setError("Could not update outfit.");
    } finally {
      setOutfitBusy(false);
    }
  };

  const createOutfit = async () => {
    if (!userId || !currentRef || !canBuy) return;
    setOutfitBusy(true);
    setError("");
    try {
      const saved = await saveOutfit(supabase, userId, { name: outfitName, items: [currentRef] });
      if (saved) {
        setOutfits((prev) => [...prev, saved]);
        setOutfitPanel("none");
      }
    } catch (e) {
      setError("Could not create outfit.");
    } finally {
      setOutfitBusy(false);
    }
  };

  const runFitCheck = async () => {
    if (!userId || !canBuy || !currentRef) return;
    setAiBusy(true);
    setAiError("");
    setAiText("");
    try {
      const res = await fetch("/api/fit/check", {
        method: "POST",
        body: JSON.stringify({ productId: currentRef.productId, variantId: currentRef.variantId }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setAiText(data.analysis);
    } catch (e) {
      setAiError("Could not reach the AI try-on. Check your connection and try again.");
    } finally {
      setAiBusy(false);
    }
  };

  const tall = tab !== "options";
  const sheetClass = tall
    ? "bg-[var(--app-bg)] text-[var(--app-text)] h-[92dvh] max-h-[920px] md:h-[86dvh] md:max-h-[840px]"
    : "bg-[var(--app-bg)] text-[var(--app-text)] h-[62dvh] min-h-[430px] max-h-[600px] md:h-[520px] md:max-h-[78dvh]";
  const desktopClass = tall
    ? "md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[580px] md:max-h-[86dvh]"
    : "md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[470px] md:max-h-[78dvh]";
  const mannequinItems = [{ productId: product.id, title: product.title, category: product.category, variantName: chosenVariant?.name }];

  return (
    <BottomSheet onClose={onClose} className={mode === "fit" ? `${sheetClass} !h-[100dvh] !max-h-[100dvh] md:!h-[92dvh]` : sheetClass} desktopClass={desktopClass}>
      <div className="absolute right-4 top-4 z-10">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product tray"
          className="grid h-10 w-10 place-items-center rounded-full bg-[var(--inset-bg)]/80 text-xl backdrop-blur-md press"
        >
          ×
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 px-4 pb-3 pt-6">
          <div className="flex items-start gap-3">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-[var(--card-edge)] bg-[var(--inset-bg)]">
              {image ? (
                <img src={image} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full w-full place-items-center text-lg font-black text-gray-400">{String(product.title || "P").charAt(0)}</div>
              )}
            </div>
            <div className="flex min-w-0 flex-col justify-center gap-1">
              <p className="text-sm font-extrabold tabular-nums">{formatPrice(price)}</p>
              <p className="text-[11px] font-bold text-gray-500">
                {chosenVariant ? chosenVariant.name : "Standard option"}
              </p>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-2 py-0.5 self-start">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                  <span className="text-[10px] font-extrabold uppercase text-red-600">Final 5h!</span>
              </div>
            </div>
          </div>
        </div>

        <div className="shrink-0 px-4 pb-3">
          <div role="tablist" aria-label="Product tray tabs" className="flex items-center gap-1 rounded-full border border-[var(--card-edge)] bg-[var(--inset-bg)] p-1">
            {(mode === "fit" ? [] : TABS.filter((t) => t.key !== "fit")).map((item) => {
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchTab(item.key)}
                  className={`h-11 flex-1 rounded-full text-[12.5px] font-extrabold press ${
                    active ? "bg-[var(--app-text)] text-[var(--app-bg)]" : "text-gray-600 dark:text-gray-300"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div data-sheet-scroll className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          {tab === "options" && (
            <div className="space-y-4">
              {hasVariants ? (
                <section>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h2 className="text-[13px] font-extrabold">Choose an option</h2>
                    {chosenVariant && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {(chosenVariant.stock ?? 0) > 0 && (chosenVariant.stock ?? 0) <= 5 ? `Only ${chosenVariant.stock} left` : `${variants.length} option${variants.length === 1 ? "" : "s"}`}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {variants.map((v: any) => {
                      const active = chosenVariant?.id === v.id;
                      const out = (v.stock ?? 0) <= 0;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => chooseVariant(v)}
                          aria-pressed={active}
                          className={`flex min-h-[52px] items-center gap-2 rounded-2xl border p-2 text-left text-[12.5px] font-bold press ${
                            active
                              ? "border-transparent bg-[var(--app-text)] text-[var(--app-bg)]"
                              : "border-[var(--card-edge)] bg-[var(--card-bg)] text-[var(--app-text)]"
                          } ${out && !active ? "opacity-55" : ""}`}
                        >
                          {v.image_url && <img src={v.image_url} alt="" className="h-9 w-9 shrink-0 rounded-xl object-cover" />}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate">{v.name}</span>
                            <span className={`block text-[10.5px] font-semibold ${active ? "opacity-65" : "text-gray-500 dark:text-gray-400"}`}>
                              {out ? "Sold out" : formatPrice(v.price ?? product.price)}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : (
                <p className="text-[13px] text-gray-500 dark:text-gray-400">This product has one standard option.</p>
              )}

              <section className="ui-inset flex items-center justify-between gap-3 p-3">
                <span className="text-sm font-bold">Quantity</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    disabled={qty <= 1}
                    aria-label="Decrease quantity"
                    className="grid h-11 w-11 place-items-center rounded-full border border-[var(--card-edge)] bg-[var(--card-bg)] text-lg font-bold press disabled:opacity-35"
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-base font-extrabold tabular-nums" aria-live="polite">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    disabled={qty >= maxQty}
                    aria-label="Increase quantity"
                    className="grid h-11 w-11 place-items-center rounded-full border border-[var(--card-edge)] bg-[var(--card-bg)] text-lg font-bold press disabled:opacity-35"
                  >
                    +
                  </button>
                </div>
              </section>

              {away && (
                <p className="rounded-2xl bg-amber-500/10 p-3 text-[13px] font-semibold text-amber-700 dark:text-amber-300">
                  This store is on a break, so this item cannot be bought right now.
                </p>
              )}
              {hasVariants && !chosenVariant && <p className="text-[13px] text-gray-500 dark:text-gray-400">Choose an option to continue.</p>}
            </div>
          )}

          {tab === "fit" && (
            <div className="space-y-4">
              <section className="overflow-hidden rounded-3xl border border-[var(--card-edge)] bg-[var(--inset-bg)]">
                <div className="flex h-[250px] items-center justify-center md:h-[290px]">
                  <Avatar3D items={mannequinItems} />
                </div>
              </section>

              <div role="tablist" aria-label="Fit tools" className="grid grid-cols-2 gap-2">
                {([
                  { key: "fit" as const, label: "Mannequin" },
                  { key: "ai" as const, label: "AI Try-on" },
                ]).map((item) => {
                  const active = fitMode === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => selectFitMode(item.key)}
                      className={`h-11 rounded-full border px-4 text-[13px] font-extrabold press ${
                        active
                          ? "border-transparent bg-[var(--app-text)] text-[var(--app-bg)]"
                          : "border-[var(--card-edge)] bg-[var(--card-bg)] text-[var(--app-text)]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {fitMode === "fit" ? (
                <>
                  <section className="ui-card-sm p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500 dark:text-gray-400">Recommended size</p>
                        {profileLoading ? (
                          <div className="mt-2 space-y-2" aria-label="Loading your fit profile">
                            <div className="h-8 w-16 animate-pulse rounded-lg bg-black/10 dark:bg-white/10" />
                            <div className="h-3 w-52 max-w-full animate-pulse rounded-full bg-black/5 dark:bg-white/10" />
                          </div>
                        ) : !userId ? (
                          <div className="mt-1 space-y-2.5">
                            <p className="text-[13px] leading-snug text-gray-600 dark:text-gray-300">Sign in to get a size recommendation from your measurements.</p>
                            <a href={signedInUrl} className="ui-btn inline-flex h-11 items-center rounded-full px-4 text-[13px] font-extrabold press">
                              Sign in
                            </a>
                          </div>
                        ) : !profile || !hasMeasurements ? (
                          <div className="mt-1 space-y-2.5">
                            <p className="text-[13px] leading-snug text-gray-600 dark:text-gray-300">Add your body measurements to get personalized size recommendations.</p>
                            <a href="/profile/edit" className="ui-btn inline-flex h-11 items-center rounded-full px-4 text-[13px] font-extrabold press">
                              Add measurements
                            </a>
                          </div>
                        ) : recommendation ? (
                          <>
                            <div className="mt-0.5 flex items-baseline gap-2">
                              <p className="text-3xl font-black leading-none">{recommendation.size}</p>
                              <span className="rounded-full bg-[var(--inset-bg)] px-2.5 py-1 text-[11px] font-extrabold">
                                {recommendation.confidence === "good" ? "Good match" : "Approximate"}
                              </span>
                            </div>
                            <p className="mt-2 text-xs leading-relaxed text-gray-600 dark:text-gray-300">{recommendation.reason}</p>
                          </>
                        ) : (
                          <p className="mt-1 text-[13px] leading-snug text-gray-600 dark:text-gray-300">
                            This product&apos;s size chart does not have measurements to compare yet.
                          </p>
                        )}
                      </div>
                    </div>
                    {userId && !profileLoading && profile && hasMeasurements && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--card-edge)] pt-3 text-xs text-gray-500 dark:text-gray-400">
                        <span>
                          {profile.measurements.height ? `${Math.round(profile.measurements.height)} cm` : ""}
                          {profile.measurements.height && profile.measurements.weight ? " · " : ""}
                          {profile.measurements.weight ? `${Math.round(profile.measurements.weight)} kg` : ""}
                        </span>
                        <a href="/profile/edit" className="inline-flex h-11 items-center text-xs font-extrabold text-[var(--app-text)] underline underline-offset-4">
                          Edit measurements
                        </a>
                      </div>
                    )}
                  </section>

                  <p className="text-center text-[12px] text-gray-500 dark:text-gray-400">
                    Preview uses your exact product option. Size advice is guidance only.
                  </p>

                  {outfitPanel !== "none" && (
                    <div className="ui-card-sm border border-[var(--card-edge)] bg-[var(--card-bg)] p-3">
                      {outfitPanel === "list" ? (
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="text-sm font-extrabold">Add to an outfit</h2>
                            <button type="button" onClick={() => setOutfitPanel("none")} className="h-10 px-2 text-xs font-bold text-gray-500 press dark:text-gray-400">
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
                                  className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border border-[var(--card-edge)] bg-[var(--inset-bg)] px-3 text-left text-sm font-bold press disabled:opacity-50"
                                >
                                  <span className="min-w-0 truncate">{o.name}</span>
                                  <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">{o.items.length} item{o.items.length === 1 ? "" : "s"}</span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">No outfits yet. Use Create new outfit below.</p>
                          )}
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="text-sm font-extrabold">Create new outfit</h2>
                            <button type="button" onClick={() => setOutfitPanel("none")} className="h-10 px-2 text-xs font-bold text-gray-500 press dark:text-gray-400">
                              Close
                            </button>
                          </div>
                          <label className="mt-2 block text-xs font-semibold text-gray-500 dark:text-gray-400" htmlFor="fit-tray-outfit-name">
                            Outfit name
                          </label>
                          <input
                            id="fit-tray-outfit-name"
                            value={outfitName}
                            onChange={(e) => setOutfitName(e.target.value.slice(0, 80))}
                            maxLength={80}
                            placeholder="Weekend look"
                            className="ui-field mt-1 h-11 w-full rounded-xl px-3 text-sm"
                          />
                          <button
                            type="button"
                            disabled={outfitBusy || !outfitName.trim()}
                            onClick={createOutfit}
                            className="ui-btn mt-2 h-11 w-full rounded-full text-sm font-extrabold press disabled:opacity-45"
                          >
                            {outfitBusy ? "Saving..." : "Create outfit with this item"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <section className="ui-card-sm p-4">
                  <h2 className="text-base font-extrabold">AI Try-on fit advice</h2>
                  <p className="mt-1 text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">
                    Optional AI review of how this option may fit using your saved measurements and this product&apos;s size chart.
                  </p>
                  <p className="mt-1 text-[11.5px] text-gray-500 dark:text-gray-400">Guidance only. Always check the product details before buying.</p>
                  {profileLoading ? (
                    <div className="mt-3 space-y-2" aria-label="Loading your fit profile">
                      <div className="h-11 w-full animate-pulse rounded-full bg-black/5 dark:bg-white/10" />
                      <div className="h-3 w-2/3 animate-pulse rounded-full bg-black/5 dark:bg-white/10" />
                    </div>
                  ) : !userId ? (
                    <div className="mt-3 space-y-2.5">
                      <p className="text-[13px] text-gray-600 dark:text-gray-300">Sign in to use AI Try-on with your measurement profile.</p>
                      <a href={signedInUrl} className="ui-btn inline-flex h-11 items-center rounded-full px-4 text-[13px] font-extrabold press">
                        Sign in
                      </a>
                    </div>
                  ) : !canUseAi ? (
                    <div className="mt-3 space-y-2.5">
                      <p className="text-[13px] text-gray-600 dark:text-gray-300">
                        {hasMeasurements ? "Save consent in your measurement profile to use AI Try-on." : "Add your body measurements in Edit profile to use AI Try-on."}
                      </p>
                      <a href="/profile/edit" className="ui-btn inline-flex h-11 items-center rounded-full px-4 text-[13px] font-extrabold press">
                        Open Edit profile
                      </a>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={runFitCheck}
                      disabled={aiBusy || !canBuy}
                      className="ui-btn mt-4 inline-flex h-12 w-full items-center justify-center rounded-full text-sm font-extrabold press disabled:opacity-45"
                    >
                      {aiBusy ? "Checking fit..." : aiText ? "Run AI Try-on again" : "Try on with AI"}
                    </button>
                  )}
                  {!canBuy && canUseAi && (
                    <p className="mt-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      {away ? "This store is on a break right now." : "This option is sold out."}
                    </p>
                  )}
                  {aiError && (
                    <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-300">
                      {aiError}
                    </p>
                  )}
                  {aiText && (
                    <div className="mt-3 rounded-2xl bg-[var(--inset-bg)] p-3 text-[13px] leading-relaxed">
                      <p className="whitespace-pre-line">{aiText}</p>
                      <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">AI advice can be wrong. Check the product details before buying.</p>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 rounded-2xl bg-red-500/10 p-3 text-[13px] font-semibold text-red-600 dark:text-red-300">
              {error}
              {!userId && (
                <>
                  {" "}
                  <a href={signedInUrl} className="underline">Sign in</a>
                </>
              )}
            </div>
          )}
        </div>

        {/* Debug wrapper to test button functionality */}
        <div className="shrink-0 space-y-2 border-t border-[var(--card-edge)] bg-[var(--app-bg)] px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-3 relative">
          <div className="absolute inset-0 pointer-events-none z-5 bg-red-500/10 border border-red-500" />
          {mode !== "fit" && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={(e) => {e.stopPropagation(); console.log('Add to cart debug'); handleAdd();}}
              disabled={!canBuy}
              className={`h-12 rounded-full px-3 text-sm font-extrabold press disabled:opacity-40 ${mode === "cart" ? "ui-btn" : "ui-btn-ghost"} z-20`}
            >
              {canBuy ? "Add to cart (debug)" : away ? "Store on break" : "Sold out"}
            </button>
            <button
              type="button"
              onClick={handleBuy}
          {mode !== "fit" && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={(e) => {e.stopPropagation(); console.log('Add to cart clicked'); handleAdd();}}
              disabled={!canBuy}
              className={`h-12 rounded-full px-3 text-sm font-extrabold press disabled:opacity-40 ${mode === "cart" ? "ui-btn" : "ui-btn-ghost"}`}
            >
              {canBuy ? "Add to cart" : away ? "Store on break" : "Sold out"}
            </button>
            <button
              type="button"
              onClick={handleBuy}
              disabled={!canBuy}
              className={`h-12 rounded-full px-3 text-sm font-extrabold press disabled:opacity-40 ${mode === "buy" ? "ui-btn" : "ui-btn-ghost"}`}
            >
              Buy now
            </button>
          </div>
          )}
          {tab === "fit" && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={openOutfitList}
                disabled={!canBuy || !currentRef}
                className="ui-btn-ghost h-11 rounded-full px-3 text-[12.5px] font-extrabold press disabled:opacity-40"
              >
                Add to outfit
              </button>
              <button
                type="button"
                onClick={openCreateOutfit}
                disabled={!canBuy || !currentRef}
                className="ui-btn-ghost h-11 rounded-full px-3 text-[12.5px] font-extrabold press disabled:opacity-40"
              >
                Create new outfit
              </button>
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
