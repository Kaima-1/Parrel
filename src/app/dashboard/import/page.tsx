"use client";
import { getAuthUser } from "@/lib/auth";

import { useState, useRef, useMemo, Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import Papa from "papaparse";
import { MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, optionsFromVariants, toCsv, validateImportRow } from "@/lib/importRules";
import ChoiceSheet from "@/components/ui/ChoiceSheet";
import { formatPrice } from "@/lib/format";

type HistoryProduct = { id: string; title: string; price: number; stock: number; published: boolean; created_at: string; product_variants?: { id: string }[] };
type ImportHistoryJob = { id: string; file_name: string | null; status: string | null; total_rows: number | null; processed_rows: number | null; created_at: string; source_platform: string | null; products: HistoryProduct[]; legacy: boolean };

const GENERIC_FIELDS = [["title", "Title"], ["sku", "SKU"], ["price", "Price"], ["stock", "Stock"], ["category", "Category"], ["description", "Description"], ["image_url", "Image link"]] as const;
const GUESS: Record<string, string[]> = { title: ["title", "name", "product name", "product"], sku: ["sku", "variant sku", "code"], price: ["price", "regular price", "variant price", "amount"], stock: ["stock", "quantity", "qty", "inventory"], category: ["category", "type", "collection"], description: ["description", "body (html)", "details"], image_url: ["image_url", "image", "image src", "images", "image link", "photo"] };

function ImportContent() {
  const [activeTab, setActiveTab] = useState<"csv" | "api" | "history">("csv");
  
  // CSV State
  const [file, setFile] = useState<File | null>(null);
  const [platform, setPlatform] = useState("shopify");
  const [duplicateStrategy, setDuplicateStrategy] = useState("skip"); // "skip" or "update"
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<null | { added: number; updated: number; skipped: number; failed: number; missingCategory: number; missingImage: number; failures: { row: number; title: string; reason: string }[] }>(null);
  const [parsed, setParsed] = useState<null | { rows: any[]; headers: string[] }>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [rights, setRights] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // API State
  const [apiConnecting, setApiConnecting] = useState<string | null>(null);
  const [apiSuccess, setApiSuccess] = useState<string | null>(null);

  // Import history state
  const [historyJobs, setHistoryJobs] = useState<ImportHistoryJob[] | null>(null);
  const [historyOpen, setHistoryOpen] = useState<string | null>(null);
  const [historySelected, setHistorySelected] = useState<string[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyNote, setHistoryNote] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [confirmHistoryDelete, setConfirmHistoryDelete] = useState(false);
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const isNewStore = searchParams.get("newStore") === "true";
  const supabase = createClient();

  // Pictures from the old shop are copied into Parrel's own storage, so products keep their pictures for good.
  // If copying is not available (storage not set up) or a picture cannot be fetched, its original link is kept.
  const copyOff = useRef(false);
  const copied = useRef(new Map<string, string>());
  const copyPictures = async (urls: string[]): Promise<string[]> => {
    const list = urls.filter(Boolean);
    for (let i = 0; i < list.length; i += 8) {
      if (copyOff.current) break;
      const need = [...new Set(list.slice(i, i + 8))].filter((u) => !copied.current.has(u));
      if (!need.length) continue;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch("/api/import/images", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` }, body: JSON.stringify({ urls: need }) });
        if (res.status === 501 || res.status === 401 || res.status === 403) copyOff.current = true;
        else if (res.ok) {
          const { results } = await res.json();
          for (const [from, to] of Object.entries(results || {})) if (typeof to === "string") copied.current.set(from, to);
        }
      } catch { /* the original links stay */ }
    }
    // Keep empty slots in place so variant image indices still line up with their variants.
    return urls.map((u) => (u ? copied.current.get(u) || u : u));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      if (selectedFile.type !== "text/csv" && !selectedFile.name.endsWith(".csv")) {
        setError("Please select a valid CSV file.");
        return;
      }
      if (selectedFile.size > MAX_IMPORT_BYTES) {
        setError("This file is larger than 10 MB. Split it into smaller files and import them one after the other.");
        return;
      }
      setFile(selectedFile);
      setParsed(null);
      setRights(false);
      setResult(null);
      setError("");
    }
  };

  // Extracts product data AND SKU depending on platform
  const extractProductData = (row: any) => {
    let title: any = "", price: any = "", stock: any = "", description: any = "", images: string[] = [], sku: any = "";
    let compareAtPrice: any = "", category: any = "", brand: any = "", tags: any = "", sizeGuide: any = "", weightGrams: any = "";
    let material: any = "", fit: any = "", stretch: any = "", care: any = "", modelSize: any = "", fabricWeightGsm: any = "";
    let variants: { name: any; price: any; stock: any; sku: any; image: any }[] = [];

    if (platform === "shopify") {
      title = row['Title'];
      sku = row['Variant SKU'] || row['SKU'] || "";
      price = row['Variant Price'] || row['Price'] || "";
      stock = row['Variant Inventory Qty'] || row['Stock'] || "";
      description = row['Body (HTML)'] || row['Description'] || "";
      if (row['Image Src']) images.push(row['Image Src']);
    } else if (platform === "woocommerce") {
      title = row['Name'];
      sku = row['SKU'] || "";
      price = row['Regular price'] || row['Price'] || "";
      stock = row['Stock'] || "";
      description = row['Description'] || "";
      if (row['Images']) images = row['Images'].split(',').map((s: string) => s.trim());
    } else if (platform === "etsy") {
      title = row['Title'];
      sku = row['SKU'] || "";
      price = row['Price'] || "";
      stock = row['Quantity'] || "";
      description = row['Description'] || "";
      if (row['Image1']) images.push(row['Image1']);
    } else {
      const g = (k: string) => (mapping[k] ? row[mapping[k]] : "");
      title = g("title");
      sku = g("sku");
      price = g("price");
      stock = g("stock");
      description = g("description");
      if (g("image_url")) images = String(g("image_url")).split(/[,|\n]/).map((x: string) => x.trim()).filter(Boolean);
      // Optional catalogue columns, read by header name without adding more mapping boxes
      const pick = (...names: string[]) => {
        for (const name of names) {
          const key = Object.keys(row).find((k) => k.trim().toLowerCase() === name);
          if (key && String(row[key] ?? "").trim() !== "") return row[key];
        }
        return "";
      };
      compareAtPrice = pick("compare_at_price", "compare at price", "compare price");
      category = g("category") || pick("category");
      brand = pick("brand");
      tags = pick("tags");
      sizeGuide = pick("size_guide", "size guide");
      weightGrams = pick("weight_grams", "weight");
      material = pick("material");
      fit = pick("fit");
      stretch = pick("stretch");
      care = pick("care");
      modelSize = pick("model_size", "model size");
      fabricWeightGsm = pick("fabric_weight_gsm", "fabric weight");
      const list = (v: any) => String(v ?? "").split(";").map((s) => s.trim());
      const names = list(pick("variant_names", "variant name"));
      const prices = list(pick("variant_prices", "variant price"));
      const stocks = list(pick("variant_stocks", "variant stock"));
      const skus = list(pick("variant_skus", "variant sku"));
      const variantImgs = list(pick("variant_images", "variant image"));
      variants = names.map((name, i) => ({ name, price: prices[i] || "", stock: stocks[i] || "", sku: skus[i] || "", image: variantImgs[i] || "" }));
    }
    return { title, sku, price, stock, description, images, compareAtPrice, category, brand, tags, sizeGuide, weightGrams, material, fit, stretch, care, modelSize, fabricWeightGsm, variants };
  };

  // Step 1: read the file and show what will happen, before anything is saved
  const checkFile = () => {
    if (!file) return;
    setError("");
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors.length > 0) return setError(`CSV Error: ${results.errors[0].message}`);
        const rows = results.data as any[];
        if (rows.length === 0) return setError("This file has no products in it.");
        if (rows.length > MAX_IMPORT_ROWS) return setError(`This file has ${rows.length} rows. The limit is ${MAX_IMPORT_ROWS} rows at a time, so please split it.`);
        const headers = (results.meta.fields || []).filter(Boolean) as string[];
        const guessed: Record<string, string> = {};
        for (const [key] of GENERIC_FIELDS) guessed[key] = headers.find((h) => GUESS[key].includes(h.trim().toLowerCase())) || "";
        setMapping(guessed);
        setParsed({ rows, headers });
      },
    });
  };

  // What the preview table shows. It is recalculated whenever the platform or the column choices change.
  const checks = useMemo(() => {
    if (!parsed) return [];
    return parsed.rows.map((r, i) => {
      const raw = extractProductData(r);
      if (platform === "shopify" && !String(raw.title ?? "").trim()) return { line: i + 2, skip: true as const, title: "", price: "", ok: true, reason: "", warnings: [] as string[] };
      const c = validateImportRow(raw);
      return c.ok
        ? { line: i + 2, skip: false as const, title: c.row.title, price: String(c.row.priceKobo / 100), ok: true, reason: "", warnings: c.row.warnings }
        : { line: i + 2, skip: false as const, title: String(raw.title ?? ""), price: "", ok: false, reason: c.reason, warnings: [] as string[] };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed, platform, mapping]);
  const readyCount = checks.filter((c) => !c.skip && c.ok).length;
  const errorCount = checks.filter((c) => !c.skip && !c.ok).length;
  const warnCount = checks.filter((c) => !c.skip && c.ok && c.warnings.length > 0).length;

  const processImport = async () => {
    if (!file || !parsed || !rights) return;
    setIsUploading(true);
    setError("");
    setProgress("Reading file...");

    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");

    const { data: storeData } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
    if (!storeData) return setError("You must create a store first.");

    // 1. Fetch existing products to map against for duplicates
    setProgress("Checking for duplicates...");
    const { data: existingProducts } = await supabase
      .from("products")
      .select("id, sku, title")
      .eq("store_id", storeData.id);

    const existingSkuMap = new Map();
    const existingTitleMap = new Map();
    
    existingProducts?.forEach(p => {
      if (p.sku) existingSkuMap.set(p.sku, p.id);
      existingTitleMap.set(p.title.toLowerCase(), p.id);
    });

    {
      {
        const results = { data: parsed.rows as any[], errors: [] as any[] };
        if (results.errors.length > 0) { setIsUploading(false); return setError(`CSV Error: ${results.errors[0].message}`); }
        const rows = results.data as any[];
        if (rows.length === 0) { setIsUploading(false); return setError("This file has no products in it."); }
        if (rows.length > MAX_IMPORT_ROWS) { setIsUploading(false); return setError(`This file has ${rows.length} rows. The limit is ${MAX_IMPORT_ROWS} rows at a time, so please split it.`); }

        const { data: jobData } = await supabase.from("import_jobs").insert({
          store_id: storeData.id, file_name: file.name, total_rows: rows.length, status: "processing", source_platform: platform
        }).select().single();

        let successCount = 0;
        let skippedCount = 0;
        let updatedCount = 0;
        let missingCategory = 0;
        let missingImage = 0;
        const failures: { row: number; title: string; reason: string }[] = [];
        const processedInThisFile = new Set();

        for (let i = 0; i < rows.length; i++) {
          const raw = extractProductData(rows[i]);
          const line = i + 2; // the header is line 1
          // Shopify exports one extra line per image or variant with no title. Those belong to the product above, so they are not errors.
          if (platform === "shopify" && !String(raw.title ?? "").trim()) continue;

          const check = validateImportRow(raw);
          if (!check.ok) { failures.push({ row: line, title: String(raw.title ?? ""), reason: check.reason }); continue; }
          const data = check.row;

          // Prevent duplicates within the same CSV file
          const fileIdentifier = data.sku || data.title.toLowerCase();
          if (processedInThisFile.has(fileIdentifier)) {
            skippedCount++;
            continue;
          }
          processedInThisFile.add(fileIdentifier);

          // 2. Check for duplicates in the DB
          let existingId = null;
          if (data.sku && existingSkuMap.has(data.sku)) {
            existingId = existingSkuMap.get(data.sku);
          } else if (existingTitleMap.has(data.title.toLowerCase())) {
            existingId = existingTitleMap.get(data.title.toLowerCase());
          }

          const allStored = await copyPictures([...data.images, ...data.variants.map((v) => v.image || "")]);
          const storedImages = allStored.slice(0, data.images.length);
          const productPayload = {
            store_id: storeData.id,
            title: data.title,
            sku: data.sku || null,
            price: data.priceKobo,
            compare_at_price: data.compareAtPriceKobo,
            stock: data.variants.length > 0 ? 0 : data.stock,
            description: data.description,
            image_urls: storedImages,
            category: data.category || null,
            brand: data.brand || null,
            tags: data.tags,
            size_guide: data.sizeGuide || null,
            weight_grams: data.weightGrams,
            options: optionsFromVariants(data.variants.map((v) => v.name)),
            published: false
          };
          const linkImportRow = async (productId: string) => {
            if (!jobData?.id) return;
            const { error } = await supabase.from("import_rows").insert({
              job_id: jobData.id, row_data: { product_id: productId, sku: data.sku, title: data.title }, status: "imported",
            });
            if (error) console.error("Could not link imported product to its job", error);
          };
          const saveVariants = async (productId: string) => {
            await supabase.from("product_variants").delete().eq("product_id", productId);
            if (data.variants.length === 0) return null;
            const rows = data.variants.map((v, idx) => ({
              product_id: productId, name: v.name, price: v.priceKobo, stock: v.stock, sku: v.sku || null,
              image_url: allStored[data.images.length + idx] || null, sort_order: idx,
            }));
            const { error } = await supabase.from("product_variants").insert(rows);
            return error;
          };

          if (existingId) {
            // Handle Duplicate based on User Strategy
            if (duplicateStrategy === "skip") {
              skippedCount++;
              continue; // Skip entirely
            } else if (duplicateStrategy === "update") {
              const { error: upErr } = await supabase.from("products").update({
                price: productPayload.price, compare_at_price: productPayload.compare_at_price, stock: productPayload.stock,
                description: productPayload.description, category: productPayload.category, brand: productPayload.brand,
                tags: productPayload.tags, size_guide: productPayload.size_guide, weight_grams: productPayload.weight_grams,
                image_urls: productPayload.image_urls, options: productPayload.options
              }).eq("id", existingId);
              if (upErr) failures.push({ row: line, title: data.title, reason: upErr.message });
              else {
                const vErr = data.variants.length > 0 ? await saveVariants(existingId) : null;
                if (vErr) failures.push({ row: line, title: data.title, reason: vErr.message });
                else { await linkImportRow(existingId); updatedCount++; if (!data.category) missingCategory++; if (data.images.length === 0) missingImage++; }
              }
            }
          } else {
            // Insert New Product, then its variations
            const { data: inserted, error: insErr } = await supabase.from("products").insert(productPayload).select("id").single();
            if (insErr) failures.push({ row: line, title: data.title, reason: insErr.message });
            else {
              const vErr = data.variants.length > 0 ? await saveVariants(inserted.id) : null;
              if (vErr) {
                await supabase.from("products").delete().eq("id", inserted.id);
                failures.push({ row: line, title: data.title, reason: vErr.message });
              } else { await linkImportRow(inserted.id); successCount++; if (!data.category) missingCategory++; if (data.images.length === 0) missingImage++; }
            }
          }

          setProgress(`Processed ${i + 1} of ${rows.length}...`);
        }

        await supabase.from("import_jobs").update({
          status: failures.length > 0 && successCount + updatedCount === 0 ? "failed" : "completed",
          processed_rows: successCount + updatedCount
        }).eq("id", jobData?.id);

        setResult({ added: successCount, updated: updatedCount, skipped: skippedCount, failed: failures.length, missingCategory, missingImage, failures });
        setProgress("");
        setIsUploading(false);
        setFile(null);
        setParsed(null);
        setRights(false);
      }
    }
  };

  const loadHistory = async (openJobId?: string) => {
    setHistoryBusy(true);
    setHistoryError("");
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) { setHistoryBusy(false); return router.push("/login"); }
    const { data: storeData } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
    if (!storeData) { setHistoryError("You must create a store first."); setHistoryBusy(false); return; }
    const [jobsRes, productsRes] = await Promise.all([
      supabase.from("import_jobs").select("id, file_name, status, total_rows, processed_rows, created_at, source_platform").eq("store_id", storeData.id).order("created_at", { ascending: true }),
      supabase.from("products").select("id, title, price, stock, published, created_at, product_variants ( id )").eq("store_id", storeData.id).order("created_at", { ascending: false }),
    ]);
    if (jobsRes.error || productsRes.error) {
      console.error(jobsRes.error || productsRes.error);
      setHistoryError("Could not load import history. Please try again.");
      setHistoryBusy(false);
      return;
    }
    const jobs = (jobsRes.data || []) as any[];
    const jobIds = jobs.map((j) => j.id);
    let rows: any[] = [];
    if (jobIds.length > 0) {
      const { data: rowData } = await supabase.from("import_rows").select("job_id, row_data").in("job_id", jobIds);
      rows = rowData || [];
    }
    const products = (productsRes.data || []) as HistoryProduct[];
    const byId = new Map(products.map((p) => [p.id, p]));
    const built: ImportHistoryJob[] = jobs.map((job, idx) => {
      const linked = rows.filter((r) => r.job_id === job.id).map((r) => r.row_data?.product_id).filter(Boolean).map((id) => byId.get(id)).filter(Boolean) as HistoryProduct[];
      let list = linked;
      if (list.length === 0) {
        // Older imports did not save row links, so match the products made during that import window instead.
        const start = new Date(job.created_at).getTime();
        const next = jobs[idx + 1];
        const end = next ? new Date(next.created_at).getTime() : start + 10 * 60 * 1000;
        list = products.filter((p) => { const t = new Date(p.created_at).getTime(); return t >= start && t < end; });
      }
      return { ...job, products: list, legacy: linked.length === 0 && list.length > 0 };
    }).reverse();
    setHistoryJobs(built);
    const target = openJobId !== undefined ? openJobId : built.some((j) => j.id === historyOpen) ? historyOpen : built[0]?.id ?? null;
    setHistoryOpen(target);
    setHistorySelected([]);
    setHistoryBusy(false);
  };

  const selectedHistoryJob = historyJobs?.find((j) => j.id === historyOpen) || null;

  const historySetPublished = async (published: boolean) => {
    const ids = historySelected;
    if (ids.length === 0) return;
    const changed = (selectedHistoryJob?.products || []).filter((p) => ids.includes(p.id) && !!p.published !== published);
    if (changed.length === 0) { setHistoryNote(published ? "Already published" : "Already in drafts"); return; }
    setHistoryBusy(true); setHistoryError(""); setHistoryNote("");
    const { error } = await supabase.from("products").update({ published }).in("id", changed.map((p) => p.id));
    if (error) { console.error(error); setHistoryError("Could not update those products. Please try again."); setHistoryBusy(false); return; }
    setHistoryNote(published ? `Published ${changed.length} product${changed.length === 1 ? "" : "s"}.` : `Moved ${changed.length} product${changed.length === 1 ? "" : "s"} to drafts.`);
    await loadHistory(historyOpen || undefined);
  };

  const historyDelete = async () => {
    setConfirmHistoryDelete(false);
    const ids = [...historySelected];
    const jobId = historyOpen;
    if (ids.length === 0) return;
    setHistoryBusy(true); setHistoryError(""); setHistoryNote("");
    const { error } = await supabase.from("products").delete().in("id", ids);
    if (error) { console.error(error); setHistoryError("Could not delete those products. Please try again."); setHistoryBusy(false); return; }
    if (jobId) await Promise.all(ids.map((productId) => supabase.from("import_rows").delete().eq("job_id", jobId).contains("row_data", { product_id: productId })));
    setHistoryNote(`Deleted ${ids.length} product${ids.length === 1 ? "" : "s"}. The updated catalogue can be imported now.`);
    await loadHistory(jobId || undefined);
  };

  const downloadFile = (name: string, text: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const downloadErrors = () => result && downloadFile("parrel-import-errors.csv", toCsv(["Line in your file", "Title", "Why it was not imported"], result.failures.map((f) => [f.row, f.title, f.reason])));
  const downloadTemplate = () => downloadFile("parrel-import-template.csv", toCsv(["title", "sku", "price", "stock", "description", "image_url"], [["Ankara dress", "AD-001", "15000", "4", "Soft cotton Ankara dress", "https://example.com/dress.jpg"]]));

  const handleApiConnect = (provider: string) => {
    setApiConnecting(provider);
    setTimeout(() => {
      setApiConnecting(null);
      setApiSuccess(provider);
    }, 2000);
  };

  return (
    <div className="max-w-4xl mx-auto w-full pb-24 md:pb-8">
      {isNewStore && (
        <div className="bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-400 p-4 rounded-2xl mb-6 border border-green-200 dark:border-green-900/50">
          <p className="font-semibold text-sm md:text-base">Store created successfully! 🎉</p>
          <p className="text-xs md:text-sm mt-1">You can now bring your existing catalog over from another platform.</p>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center gap-4 mb-8">
        <button onClick={() => router.push("/dashboard/products")} className="p-2 rounded-full hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors self-start ui-glass">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
        </button>
        <div>
          <h1 className="text-[22px] md:text-[26px] font-extrabold tracking-tight">Import Products</h1>
          <p className="text-gray-500 text-sm">Bring your store to Parrel in seconds.</p>
        </div>
      </div>

      <div className="ui-seg mb-8 max-w-lg">
        <button onClick={() => setActiveTab("csv")} className={`flex-1 py-2 px-2 text-sm font-bold rounded-lg transition-colors whitespace-nowrap ${activeTab === "csv" ? "bg-white dark:bg-black shadow-sm text-black dark:text-white" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}>
          CSV Upload
        </button>
        <button onClick={() => setActiveTab("api")} className={`flex-1 py-2 px-2 text-sm font-bold rounded-lg transition-colors whitespace-nowrap ${activeTab === "api" ? "bg-white dark:bg-black shadow-sm text-black dark:text-white" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}>
          Direct Connect (API)
        </button>
        <button onClick={() => { setActiveTab("history"); setHistoryNote(""); if (historyJobs === null) loadHistory(); }} className={`flex-1 py-2 px-2 text-sm font-bold rounded-lg transition-colors whitespace-nowrap ${activeTab === "history" ? "bg-white dark:bg-black shadow-sm text-black dark:text-white" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}>
          Import history
        </button>
      </div>

      {activeTab === "csv" && (
        <div className="p-6 md:p-10 animate-in fade-in duration-300 ui-card">
          <div className="mb-8">
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-3">1. Select your current platform</label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {['shopify', 'woocommerce', 'etsy', 'generic'].map((p) => (
                <button key={p} onClick={() => { setPlatform(p); setParsed(null); }} className={`py-3 px-2 rounded-xl text-sm font-semibold capitalize border-2 transition-all ${platform === p ? 'border-black dark:border-white bg-gray-50 dark:bg-gray-800' : 'border-gray-200 dark:border-gray-800 text-gray-500 hover:border-gray-300 dark:hover:border-gray-700'}`}>
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-8">
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-3">2. Duplicate Handling Strategy</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="duplicate" value="skip" checked={duplicateStrategy === "skip"} onChange={() => setDuplicateStrategy("skip")} className="w-4 h-4 text-blue-600 focus:ring-blue-500" />
                <span className="text-sm">Skip Duplicates (Recommended)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="duplicate" value="update" checked={duplicateStrategy === "update"} onChange={() => setDuplicateStrategy("update")} className="w-4 h-4 text-blue-600 focus:ring-blue-500" />
                <span className="text-sm">Update Stock/Price of Existing</span>
              </label>
            </div>
            <p className="text-xs text-gray-500 mt-2">We match products by their SKU, or by Title if no SKU is provided.</p>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-3">3. Upload your CSV</label>
            {result && (
              <div className="bg-gray-50 dark:bg-black/30 border border-gray-200 dark:border-gray-800 p-4 rounded-2xl mb-4 space-y-3">
                <p className="font-bold">Import finished</p>
                <div className="grid grid-cols-4 gap-2 text-center text-sm">
                  {[["Added", result.added], ["Updated", result.updated], ["Skipped", result.skipped], ["Failed", result.failed]].map(([l, n]) => (
                    <div key={l as string} className="py-2 ui-inset"><p className="text-xl font-black">{n as number}</p><p className="text-[11px] uppercase tracking-wider text-gray-500">{l}</p></div>
                  ))}
                </div>
                <p className="text-xs text-gray-500">
                  {result.added > 0 ? "Added products are drafts. " : ""}
                  {result.missingCategory > 0 || result.missingImage > 0
                    ? `Some products still need ${[result.missingCategory > 0 ? "a category" : "", result.missingImage > 0 ? "an image" : ""].filter(Boolean).join(" and ")}. Add what is missing, then publish from the Products page.`
                    : `Categories, details and pictures from your file were saved${result.added > 0 ? "; publish them from the Products page." : "."}`}
                </p>
                {result.failed > 0 && (
                  <div className="space-y-2">
                    <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 max-h-32 overflow-y-auto">{result.failures.slice(0, 8).map((f, i) => <li key={i}>Line {f.row}{f.title ? ` (${f.title})` : ""}: {f.reason}</li>)}{result.failed > 8 && <li>and {result.failed - 8} more in the error file.</li>}</ul>
                    <button onClick={downloadErrors} className="h-9 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-sm font-semibold">Download error file</button>
                  </div>
                )}
                <button onClick={() => router.push("/dashboard/products")} className="h-10 px-5 rounded-full ui-btn text-sm font-bold">Go to products</button>
              </div>
            )}
            {error && <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-4 rounded-2xl text-sm mb-4">{error}</div>}
            
            {isUploading ? (
              <div className="text-center py-10 bg-gray-50 dark:bg-black/30 rounded-2xl border border-gray-200 dark:border-gray-800">
                <div className="animate-spin w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
                <p className="font-semibold text-lg">{progress}</p>
              </div>
            ) : (
              <div className="space-y-4">
                <input type="file" accept=".csv" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
                <div onClick={() => fileInputRef.current?.click()} className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-2xl p-10 text-center cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  {file ? (
                    <div className="flex items-center justify-center gap-2 text-blue-600 dark:text-blue-400 font-semibold">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                      {file.name}
                    </div>
                  ) : (
                    <div>
                      <p className="text-gray-600 dark:text-gray-300 font-medium mb-1">Click to select a CSV file</p>
                      <p className="text-gray-400 text-xs">Export your products from {platform} to get started.</p>
                      <p className="text-gray-400 text-xs mt-1">Up to 2,000 rows and 10 MB per file. <span role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); downloadTemplate(); }} className="underline font-semibold">Download a template</span></p>
                    </div>
                  )}
                </div>
                {!parsed ? (
                  <button onClick={checkFile} disabled={!file} className="w-full ui-btn py-3.5 font-bold disabled:opacity-50">
                    Check file
                  </button>
                ) : (
                  <div className="space-y-4">
                    {platform === "generic" && (
                      <div className="ui-card-sm p-4">
                        <p className="font-bold text-sm mb-1">Match your columns</p>
                        <p className="text-xs text-gray-500 mb-3">We guessed from your column names. Change any that look wrong.</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {GENERIC_FIELDS.map(([key, label]) => (
                            <label key={key} className="text-xs font-semibold text-gray-600 dark:text-gray-300">{label}{key === "title" || key === "price" ? " (required)" : ""}
                              <select value={mapping[key] || ""} onChange={(e) => setMapping((m) => ({ ...m, [key]: e.target.value }))} className="mt-1 w-full h-10 rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent px-2 text-sm font-normal">
                                <option value="">Not in my file</option>
                                {parsed.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                              </select>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-2 text-center text-sm">
                      {[["Ready", readyCount, "text-green-600"], ["Errors", errorCount, "text-red-500"], ["Warnings", warnCount, "text-amber-600"]].map(([l, n, c]) => (
                        <div key={l as string} className="bg-gray-50 dark:bg-black/30 rounded-lg py-2"><p className={`text-xl font-black ${c}`}>{n as number}</p><p className="text-[11px] uppercase tracking-wider text-gray-500">{l}</p></div>
                      ))}
                    </div>
                    <div className="overflow-x-auto ui-card-sm">
                      <table className="w-full text-xs whitespace-nowrap">
                        <thead><tr className="text-left uppercase tracking-wider text-gray-500 bg-gray-50 dark:bg-black/30"><th className="p-2">Line</th><th className="p-2">Title</th><th className="p-2">Price</th><th className="p-2">Check</th></tr></thead>
                        <tbody>{checks.filter((c) => !c.skip).slice(0, 15).map((c) => (
                          <tr key={c.line} className="border-t border-gray-100 dark:border-gray-800">
                            <td className="p-2">{c.line}</td><td className="p-2 max-w-[180px] break-words">{c.title || "No title"}</td><td className="p-2">{c.price}</td>
                            <td className={`p-2 ${c.ok ? (c.warnings.length ? "text-amber-600" : "text-green-600") : "text-red-500"}`}>{c.ok ? (c.warnings[0] || "Ready") : c.reason}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                    {readyCount + errorCount > 15 && <p className="text-xs text-gray-500">Showing the first 15 products. Rows with errors are skipped and listed in the error file after the import.</p>}
                    <label className="flex items-start gap-2 text-sm cursor-pointer">
                      <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-1 w-4 h-4" />
                      <span>I own the rights to these products and images, and they follow the community guidelines and seller policy.</span>
                    </label>
                    <button onClick={processImport} disabled={!rights || readyCount === 0} className="w-full ui-btn py-3.5 font-bold disabled:opacity-50">
                      Import {readyCount} product{readyCount === 1 ? "" : "s"}
                    </button>
                    <button onClick={() => { setParsed(null); setRights(false); }} className="w-full text-sm font-semibold text-gray-500">Choose different settings or file</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "api" && (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-4 rounded-2xl mb-6 border border-blue-200 dark:border-blue-900/50 text-sm">
            <strong>Note:</strong> Direct Connection requires you to authorize Parrel on the respective platform. Once authorized, we will automatically pull your products, variants, and images.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-6 flex items-center justify-between ui-card">
              <div>
                <h3 className="font-bold text-lg">Shopify</h3>
                <p className="text-xs text-gray-500 mt-1">Sync your entire catalog automatically.</p>
              </div>
              <button onClick={() => handleApiConnect("Shopify")} disabled={apiConnecting === "Shopify" || apiSuccess === "Shopify"} className={`h-11 px-5 rounded-full inline-flex items-center justify-center text-sm font-semibold transition-colors ${apiSuccess === "Shopify" ? 'bg-green-100 text-green-700' : 'bg-[#95BF47] text-white hover:bg-[#86ad3f]'}`}>
                {apiConnecting === "Shopify" ? "Connecting..." : apiSuccess === "Shopify" ? "Connected!" : "Connect"}
              </button>
            </div>

            <div className="p-6 flex items-center justify-between ui-card">
              <div>
                <h3 className="font-bold text-lg">WooCommerce</h3>
                <p className="text-xs text-gray-500 mt-1">Import directly via REST API.</p>
              </div>
              <button onClick={() => handleApiConnect("WooCommerce")} disabled={apiConnecting === "WooCommerce" || apiSuccess === "WooCommerce"} className={`h-11 px-5 rounded-full inline-flex items-center justify-center text-sm font-semibold transition-colors ${apiSuccess === "WooCommerce" ? 'bg-green-100 text-green-700' : 'bg-[#96588A] text-white hover:bg-[#854b7a]'}`}>
                {apiConnecting === "WooCommerce" ? "Connecting..." : apiSuccess === "WooCommerce" ? "Connected!" : "Connect"}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === "history" && (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="p-6 md:p-8 ui-card">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
              <div>
                <h2 className="text-lg font-bold">Import history</h2>
                <p className="text-sm text-gray-500 mt-1">Open an import to manage the products it brought in.</p>
              </div>
              <button onClick={() => loadHistory(historyOpen || undefined)} disabled={historyBusy} className="h-9 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-sm font-semibold disabled:opacity-40">Refresh</button>
            </div>
            {historyError && <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-4 rounded-2xl text-sm mb-4">{historyError}</div>}
            {historyNote && <div className="bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 p-4 rounded-2xl text-sm mb-4">{historyNote}</div>}
            {historyBusy && historyJobs === null ? (
              <div className="text-center py-10 text-sm text-gray-500">Loading import history...</div>
            ) : !historyJobs || historyJobs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center">
                <p className="font-semibold">No imports yet</p>
                <p className="text-sm text-gray-500 mt-1">Use CSV Upload to bring your first catalogue in.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {historyJobs.map((job) => {
                  const open = historyOpen === job.id;
                  const count = job.products.length;
                  const allSelected = count > 0 && job.products.every((p) => historySelected.includes(p.id));
                  return (
                    <div key={job.id} className="rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                      <button onClick={() => { setHistoryOpen(open ? null : job.id); setHistorySelected([]); setHistoryNote(""); }} className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                        <div className="min-w-0">
                          <p className="font-bold truncate">{job.file_name || "Imported products"}</p>
                          <p className="text-xs text-gray-500 mt-1">{new Date(job.created_at).toLocaleString()} · {job.source_platform || "file"} · {job.status || "done"}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold">{count} product{count === 1 ? "" : "s"}</p>
                          <p className="text-xs text-gray-500">{job.processed_rows ?? 0}{job.total_rows ? ` of ${job.total_rows}` : ""} saved</p>
                        </div>
                      </button>
                      {open && (
                        <div className="p-4 border-t border-gray-200 dark:border-gray-800">
                          {job.legacy && <p className="text-xs text-amber-600 dark:text-amber-400 mb-3">Older import: products are matched by the import time window.</p>}
                          {count === 0 ? (
                            <p className="text-sm text-gray-500">No products from this import are in your store now.</p>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center gap-3 mb-3">
                                <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                                  <input type="checkbox" checked={allSelected} onChange={() => setHistorySelected(allSelected ? [] : job.products.map((p) => p.id))} className="w-4 h-4 rounded" />
                                  Select all
                                </label>
                                <span className="text-sm text-gray-500 ml-auto">{historySelected.length} selected</span>
                              </div>
                              <div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden">
                                {job.products.map((p) => (
                                  <label key={p.id} className="flex items-center gap-3 px-3 py-2.5 text-sm cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/40">
                                    <input type="checkbox" checked={historySelected.includes(p.id)} onChange={() => setHistorySelected((s) => s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id])} className="w-4 h-4 rounded shrink-0" />
                                    <span className="min-w-0 flex-1">
                                      <span className="font-semibold block truncate">{p.title}</span>
                                      <span className="text-xs text-gray-500">{formatPrice(p.price)} · {p.published ? "Published" : "Draft"} · {(p.product_variants?.length || 0)} variation{(p.product_variants?.length || 0) === 1 ? "" : "s"}</span>
                                    </span>
                                  </label>
                                ))}
                              </div>
                              <div className="flex flex-wrap gap-2 mt-4">
                                <button onClick={() => historySetPublished(true)} disabled={historyBusy || historySelected.length === 0} className="h-9 px-3 rounded-full text-sm font-semibold border border-gray-300 dark:border-gray-700 disabled:opacity-40">Publish</button>
                                <button onClick={() => historySetPublished(false)} disabled={historyBusy || historySelected.length === 0} className="h-9 px-3 rounded-full text-sm font-semibold border border-gray-300 dark:border-gray-700 disabled:opacity-40">Drafts</button>
                                <button onClick={() => setConfirmHistoryDelete(true)} disabled={historyBusy || historySelected.length === 0} className="h-9 px-3 rounded-full text-sm font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/60 disabled:opacity-40">Delete</button>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {confirmHistoryDelete && (
        <ChoiceSheet
          title={`Delete ${historySelected.length} product${historySelected.length === 1 ? "" : "s"}?`}
          message="This removes the selected products and their variations from your store. You can import the updated catalogue after."
          choices={[{ label: "Delete", danger: true, onClick: historyDelete }]}
          onClose={() => setConfirmHistoryDelete(false)}
        />
      )}
    </div>
  );
}

export default function ImportPage() {
  return (
    <Suspense fallback={null}>
      <ImportContent />
    </Suspense>
  );
}
