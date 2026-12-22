"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import BottomSheet from "@/components/ui/BottomSheet";
import ProductImage from "@/components/ui/ProductImage";
import FitMannequin from "./FitMannequin";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { FitRef, loadFitProfile, loadOutfits, Outfit, recommendSize, saveOutfit, WardrobeItem } from "@/lib/fit";
import { formatPrice } from "@/lib/format";

type Props = {
  product: any; variant: any; quantity: number; maxQty: number; intent: "cart" | "buy";
  onVariant: (v: any) => void; onQuantity: (n: number) => void;
  onClose: () => void; onCart: () => void; onBuy: () => void;
};
export default function ProductFitTray({ product, variant, quantity, maxQty, intent, onVariant, onQuantity, onClose, onCart, onBuy }: Props) {
  const client = createClient();
  const [tab, setTab] = useState<"product" | "fit">("product");
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof loadFitProfile>>>(null);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"existing" | "new" | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiError, setAiError] = useState("");
  const checkAI = async () => {
    if (!aiConsent || aiBusy) return;
    setAiBusy(true); setAiError(""); setAiText("");
    try {
      const res = await fetch("/api/fit/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ productId: product.id, consent: true }), signal: AbortSignal.timeout(25000) });
      const data = await res.json();
      if (!res.ok || !data.text) throw new Error(data.error || "AI fit check unavailable.");
      setAiText(data.text);
    } catch (e) { setAiError(e instanceof Error ? e.message : "AI fit check unavailable."); }
    finally { setAiBusy(false); }
  };
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: { user } } = await getAuthUser(client);
        if (!active) return;
        setUserId(user?.id || null);
        if (user) {
          const [p, o] = await Promise.all([loadFitProfile(client, user.id), loadOutfits(client, user.id)]);
          if (active) { setProfile(p); setOutfits(o); }
        }
      } catch { if (active) setError("Could not load your fit profile or outfits. Close and reopen to retry."); }
      finally { if (active) setLoaded(true); }
    })();
    return () => { active = false; };
  }, [client]);
  const ref: FitRef = { productId: product.id, variantId: variant?.id || null };
  const item: WardrobeItem = { ref, product, variant, purchased: false, category: product.category || "Other" };
  const recommendation = profile && recommendSize(product.size_guide, profile.measurements, profile.preference);
  const variants: any[] = product.product_variants || [];
  const available = (variant ? variant.stock : product.stock) > 0 && !product.stores?.vacation_mode;
  const save = async (outfit?: Outfit) => {
    if (!userId || busy || (!outfit && !name.trim())) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const saved = await saveOutfit(client, userId, outfit?.name || name, [...(outfit?.items || []), ref], outfit?.id);
      setOutfits(old => [saved, ...old.filter(o => o.id !== saved.id)]);
      setMode(null); setName(""); setMessage("Saved to " + saved.name + ".");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save your outfit."); }
    finally { setBusy(false); }
  };
  return <BottomSheet onClose={onClose} desktopClass="md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[540px]" className={tab === "fit" ? "h-[94dvh] md:h-[86dvh]" : "max-h-[90dvh]"}>
    <div className="px-5 pb-3 flex items-center justify-between gap-3">
      <div><p className="text-xs uppercase tracking-widest text-[var(--accent)] font-bold">Parrel Fit</p><h2 className="font-black text-xl">{intent === "buy" ? "Buy product" : "Add to cart"}</h2></div>
      <button onClick={onClose} aria-label="Close product tray" className="ui-btn-ghost w-10 h-10">×</button>
    </div>
    <div role="tablist" className="px-5 flex gap-2 pb-3">
      {(["product","fit"] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={"ui-chip " + (tab === t ? "ring-2 ring-[var(--accent)]" : "")}>{t === "product" ? "Product options" : "Fit check"}</button>)}
    </div>
    <div data-sheet-scroll className="overflow-y-auto min-h-0 flex-1 px-5 pb-4 space-y-4">
      {tab === "fit" ? <>
        <FitMannequin items={[item]}/>
        <div className="ui-card-sm p-4 space-y-2">
          <h3 className="font-bold">Size estimate</h3>
          {!loaded ? <p className="text-sm text-gray-500">Loading your profile…</p> : recommendation ? <p className="text-sm">Suggested size <strong>{recommendation}</strong> from your measurements and the seller’s chart.</p> : <p className="text-sm text-gray-500">A size estimate needs a measurement profile and a matching chart in centimetres.</p>}
          <p className="text-xs text-gray-500">Illustration only. Fabric and fit can vary.</p>
          <Link href="/profile/measurements" className="text-sm font-semibold text-[var(--accent)]">Edit measurement profile</Link>
          {userId && profile && product.size_guide && <div className="space-y-2 pt-3">
            <label className="flex gap-2 text-sm items-start"><input type="checkbox" checked={aiConsent} onChange={e => setAiConsent(e.target.checked)}/>Send my saved measurements and this size chart to the AI provider for a fit estimate.</label>
            <button className="ui-btn-ghost" disabled={!aiConsent || aiBusy} onClick={checkAI}>{aiBusy ? "Checking fit…" : "Run AI fit check"}</button>
            {aiText && <p role="status" className="text-sm">{aiText}</p>}
            {aiError && <p role="alert" className="text-sm text-red-500">{aiError}</p>}
          </div>}
        </div>
      </> : <div className="flex gap-4 items-center">
        <div className="w-20 h-24 rounded-2xl overflow-hidden shrink-0"><ProductImage url={variant?.image_url || product.image_urls?.[0] || product.image_url}/></div>
        <div><h3 className="font-bold">{product.title}</h3><p className="text-lg font-black">{formatPrice(variant?.price ?? product.price)}</p></div>
      </div>}
      {!!variants.length && <div><p className="font-semibold mb-2">Option {variant ? "· " + variant.name : ""}</p><div className="flex flex-wrap gap-2">
        {variants.map(v => <button key={v.id} disabled={v.stock <= 0} aria-pressed={variant?.id === v.id} onClick={() => onVariant(v)} className={"ui-chip disabled:opacity-40 " + (variant?.id === v.id ? "ring-2 ring-[var(--accent)]" : "")}>{v.name}{v.stock <= 0 ? " · Sold out" : ""}</button>)}
      </div></div>}
      <div className="flex items-center gap-3"><span className="font-semibold">Quantity</span>
        <button className="ui-btn-ghost w-10 h-10" disabled={quantity <= 1} onClick={() => onQuantity(quantity - 1)} aria-label="Decrease quantity">−</button>
        <span>{quantity}</span><button className="ui-btn-ghost w-10 h-10" disabled={quantity >= maxQty} onClick={() => onQuantity(quantity + 1)} aria-label="Increase quantity">+</button>
      </div>
      {mode && <div className="ui-card-sm p-4 space-y-3">
        {mode === "new" ? <><label className="block font-semibold" htmlFor="outfit-name">Outfit name</label><input id="outfit-name" value={name} maxLength={80} onChange={e => setName(e.target.value)} className="ui-field" placeholder="Weekend look"/><button className="ui-btn" disabled={!name.trim() || busy} onClick={() => save()}>Create outfit</button></> :
          outfits.length ? outfits.map(o => <button key={o.id} disabled={busy} className="ui-btn-ghost w-full" onClick={() => save(o)}>{o.name}</button>) : <p className="text-sm">No saved outfits yet. Create one below.</p>}
        <button className="text-sm font-semibold text-[var(--accent)]" onClick={() => setMode(mode === "new" ? "existing" : "new")}>{mode === "new" ? "Choose existing outfit" : "Create new outfit"}</button>
      </div>}
      {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
      {message && <p role="status" className="text-sm text-[var(--accent)]">{message}</p>}
    </div>
    <div className="border-t border-[var(--surface-2)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-wrap gap-2">
      <button disabled={!available} onClick={onCart} className={intent === "cart" ? "ui-btn flex-1" : "ui-btn-ghost flex-1"}>Add to cart</button>
      <button disabled={!available} onClick={onBuy} className={intent === "buy" ? "ui-btn flex-1" : "ui-btn-ghost flex-1"}>Buy now</button>
      {userId ? <><button disabled={!available || !loaded} onClick={() => setMode("existing")} className="ui-btn-ghost">Add to outfit</button><button disabled={!available || !loaded} onClick={() => setMode("new")} className="ui-btn-ghost">Create new outfit</button></> : loaded && <Link href="/login" className="text-sm text-[var(--accent)]">Sign in to save outfits</Link>}
    </div>
  </BottomSheet>;
}
