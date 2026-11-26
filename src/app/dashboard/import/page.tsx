"use client";
import { getAuthUser } from "@/lib/auth";

import { useState, useRef, Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import Papa from "papaparse";

function ImportContent() {
  const [activeTab, setActiveTab] = useState<"csv" | "api">("csv");
  
  // CSV State
  const [file, setFile] = useState<File | null>(null);
  const [platform, setPlatform] = useState("shopify");
  const [duplicateStrategy, setDuplicateStrategy] = useState("skip"); // "skip" or "update"
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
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
      setFile(selectedFile);
      setError("");
    }
  };

  // Extracts product data AND SKU depending on platform
  const extractProductData = (row: any) => {
    let title = "", price = 0, stock = 0, description = "", images: string[] = [], sku = "";

    if (platform === "shopify") {
      title = row['Title'];
      sku = row['Variant SKU'] || row['SKU'] || "";
      price = parseFloat(row['Variant Price'] || row['Price'] || "0");
      stock = parseInt(row['Variant Inventory Qty'] || row['Stock'] || "0");
      description = row['Body (HTML)'] || row['Description'] || "";
      if (row['Image Src']) images.push(row['Image Src']);
    } else if (platform === "woocommerce") {
      title = row['Name'];
      sku = row['SKU'] || "";
      price = parseFloat(row['Regular price'] || row['Price'] || "0");
      stock = parseInt(row['Stock'] || "0");
      description = row['Description'] || "";
      if (row['Images']) images = row['Images'].split(',').map((s: string) => s.trim());
    } else if (platform === "etsy") {
      title = row['Title'];
      sku = row['SKU'] || "";
      price = parseFloat(row['Price'] || "0");
      stock = parseInt(row['Quantity'] || "0");
      description = row['Description'] || "";
      if (row['Image1']) images.push(row['Image1']);
    } else {
      title = row['title'] || row['Title'] || row['Name'];
      sku = row['sku'] || row['SKU'] || "";
      price = parseFloat(row['price'] || row['Price'] || "0");
      stock = parseInt(row['stock'] || row['Stock'] || "0");
      description = row['description'] || row['Description'] || "";
      if (row['image_url']) images.push(row['image_url']);
    }
    return { title, sku, price, stock, description, images };
  };

  const processImport = async () => {
    if (!file) return;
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

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        if (results.errors.length > 0) return setError(`CSV Error: ${results.errors[0].message}`);
        const rows = results.data as any[];
        
        const { data: jobData } = await supabase.from("import_jobs").insert({
          store_id: storeData.id, file_name: file.name, total_rows: rows.length, status: "processing", source_platform: platform
        }).select().single();

        let successCount = 0;
        let skippedCount = 0;
        let updatedCount = 0;
        const processedInThisFile = new Set();

        for (let i = 0; i < rows.length; i++) {
          const data = extractProductData(rows[i]);
          if (!data.title || isNaN(data.price)) continue;
          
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
            price: Math.round(data.price * 100),
            stock: isNaN(data.stock) ? 0 : data.stock,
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
              await supabase.from("products").update({
                price: productPayload.price,
                stock: productPayload.stock,
                description: productPayload.description
              }).eq("id", existingId);
              updatedCount++;
            }
          } else {
            // Insert New Product
            const { error } = await supabase.from("products").insert(productPayload);
            if (!error) successCount++;
          }
          
          setProgress(`Processed ${i + 1} of ${rows.length}...`);
        }

        await supabase.from("import_jobs").update({ 
          status: "completed", 
          processed_rows: successCount + updatedCount 
        }).eq("id", jobData?.id);

        setProgress(`Import complete! Added: ${successCount} | Updated: ${updatedCount} | Skipped: ${skippedCount}`);
        setTimeout(() => router.push("/dashboard/products"), 3000);
      }
    });
  };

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
                <button key={p} onClick={() => setPlatform(p)} className={`py-3 px-2 rounded-xl text-sm font-semibold capitalize border-2 transition-all ${platform === p ? 'border-black dark:border-white bg-gray-50 dark:bg-gray-800' : 'border-gray-200 dark:border-gray-800 text-gray-500 hover:border-gray-300 dark:hover:border-gray-700'}`}>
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
                    </div>
                  )}
                </div>
                <button onClick={processImport} disabled={!file} className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors">
                  Start Import
                </button>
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
