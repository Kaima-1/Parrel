"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getAuthUser } from "@/lib/auth";
import { addOutfitToCart, cleanRefs, FitRef, itemSoldOut, loadOutfits, loadWardrobe, Outfit, refKey, resolveItem, saveOutfit, WardrobeItem } from "@/lib/fit";
import { categoryLabel } from "@/lib/categories";
import ProductImage from "@/components/ui/ProductImage";
import FitMannequin from "@/features/shop/FitMannequin";
import { formatPrice } from "@/lib/format";

export default function OutfitStudio() {
  const client = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [purchased, setPurchased] = useState<Set<string>>(new Set());
  const [refs, setRefs] = useState<FitRef[]>([]);
  const [name, setName] = useState("My outfit");
  const [editing, setEditing] = useState<string | undefined>();
  const [category, setCategory] = useState("All");
  const [variants, setVariants] = useState<Record<string,string>>({});
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true); setError("");
      try {
        const { data: { user } } = await getAuthUser(client);
        if (!active) return;
        setUserId(user?.id || null);
        if (!user) return;
        const saved = await loadOutfits(client, user.id);
        const w = await loadWardrobe(client, user.id, saved);
        if (!active) return;
        setOutfits(saved); setWardrobe(w.items); setProducts(w.products); setPurchased(w.purchased);
      } catch { if (active) setError("Could not load your wardrobe. Please try again."); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [client, retry]);
  const selected = useMemo(() => refs.map(r => resolveItem(r, products, purchased)).filter((x): x is WardrobeItem => !!x), [refs, products, purchased]);
  const categories = ["All", ...Array.from(new Set(wardrobe.map(i => i.category))).sort()];
  const choose = (r: FitRef) => {
    const key = refKey(r);
    setRefs(old => old.some(x => refKey(x) === key) ? old.filter(x => refKey(x) !== key) : cleanRefs([...old, r]));
    setReview(false); setMessage("");
  };
  const start = (o?: Outfit) => {
    setEditing(o?.id); setName(o?.name || "My outfit"); setRefs(o?.items || []);
    setReview(false); setExcluded(new Set()); setMessage(""); setError("");
  };
  const save = async () => {
    if (!userId || !name.trim() || !refs.length) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const o = await saveOutfit(client, userId, name, refs, editing);
      setOutfits(old => [o, ...old.filter(x => x.id !== o.id)]); setEditing(o.id);
      setMessage("Outfit saved.");
    } catch { setError("Could not save your outfit. Please try again."); }
    finally { setBusy(false); }
  };
  const openReview = () => {
    setExcluded(new Set(selected.filter(i => i.purchased || itemSoldOut(i)).map(i => refKey(i.ref))));
    setReview(true); setMessage("");
  };
  const add = () => {
    const count = addOutfitToCart({ id: editing || "", name: name.trim() || "My outfit", items: refs }, selected.filter(i => !excluded.has(refKey(i.ref))));
    setReview(false);
    setMessage(count ? "Outfit items added to your cart." : "No available items could be added.");
  };
  if (loading) return <div role="status" className="ui-card p-6">Loading your wardrobe…</div>;
  if (!userId) return <div className="ui-card p-6">{error || "Sign in to create and save outfits."} <Link href="/login" className="text-[var(--accent)] font-bold">Sign in</Link></div>;
  return <div className="space-y-4">
    {error && <div role="alert" className="ui-card p-4 text-sm text-red-500">{error} <button onClick={() => setRetry(x => x+1)} className="underline">Retry</button></div>}
    <section className="ui-card p-4 md:p-6 grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5">
      <FitMannequin items={selected}/>
      <div className="space-y-4">
        <div><p className="text-xs font-bold uppercase tracking-widest text-[var(--accent)]">Outfit studio</p><h2 className="text-2xl font-black">Build your look</h2><p className="text-sm text-gray-500">Choose pieces from your saved and purchased wardrobe.</p></div>
        <label className="block text-sm font-semibold">Outfit name<input className="ui-field mt-1" value={name} maxLength={80} onChange={e => setName(e.target.value)}/></label>
        {refs.length ? <ul className="space-y-2">{refs.map(r => {
          const item = selected.find(i => refKey(i.ref) === refKey(r));
          return <li key={refKey(r)} className="flex gap-2 items-center text-sm"><span className="flex-1 truncate">{item?.product.title || "Unavailable product"}{item?.variant ? " · " + item.variant.name : ""}</span>
            <button className="text-[var(--accent)] font-semibold" onClick={() => choose(r)}>Remove</button></li>;
        })}</ul> : <p className="text-sm text-gray-500">Select pieces from the wardrobe below.</p>}
        <div className="flex flex-wrap gap-2"><button className="ui-btn" disabled={!refs.length || !name.trim() || busy} onClick={openReview}>Review for cart</button>
          <button className="ui-btn-ghost" disabled={!refs.length || !name.trim() || busy} onClick={save}>{busy ? "Saving…" : "Save outfit"}</button></div>
      </div>
    </section>
    {review && <section className="ui-card p-4 md:p-5 space-y-3">
      <h2 className="font-bold text-lg">Review outfit items</h2><p className="text-sm text-gray-500">Purchased items start excluded. Choose any available item to buy it again.</p>
      {refs.map(r => {
        const item = selected.find(i => refKey(i.ref) === refKey(r));
        const sold = !item || itemSoldOut(item);
        return <label key={refKey(r)} className="flex items-center gap-3"><input type="checkbox" disabled={sold} checked={!sold && !excluded.has(refKey(r))} onChange={e => setExcluded(old => { const n = new Set(old); if (e.target.checked) n.delete(refKey(r)); else n.add(refKey(r)); return n; })}/>
          <span className="flex-1 text-sm">{item?.product.title || "Unavailable product"} {item?.purchased && <span className="ui-chip">Already purchased, buy again?</span>} {sold && <span className="text-red-500 font-semibold">Sold out</span>}</span></label>;
      })}
      <div className="flex gap-2"><button className="ui-btn" onClick={add} disabled={!selected.some(i => !itemSoldOut(i) && !excluded.has(refKey(i.ref)))}>Add selected to cart</button><button className="ui-btn-ghost" onClick={() => setReview(false)}>Cancel</button></div>
    </section>}
    {message && <p role="status" className="text-sm text-[var(--accent)]">{message} <Link href="/cart" className="underline">Open cart</Link></p>}
    <section className="ui-card p-4 md:p-5 space-y-3">
      <div className="flex justify-between items-center"><h2 className="font-bold text-lg">Saved outfits</h2><button className="ui-btn-ghost" onClick={() => start()}>New outfit</button></div>
      {outfits.length ? <div className="flex gap-2 overflow-x-auto">{outfits.map(o => <button key={o.id} onClick={() => start(o)} aria-pressed={editing === o.id} className={"ui-chip whitespace-nowrap " + (editing === o.id ? "ring-2 ring-[var(--accent)]" : "")}>{o.name}</button>)}</div> : <p className="text-sm text-gray-500">Your saved outfits will appear here.</p>}
    </section>
    <section className="space-y-3">
      <h2 className="text-xl font-black">Your wardrobe</h2>
      <div className="flex gap-2 overflow-x-auto pb-1">{categories.map(c => <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className={"ui-chip whitespace-nowrap " + (category === c ? "ring-2 ring-[var(--accent)]" : "")}>{categoryLabel(c) || c}</button>)}</div>
      {!wardrobe.length && <div className="ui-card p-6 text-center"><p>Save products or complete a purchase to fill your wardrobe.</p><Link href="/explore" className="text-[var(--accent)] font-bold">Explore products</Link></div>}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">{wardrobe.filter(i => category === "All" || i.category === category).map(i => {
        const options: any[] = i.product.product_variants || [];
        const variantId = i.ref.variantId || variants[i.product.id] || options.find(v => v.stock > 0)?.id || null;
        const r = { productId: i.product.id, variantId };
        const current = resolveItem(r, products, purchased)!;
        const on = refs.some(x => refKey(x) === refKey(r));
        return <article key={refKey(i.ref)} className="ui-card-sm p-2 space-y-2 min-w-0">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden"><ProductImage url={current.variant?.image_url || i.product.image_urls?.[0] || i.product.image_url}/></div>
          <p className="font-bold text-sm line-clamp-2">{i.product.title}</p>
          <p className="text-sm">{formatPrice(current.variant?.price ?? i.product.price)}</p>
          {options.length > 0 && !i.ref.variantId && <select aria-label={"Option for " + i.product.title} className="ui-field !h-10 text-sm" value={variantId || ""} onChange={e => setVariants(old => ({ ...old, [i.product.id]: e.target.value }))}>{options.map(v => <option key={v.id} value={v.id} disabled={v.stock <= 0}>{v.name}</option>)}</select>}
          {current.purchased && <p className="text-xs text-[var(--accent)]">Already purchased</p>}
          <button className="ui-btn-ghost w-full text-sm" disabled={!on && itemSoldOut(current)} onClick={() => choose(r)}>{on ? "Remove" : itemSoldOut(current) ? "Sold out" : "Add to look"}</button>
        </article>;
      })}</div>
    </section>
  </div>;
}
