"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { FormPaneSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadMedia } from "@/lib/social";
import { productImages } from "@/lib/format";
import { CATEGORIES, OPTION_PRESETS, SIZE_SETS } from "@/lib/categories";
import SellerFitDataPanel, { type VariantMeasurementDraft } from "@/features/shop/SellerFitDataPanel";
import type { Construction, FitCategory, Unit } from "@/lib/fit/measurement";

interface OptionGroup { id: string; name: string; values: string[] }
interface VariantRow { id?: string; name: string; price: string; touched: boolean; stock: string; sku: string; image: string; file?: File }

const field = "ui-field !rounded-full h-12 !py-0";
const area = "ui-field !rounded-3xl resize-none";
const label = "block text-[13px] font-bold text-gray-500 mb-1.5 px-1";
const card = "ui-card p-4 md:p-6 space-y-4";
const pill = "ui-chip";
const MAX_IMAGES = 8;

// Every combination of the option values, e.g. Size M, L and Color Red, Blue make four variants
const combos = (groups: OptionGroup[]): string[] => {
  const live = groups.filter((g) => g.name.trim() && g.values.length);
  if (!live.length) return [];
  return live.reduce<string[][]>((acc, g) => acc.flatMap((a) => g.values.map((v) => [...a, v])), [[]]).map((c) => c.join(" / "));
};

export default function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const supabase = createClient();

  const [userId, setUserId] = useState<string | null>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [tags, setTags] = useState("");
  const [price, setPrice] = useState("");
  const [comparePrice, setComparePrice] = useState("");
  const [sku, setSku] = useState("");
  const [stock, setStock] = useState("");
  const [lowStock, setLowStock] = useState("5");
  const [weight, setWeight] = useState("");
  const [sizeGuide, setSizeGuide] = useState("");
  const [featured, setFeatured] = useState(false);
  const [published, setPublished] = useState(true);
  const [options, setOptions] = useState<OptionGroup[]>([]);
  const [valueDraft, setValueDraft] = useState<Record<number, string>>({});
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [fitCategory, setFitCategory] = useState<FitCategory | "">("");
  const [fitConstruction, setFitConstruction] = useState<Construction>({});
  const [fitIntendedFit, setFitIntendedFit] = useState<"fitted" | "regular" | "relaxed" | "oversized">("regular");
  const [fitUnit, setFitUnit] = useState<Unit>("cm");
  const [fitMaterial, setFitMaterial] = useState({ composition: "", stretch: "unknown", stretchDirection: "unknown", recovery: "unknown", lining: "unknown" });
  const [variantFitMeasurements, setVariantFitMeasurements] = useState<VariantMeasurementDraft>({});
  const [fitDataLoaded, setFitDataLoaded] = useState(false);
  const [pickFor, setPickFor] = useState<number | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(!!productId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login");
      setUserId(user.id);
      const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).maybeSingle();
      if (!store) return router.push("/store/create");
      setStoreId(store.id);

      if (productId) {
        const { data: p } = await supabase.from("products").select("*, product_variants (*)").eq("id", productId).eq("store_id", store.id).maybeSingle();
        if (!p) return router.push("/dashboard/products");
        setTitle(p.title || ""); setDescription(p.description || ""); setCategory(p.category || ""); setBrand(p.brand || "");
        setTags((p.tags || []).join(", "));
        setPrice(String((p.price || 0) / 100));
        setComparePrice(p.compare_at_price ? String(p.compare_at_price / 100) : "");
        setSku(p.sku || ""); setStock(String(p.stock ?? "")); setLowStock(String(p.low_stock_threshold ?? 5));
        setWeight(p.weight_grams ? String(p.weight_grams) : ""); setSizeGuide(p.size_guide || "");
        setFeatured(!!p.featured); setPublished(!!p.published);
        setOptions((Array.isArray(p.options) ? p.options : []).map((o: { name: string; values: string[] }) => ({ id: crypto.randomUUID(), name: o.name, values: o.values })));
        setImages(productImages(p));
        setVariants([...(p.product_variants || [])].sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((v: any) => ({ id: v.id, name: v.name, price: v.price ? String(v.price / 100) : "", touched: !!v.price && v.price !== p.price, stock: String(v.stock ?? 0), sku: v.sku || "", image: v.image_url || "" })));
        try {
          const fitRes = await fetch(`/api/v1/fit/products/${productId}`, { cache: "no-store" });
          const fitData = fitRes.ok ? await fitRes.json() : null;
          if (fitData?.product) {
            setFitCategory(fitData.product.fit_category || "");
            setFitConstruction(fitData.product.fit_construction || {});
            setFitIntendedFit(fitData.product.fit_intended_fit || "regular");
            setFitMaterial({ composition: "", stretch: "unknown", stretchDirection: "unknown", recovery: "unknown", lining: "unknown", ...(fitData.product.fit_material || {}) });
            const next: VariantMeasurementDraft = {};
            for (const v of fitData.variants || []) {
              const points: Record<string, any> = {};
              for (const [point, value] of Object.entries(v.fit_measurements || {}) as [string, any][]) {
                if (value?.enteredValue != null) points[point] = { value: String(value.enteredValue), unit: value.enteredUnit || "cm", basis: value.enteredBasis || "linear" };
              }
              next[v.name] = points;
            }
            setVariantFitMeasurements(next);
            const first = Object.values(next).flatMap((x) => Object.values(x))[0] as any;
            if (first?.unit === "in") setFitUnit("in");
            setFitDataLoaded(true);
          }
        } catch {
          // Existing product editing remains available if the fit API is not yet deployed.
        }
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  const previews = useMemo(() => newFiles.map((f) => URL.createObjectURL(f)), [newFiles]);
  const totalImages = images.length + newFiles.length;
  const allPhotos = [...images, ...previews];

  const addFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    setNewFiles((prev) => [...prev, ...picked].slice(0, MAX_IMAGES - images.length));
  };
  const makeCover = (i: number) => setImages((prev) => [prev[i], ...prev.filter((_, idx) => idx !== i)]);

  // Universal price: every variant that has not been given its own price follows the main price automatically
  const followPrice = (v: VariantRow, main: string) => (v.touched ? v : { ...v, price: main });
  const changePrice = (value: string) => { setPrice(value); setVariants((prev) => prev.map((v) => followPrice(v, value))); };

  // Rebuild variants from the option groups. Rows that already exist keep their stock, photo and own price.
  const rebuild = (groups: OptionGroup[]) => {
    setOptions(groups);
    const names = combos(groups);
    if (!names.length && groups.every((g) => !g.values.length)) return;
    setVariants((prev) => names.map((n) => prev.find((v) => v.name === n) || { name: n, price, touched: false, stock: "0", sku: "", image: "" }));
  };
  const addGroup = (name = "") => { if (options.some((o) => o.name.toLowerCase() === name.toLowerCase() && name)) return; rebuild([...options, { id: crypto.randomUUID(), name, values: [] }]); };
  const renameGroup = (i: number, name: string) => setOptions((prev) => prev.map((g, idx) => (idx === i ? { ...g, name } : g)));
  const addValues = (i: number, raw: string) => {
    const incoming = raw.split(",").map((x) => x.trim()).filter(Boolean);
    if (!incoming.length) return;
    const next = options.map((g, idx) => (idx === i ? { ...g, values: Array.from(new Set([...g.values, ...incoming])) } : g));
    setValueDraft((d) => ({ ...d, [i]: "" }));
    rebuild(next);
  };
  const removeValue = (i: number, v: string) => rebuild(options.map((g, idx) => (idx === i ? { ...g, values: g.values.filter((x) => x !== v) } : g)));
  const removeGroup = (i: number) => { const next = options.filter((_, idx) => idx !== i); setOptions(next); setVariants(combos(next).length ? combos(next).map((n) => variants.find((v) => v.name === n) || { name: n, price, touched: false, stock: "0", sku: "", image: "" }) : []); };
  const updateVariant = (i: number, patch: Partial<VariantRow>) => setVariants((prev) => prev.map((v, idx) => (idx === i ? { ...v, ...patch } : v)));
  const moveVariant = (i: number, dir: -1 | 1) => setVariants((prev) => {
    const j = i + dir;
    if (j < 0 || j >= prev.length) return prev;
    const next = [...prev];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
  const setAllStock = (n: string) => setVariants((prev) => prev.map((v) => ({ ...v, stock: n })));
  const totalVariantStock = variants.reduce((n, v) => n + (parseInt(v.stock) || 0), 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId || !userId) return;
    if (!category) { setError("Pick a category so shoppers can find this on Explore."); return; }
    setSaving(true);
    setError("");
    try {
      const uploaded: string[] = [];
      for (const file of newFiles) uploaded.push(await uploadMedia(supabase, userId, file, "product"));
      const allImages = [...images, ...uploaded];

      const payload = {
        store_id: storeId,
        title: title.trim(),
        description: description.trim(),
        price: Math.round(parseFloat(price) * 100),
        compare_at_price: comparePrice ? Math.round(parseFloat(comparePrice) * 100) : null,
        sku: sku.trim() || null,
        stock: variants.length > 0 ? 0 : parseInt(stock) || 0,
        published,
        image_urls: allImages,
        category,
        brand: brand.trim() || null,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        low_stock_threshold: parseInt(lowStock) || 5,
        weight_grams: weight ? parseInt(weight) : null,
        size_guide: sizeGuide.trim() || null,
        options: options.filter((o) => o.name.trim() && o.values.length).map(({ name, values }) => ({ name, values })),
        featured,
      };

      let id = productId;
      if (productId) {
        const { error: upErr } = await supabase.from("products").update(payload).eq("id", productId);
        if (upErr) throw upErr;
        await supabase.from("product_variants").delete().eq("product_id", productId);
      } else {
        const { data, error: insErr } = await supabase.from("products").insert(payload).select("id").single();
        if (insErr) throw insErr;
        id = data.id;
      }

      let savedVariantRows: { id: string; name: string }[] = [];
      if (variants.length > 0 && id) {
        const rows = [];
        for (const v of variants.filter((x) => x.name.trim())) {
          const img = v.file ? await uploadMedia(supabase, userId, v.file, "variant") : v.image || null;
          rows.push({ product_id: id, name: v.name.trim(), price: v.touched && v.price ? Math.round(parseFloat(v.price) * 100) : null, stock: parseInt(v.stock) || 0, sku: v.sku.trim() || null, image_url: img, sort_order: rows.length });
        }
        const { data: inserted, error: vErr } = await supabase.from("product_variants").insert(rows).select("id,name");
        if (vErr) throw vErr;
        savedVariantRows = inserted || [];
      }

      if (id && (fitCategory || fitDataLoaded)) {
        const fitRes = await fetch(`/api/v1/fit/products/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fitCategory: fitCategory || null,
            construction: fitConstruction,
            intendedFit: fitIntendedFit,
            material: fitMaterial,
            unit: fitUnit,
            variants: savedVariantRows.map((v) => ({ variantId: v.id, name: v.name, measurements: variantFitMeasurements[v.name] || {} })),
          }),
        });
        const fitResult = await fitRes.json().catch(() => ({}));
        if (!fitRes.ok) throw new Error(`Product details were saved, but garment measurements were not: ${fitResult.error || "Please edit the product and try again."}`);
      }
      router.push("/dashboard/products");
    } catch (err: any) {
      console.error(err);
      const m = String(err?.message || "");
      setError(/column|image_url|category|options/.test(m) ? "Run the latest SQL (072) in Supabase first, then try again." : m || "Could not save the product.");
      setSaving(false);
    }
  };

  const AI_ON = process.env.NEXT_PUBLIC_AI === "1";
  const [aiBusy, setAiBusy] = useState(false);
  const suggestDescription = async () => {
    setAiBusy(true); setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/ai/describe", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` }, body: JSON.stringify({ title, category, brand, notes: description }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) setError(out.error || "The AI helper is not available."); else if (out.text) setDescription(out.text);
    } catch { setError("The AI helper is not available."); }
    setAiBusy(false);
  };

  if (loading) return <LoadingGate><FormPaneSkeleton /></LoadingGate>;

  const Toggle = ({ on, set, name }: { on: boolean; set: (v: boolean) => void; name: string }) => (
    <button type="button" role="switch" aria-checked={on} aria-label={name} onClick={() => set(!on)} className={`w-12 h-7 shrink-0 rounded-full flex items-center px-1 transition-colors ${on ? "bg-[var(--accent)]" : "bg-gray-300 dark:bg-gray-600"}`}>
      <span className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${on ? "translate-x-5" : ""}`} />
    </button>
  );

  return (
    <form onSubmit={submit} className="max-w-3xl lg:max-w-4xl space-y-4 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-8">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0"><h2 className="text-[22px] md:text-[26px] font-extrabold tracking-tight">{productId ? "Edit product" : "Add product"}</h2><p className="text-[13px] text-gray-500">{productId ? "Change anything, then save." : "Photos, price and stock in one place."}</p></div>
        <Link href="/dashboard/products" className="ui-btn-ghost h-10 px-5 text-sm shrink-0">Cancel</Link>
      </div>

      {/* Basics */}
      <div className={card}>
        <div><label className={label}>Title</label><input value={title} onChange={(e) => setTitle(e.target.value)} required className={field} placeholder="Short sleeve ankara shirt" /></div>
        <div><div className="flex items-center justify-between"><label className={label}>Description</label>{AI_ON && <button type="button" onClick={suggestDescription} disabled={aiBusy} className="text-[13px] font-bold text-[var(--accent)] px-1 mb-1.5 disabled:opacity-50">{aiBusy ? "Writing..." : "Write with AI"}</button>}</div><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className={area} placeholder="Describe the fabric, fit and care instructions" /></div>
        <div>
          <label className={label}>Category</label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button key={c.key} type="button" aria-pressed={category === c.key} onClick={() => setCategory(c.key)} className={`${pill} ${category === c.key ? "on !text-[var(--accent)]" : ""}`}>{c.label}</button>
            ))}
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className={label}>Brand (optional)</label><input value={brand} onChange={(e) => setBrand(e.target.value)} className={field} /></div>
          <div><label className={label}>Search tags</label><input value={tags} onChange={(e) => setTags(e.target.value)} className={field} placeholder="ankara, shirt, summer" /></div>
        </div>
      </div>

      {/* Photos */}
      <div className={card}>
        <div className="flex items-center justify-between"><h3 className="font-bold">Photos</h3><span className="text-xs text-gray-500">{totalImages}/{MAX_IMAGES}</span></div>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {images.map((src, i) => (
            <div key={src} className="relative aspect-square rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-800">
              <img src={src} alt="" className="w-full h-full object-cover" />
              {i === 0 && <span className="absolute left-1.5 top-1.5 h-5 px-2 rounded-full bg-black/70 text-white text-[10px] font-bold flex items-center">COVER</span>}
              <div className="absolute inset-x-0 bottom-0 flex justify-between p-1.5 bg-gradient-to-t from-black/70 to-transparent">
                {i !== 0 ? <button type="button" onClick={() => makeCover(i)} className="text-[11px] font-semibold text-white px-1.5 h-6">Cover</button> : <span />}
                <button type="button" onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))} className="text-[11px] font-semibold text-red-300 px-1.5 h-6">Remove</button>
              </div>
            </div>
          ))}
          {previews.map((src, i) => (
            <div key={src} className="relative aspect-square rounded-2xl overflow-hidden border border-blue-300 dark:border-blue-800">
              <img src={src} alt="" className="w-full h-full object-cover" />
              <button type="button" onClick={() => setNewFiles((prev) => prev.filter((_, idx) => idx !== i))} aria-label="Remove photo" className="absolute right-1.5 top-1.5 w-7 h-7 rounded-full bg-black/70 text-white text-sm">×</button>
            </div>
          ))}
          {totalImages < MAX_IMAGES && (
            <label className="aspect-square rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 flex flex-col items-center justify-center text-gray-500 active:border-blue-500 active:text-blue-500 cursor-pointer transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              <span className="text-xs font-semibold mt-1">Add photo</span>
              <input type="file" accept="image/*" multiple onChange={addFiles} className="hidden" />
            </label>
          )}
        </div>
      </div>

      {/* Pricing */}
      <div className={card}>
        <h3 className="font-bold">Pricing</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className={label}>Price (₦)</label><input type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => changePrice(e.target.value)} required className={field} /></div>
          <div><label className={label}>Compare at price (₦)</label><input type="number" inputMode="decimal" min="0" step="0.01" value={comparePrice} onChange={(e) => setComparePrice(e.target.value)} className={field} placeholder="Shows as a sale when higher" /></div>
        </div>
        {variants.length > 0 && <p className="text-xs text-gray-500 px-1">This price applies to every variation below automatically. Change a variation&apos;s price only if it is different.</p>}
      </div>

      {/* Options and variations */}
      <div className={card}>
        <div>
          <h3 className="font-bold">Options and variations</h3>
          <p className="text-xs text-gray-500 mt-0.5">Add an option like Size or Color, type its values, and the variations are made for you. Each can have its own photo and stock.</p>
        </div>

        {options.map((g, gi) => (
          <div key={g.id} className="ui-card-sm p-3 md:p-4 space-y-3">
            <div className="flex items-center gap-2">
              <input value={g.name} onChange={(e) => renameGroup(gi, e.target.value)} onBlur={() => rebuild(options)} placeholder="Option name (Size)" className={`${field} !h-11`} />
              <button type="button" onClick={() => removeGroup(gi)} aria-label="Remove option" className="w-11 h-11 shrink-0 rounded-full text-red-500 active:bg-red-50 dark:active:bg-red-900/20 text-xl">×</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {g.values.map((v) => (
                <span key={v} className="h-9 pl-4 pr-1 rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-semibold flex items-center gap-1">{v}<button type="button" onClick={() => removeValue(gi, v)} aria-label={`Remove ${v}`} className="w-7 h-7 rounded-full text-gray-500 active:bg-gray-200 dark:active:bg-gray-700">×</button></span>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={valueDraft[gi] || ""} onChange={(e) => setValueDraft((d) => ({ ...d, [gi]: e.target.value }))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addValues(gi, valueDraft[gi] || ""); } }} placeholder="Add values, separated by commas" className={`${field} !h-11`} />
              <button type="button" onClick={() => addValues(gi, valueDraft[gi] || "")} className={`${pill} !h-11`}>Add</button>
            </div>
            {g.name.toLowerCase() === "size" && (
              <div className="flex flex-wrap gap-2">
                {Object.entries(SIZE_SETS).map(([n, vals]) => <button key={n} type="button" onClick={() => addValues(gi, vals.join(","))} className={`${pill} !h-9 text-xs`}>+ {n} sizes</button>)}
              </div>
            )}
          </div>
        ))}

        <div className="flex flex-wrap gap-2">
          {OPTION_PRESETS.filter((n) => !options.some((o) => o.name.toLowerCase() === n.toLowerCase())).map((n) => <button key={n} type="button" onClick={() => addGroup(n)} className={pill}>+ {n}</button>)}
          <button type="button" onClick={() => addGroup("")} className={pill}>+ Custom</button>
        </div>

        {variants.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between px-1">
              <p className="text-sm font-semibold">{variants.length} variation{variants.length === 1 ? "" : "s"} · {totalVariantStock} in stock</p>
              <button type="button" onClick={() => { const n = window.prompt("Set stock for every variation to:", "10"); if (n !== null && /^\d+$/.test(n)) setAllStock(n); }} className="h-9 px-3 rounded-full text-xs font-semibold text-blue-600 dark:text-blue-400 active:bg-blue-500/10">Set all stock</button>
            </div>
            {variants.length > 1 && <p className="text-xs text-gray-500 px-1">Shoppers see this order.</p>}
            {variants.map((v, i) => (
              <div key={v.name} className="ui-card-sm p-3 md:p-4 space-y-3">
                {variants.length > 1 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-gray-500 px-1">Position {i + 1} of {variants.length}</span>
                    <div className="flex shrink-0">
                      <button type="button" onClick={() => moveVariant(i, -1)} disabled={i === 0} aria-label={`Move ${v.name || "variation"} up`} className="w-11 h-11 rounded-full text-lg text-blue-600 dark:text-blue-400 active:bg-blue-500/10 disabled:opacity-30">↑</button>
                      <button type="button" onClick={() => moveVariant(i, 1)} disabled={i === variants.length - 1} aria-label={`Move ${v.name || "variation"} down`} className="w-11 h-11 rounded-full text-lg text-blue-600 dark:text-blue-400 active:bg-blue-500/10 disabled:opacity-30">↓</button>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => setPickFor(pickFor === i ? null : i)} aria-label={`Photo for ${v.name}`} className="w-14 h-14 shrink-0 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800 border border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center text-gray-400">
                    {v.file ? <img src={URL.createObjectURL(v.file)} alt="" className="w-full h-full object-cover" /> : v.image ? <img src={v.image} alt="" className="w-full h-full object-cover" /> : <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>}
                  </button>
                  <input value={v.name} onChange={(e) => updateVariant(i, { name: e.target.value })} className={`${field} !h-11 font-semibold`} aria-label="Variation name" />
                  <button type="button" onClick={() => setVariants((prev) => prev.filter((_, idx) => idx !== i))} aria-label="Remove variation" className="w-11 h-11 shrink-0 rounded-full text-red-500 active:bg-red-50 dark:active:bg-red-900/20 text-xl">×</button>
                </div>
                {pickFor === i && (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {allPhotos.map((src) => <button key={src} type="button" onClick={() => { const f = previews.indexOf(src); updateVariant(i, f >= 0 ? { file: newFiles[f], image: "" } : { image: src, file: undefined }); setPickFor(null); }} className="w-12 h-12 shrink-0 rounded-xl overflow-hidden border-2 border-transparent active:border-blue-500"><img src={src} alt="" className="w-full h-full object-cover" /></button>)}
                    <label className={`${pill} !h-12 flex items-center cursor-pointer`}>Upload<input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { updateVariant(i, { file: f, image: "" }); setPickFor(null); } }} /></label>
                    {(v.image || v.file) && <button type="button" onClick={() => { updateVariant(i, { image: "", file: undefined }); setPickFor(null); }} className={`${pill} !h-12 text-red-500`}>Remove</button>}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="block text-[11px] font-semibold text-gray-500 px-1 mb-1">Price (₦){!v.touched && <span className="text-green-600"> · auto</span>}</span>
                    <input type="number" inputMode="decimal" min="0" step="0.01" value={v.price} onChange={(e) => updateVariant(i, { price: e.target.value, touched: e.target.value !== price })} className={`${field} !h-11 !px-3`} />
                  </div>
                  <div><span className="block text-[11px] font-semibold text-gray-500 px-1 mb-1">Stock</span><input type="number" inputMode="numeric" min="0" value={v.stock} onChange={(e) => updateVariant(i, { stock: e.target.value })} className={`${field} !h-11 !px-3`} /></div>
                  <div><span className="block text-[11px] font-semibold text-gray-500 px-1 mb-1">SKU</span><input value={v.sku} onChange={(e) => updateVariant(i, { sku: e.target.value })} className={`${field} !h-11 !px-3`} /></div>
                </div>
                {v.touched && <button type="button" onClick={() => updateVariant(i, { price, touched: false })} className="text-xs font-semibold text-blue-600 dark:text-blue-400 px-1">Use the main price again</button>}
              </div>
            ))}
          </div>
        )}
      </div>

      <SellerFitDataPanel
        category={fitCategory}
        onCategoryChange={setFitCategory}
        construction={fitConstruction}
        onConstructionChange={setFitConstruction}
        intendedFit={fitIntendedFit}
        onIntendedFitChange={setFitIntendedFit}
        material={fitMaterial}
        onMaterialChange={setFitMaterial}
        variants={variants.filter((v) => v.name.trim()).map((v) => ({ name: v.name.trim() }))}
        unit={fitUnit}
        onUnitChange={setFitUnit}
        measurements={variantFitMeasurements}
        onMeasurementsChange={setVariantFitMeasurements}
      />

      {/* Inventory and shipping */}
      <div className={card}>
        <h3 className="font-bold">Inventory and shipping</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className={label}>SKU (optional)</label><input value={sku} onChange={(e) => setSku(e.target.value)} className={field} /></div>
          {variants.length === 0 && <div><label className={label}>Stock</label><input type="number" inputMode="numeric" min="0" value={stock} onChange={(e) => setStock(e.target.value)} required className={field} /></div>}
          <div><label className={label}>Low stock alert at</label><input type="number" inputMode="numeric" min="0" value={lowStock} onChange={(e) => setLowStock(e.target.value)} className={field} /></div>
          <div><label className={label}>Weight (grams)</label><input type="number" inputMode="numeric" min="0" value={weight} onChange={(e) => setWeight(e.target.value)} className={field} /></div>
        </div>
        <div><label className={label}>Size guide or care notes (optional)</label><textarea value={sizeGuide} onChange={(e) => setSizeGuide(e.target.value)} rows={3} className={area} placeholder="M: chest 38 in, length 27 in..." /></div>
      </div>

      {/* Visibility */}
      <div className={card}>
        <div className="flex items-center justify-between gap-4"><div><h3 className="font-bold">Published</h3><p className="text-sm text-gray-500">{published ? "Shoppers can find and buy this." : "Draft: only you can see this."}</p></div><Toggle on={published} set={setPublished} name="Published" /></div>
        <div className="flex items-center justify-between gap-4"><div><h3 className="font-bold">Featured</h3><p className="text-sm text-gray-500">Show this first on your store page.</p></div><Toggle on={featured} set={setFeatured} name="Featured" /></div>
      </div>

      {error && <p className="text-sm text-red-500 px-1">{error}</p>}
      <div className="sticky top-[var(--topbar-h,53px)] md:top-0 z-40 glass-strong pt-2 pb-2 -mx-4 px-4 md:-mx-1 md:px-1">
        <button type="submit" disabled={saving} className="w-full h-12 rounded-full ui-btn font-bold active:opacity-80 disabled:opacity-50">
          {saving ? "Saving..." : productId ? "Save changes" : "Add product"}
        </button>
      </div>
    </form>
  );
}
