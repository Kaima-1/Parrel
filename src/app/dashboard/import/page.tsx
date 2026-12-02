"use client";
import { getAuthUser } from "@/lib/auth";

import { useState, useRef, useMemo, Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import Papa from "papaparse";
import { MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, toCsv, validateImportRow } from "@/lib/importRules";

const GENERIC_FIELDS = [["title", "Title"], ["sku", "SKU"], ["price", "Price"], ["stock", "Stock"], ["description", "Description"], ["image_url", "Image link"]] as const;
const GUESS: Record<string, string[]> = { title: ["title", "name", "product name", "product"], sku: ["sku", "variant sku", "code"], price: ["price", "regular price", "variant price", "amount"], stock: ["stock", "quantity", "qty", "inventory"], description: ["description", "body (html)", "details"], image_url: ["image_url", "image", "image src", "images", "image link", "photo"] };

function ImportContent() {
  const [activeTab, setActiveTab] = useState<"csv" | "api">("csv");
  
  // CSV State
  const [file, setFile] = useState<File | null>(null);
  const [platform, setPlatform] = useState("shopify");
  const [duplicateStrategy, setDuplicateStrategy] = useState("skip"); // "skip" or "update"
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<null | { added: number; updated: number; skipped: number; failed: number; copied?: number; kept?: number; failures: { row: number; title: string; reason: string }[] }>(null);
  const [parsed, setParsed] = useState<null | { rows: any[]; headers: string[] }>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [rights, setRights] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // API State
  const [apiConnecting, setApiConnecting] = useState<string | null>(null);
  const [apiSuccess, setApiSuccess] = useState<string | null>(null);
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const isNewStore = searchParams.get("newStore") === "true";
  const supabase = createClient();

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
    }
    return { title, sku, price, stock, description, images };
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
        const failures: { row: number; title: string; reason: string }[] = [];
        const processedInThisFile = new Set();
        // Pictures are copied into Parrel's own storage so products never depend on another website. A picture that cannot be copied keeps its original link.
        const copyCache = new Map<string, string>();
        let copiedCount = 0, keptCount = 0, copyOff = false;
        const { data: { session } } = await supabase.auth.getSession();
        const copyOne = async (u: string): Promise<string> => {
          if (copyOff || !/^https:\/\//i.test(u) || /\/storage\/v1\/object\/public\//.test(u)) return u;
          const hit = copyCache.get(u); if (hit) return hit;
          try {
            const res = await fetch("/api/import/image", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` }, body: JSON.stringify({ url: u }) });
            if (res.status === 501) { copyOff = true; return u; }
            if (!res.ok) { keptCount++; return u; }
            const { publicUrl } = await res.json();
            copyCache.set(u, publicUrl); copiedCount++;
            return publicUrl;
          } catch { keptCount++; return u; }
        };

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

          const productPayload = {
            store_id: storeData.id,
            title: data.title,
            sku: data.sku || null,
            price: data.priceKobo,
            stock: data.stock,
            description: data.description,
            image_urls: data.images,
            published: false
          };

          if (existingId) {
            // Handle Duplicate based on User Strategy
            if (duplicateStrategy === "skip") {
              skippedCount++;
              continue; // Skip entirely
            } else if (duplicateStrategy === "update") {
              // Update stock, price, and description of the existing product
              const { error: upErr } = await supabase.from("products").update({
                price: productPayload.price,
                stock: productPayload.stock,
                description: productPayload.description
              }).eq("id", existingId);
              if (upErr) failures.push({ row: line, title: data.title, reason: upErr.message });
              else updatedCount++;
            }
          } else {
            // Insert New Product
            setProgress(`Copying pictures for ${data.title}...`);
            productPayload.image_urls = await Promise.all((data.images || []).slice(0, 8).map(copyOne));
            const { error: insErr } = await supabase.from("products").insert(productPayload);
            if (insErr) failures.push({ row: line, title: data.title, reason: insErr.message });
            else successCount++;
          }

          setProgress(`Processed ${i + 1} of ${rows.length}...`);
        }

        await supabase.from("import_jobs").update({
          status: failures.length > 0 && successCount + updatedCount === 0 ? "failed" : "completed",
          processed_rows: successCount + updatedCount
        }).eq("id", jobData?.id);

        setResult({ added: successCount, updated: updatedCount, skipped: skippedCount, failed: failures.length, copied: copiedCount, kept: keptCount, failures });
        setProgress("");
        setIsUploading(false);
        setFile(null);
        setParsed(null);
        setRights(false);
      }
    }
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
        <div className="bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-400 p-4 rounded-xl mb-6 border border-green-200 dark:border-green-900/50">
          <p className="font-semibold text-sm md:text-base">Store created successfully! 🎉</p>
          <p className="text-xs md:text-sm mt-1">You can now bring your existing catalog over from another platform.</p>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center gap-4 mb-8">
        <button onClick={() => router.push("/dashboard/products")} className="p-2 bg-white dark:bg-[#0A084B] rounded-full border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors self-start">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
        </button>
        <div>
          <h1 className="text-2xl font-bold">Import Products</h1>
          <p className="text-gray-500 text-sm">Bring your store to Parrel in seconds.</p>
        </div>
      </div>

      <div className="flex p-1 bg-gray-200/50 dark:bg-[#0A084B] rounded-xl mb-8 max-w-sm">
        <button onClick={() => setActiveTab("csv")} className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${activeTab === "csv" ? "bg-white dark:bg-black shadow-sm text-black dark:text-white" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}>
          CSV Upload
        </button>
        <button onClick={() => setActiveTab("api")} className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${activeTab === "api" ? "bg-white dark:bg-black shadow-sm text-black dark:text-white" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}>
          Direct Connect (API)
        </button>
      </div>

      {activeTab === "csv" && (
        <div className="bg-white dark:bg-[#0A084B] rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 md:p-10 animate-in fade-in duration-300">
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
              <div className="bg-gray-50 dark:bg-black/30 border border-gray-200 dark:border-gray-800 p-4 rounded-xl mb-4 space-y-3">
                <p className="font-bold">Import finished</p>
                {(result.copied || result.kept) ? <p className="text-xs text-gray-500">{result.copied || 0} picture{result.copied === 1 ? "" : "s"} saved to Parrel{result.kept ? `, ${result.kept} could not be copied and keep their original link` : ""}.</p> : null}
                <div className="grid grid-cols-4 gap-2 text-center text-sm">
                  {[["Added", result.added], ["Updated", result.updated], ["Skipped", result.skipped], ["Failed", result.failed]].map(([l, n]) => (
                    <div key={l as string} className="bg-white dark:bg-[#0A084B] rounded-lg py-2"><p className="text-xl font-black">{n as number}</p><p className="text-[11px] uppercase tracking-wider text-gray-500">{l}</p></div>
                  ))}
                </div>
                <p className="text-xs text-gray-500">Added products are drafts. Add a category and an image to each one, then publish them from the Products page.</p>
                {result.failed > 0 && (
                  <div className="space-y-2">
                    <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-1 max-h-32 overflow-y-auto">{result.failures.slice(0, 8).map((f, i) => <li key={i}>Line {f.row}{f.title ? ` (${f.title})` : ""}: {f.reason}</li>)}{result.failed > 8 && <li>and {result.failed - 8} more in the error file.</li>}</ul>
                    <button onClick={downloadErrors} className="h-9 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-sm font-semibold">Download error file</button>
                  </div>
                )}
                <button onClick={() => router.push("/dashboard/products")} className="h-10 px-5 rounded-full bg-black text-white dark:bg-white dark:text-black text-sm font-bold">Go to products</button>
              </div>
            )}
            {error && <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-4 rounded-xl text-sm mb-4">{error}</div>}
            
            {isUploading ? (
              <div className="text-center py-10 bg-gray-50 dark:bg-black/30 rounded-3xl border border-gray-200 dark:border-gray-800">
                <div className="animate-spin w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
                <p className="font-semibold text-lg">{progress}</p>
              </div>
            ) : (
              <div className="space-y-4">
                <input type="file" accept=".csv" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
                <div onClick={() => fileInputRef.current?.click()} className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-3xl p-10 text-center cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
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
                  <button onClick={checkFile} disabled={!file} className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors">
                    Check file
                  </button>
                ) : (
                  <div className="space-y-4">
                    {platform === "generic" && (
                      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 p-4">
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
                    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                      <table className="w-full text-xs whitespace-nowrap">
                        <thead><tr className="text-left uppercase tracking-wider text-gray-500 bg-gray-50 dark:bg-black/30"><th className="p-2">Line</th><th className="p-2">Title</th><th className="p-2">Price</th><th className="p-2">Check</th></tr></thead>
                        <tbody>{checks.filter((c) => !c.skip).slice(0, 15).map((c) => (
                          <tr key={c.line} className="border-t border-gray-100 dark:border-gray-800">
                            <td className="p-2">{c.line}</td><td className="p-2 max-w-[180px] truncate">{c.title || "No title"}</td><td className="p-2">{c.price}</td>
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
                    <button onClick={processImport} disabled={!rights || readyCount === 0} className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors">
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
          <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-4 rounded-xl mb-6 border border-blue-200 dark:border-blue-900/50 text-sm">
            <strong>Note:</strong> Direct Connection requires you to authorize Parrel on the respective platform. Once authorized, we will automatically pull your products, variants, and images.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#0A084B] p-6 rounded-3xl border border-gray-200 dark:border-gray-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg">Shopify</h3>
                <p className="text-xs text-gray-500 mt-1">Sync your entire catalog automatically.</p>
              </div>
              <button onClick={() => handleApiConnect("Shopify")} disabled={apiConnecting === "Shopify" || apiSuccess === "Shopify"} className={`h-11 px-5 rounded-full inline-flex items-center justify-center text-sm font-semibold transition-colors ${apiSuccess === "Shopify" ? 'bg-green-100 text-green-700' : 'bg-[#95BF47] text-white hover:bg-[#86ad3f]'}`}>
                {apiConnecting === "Shopify" ? "Connecting..." : apiSuccess === "Shopify" ? "Connected!" : "Connect"}
              </button>
            </div>

            <div className="bg-white dark:bg-[#0A084B] p-6 rounded-3xl border border-gray-200 dark:border-gray-800 flex items-center justify-between">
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
