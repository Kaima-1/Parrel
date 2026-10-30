"use client";

import { useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Papa from "papaparse";

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const router = useRouter();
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

  const processImport = async () => {
    if (!file) return;
    setIsUploading(true);
    setError("");
    setProgress("Reading file...");

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError("Not authenticated.");
      setIsUploading(false);
      return;
    }

    const { data: storeData } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
    if (!storeData) {
      setError("You must create a store before importing products.");
      setIsUploading(false);
      return;
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        if (results.errors.length > 0) {
          setError(`CSV Parsing Error: ${results.errors[0].message}`);
          setIsUploading(false);
          return;
        }

        const rows = results.data as any[];
        if (rows.length === 0) {
          setError("The CSV file is empty.");
          setIsUploading(false);
          return;
        }

        setProgress(`Found ${rows.length} rows. Processing...`);

        let successCount = 0;
        
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const title = row.title || row.Title;
          const rawPrice = row.price || row.Price;
          const rawStock = row.stock || row.Stock || 0;
          const description = row.description || row.Description || "";

          if (!title || !rawPrice) continue;

          const price = Math.round(parseFloat(rawPrice) * 100); 
          const stock = parseInt(rawStock);

          const { error: prodError } = await supabase.from("products").insert({
            store_id: storeData.id,
            title: title,
            price: price,
            stock: stock,
            description: description,
            published: false 
          });

          if (!prodError) successCount++;
          
          setProgress(`Processed ${i + 1} of ${rows.length} products...`);
        }

        setProgress(`Successfully imported ${successCount} products!`);
        setTimeout(() => {
          router.push("/dashboard/products");
        }, 2000);
      },
      error: (error) => {
        setError(`Error reading file: ${error.message}`);
        setIsUploading(false);
      }
    });
  };

  return (
    <div className="max-w-3xl mx-auto w-full">
      <div className="flex items-center gap-4 mb-8">
        <button onClick={() => router.push("/dashboard/products")} className="p-2 bg-white dark:bg-[#16181C] rounded-full border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
        </button>
        <h1 className="text-2xl font-bold">Import Products</h1>
      </div>

      <div className="bg-white dark:bg-[#16181C] rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 md:p-10 transition-colors">
        
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-10 h-10 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
          </div>
          <h2 className="text-xl font-bold mb-2">Upload your CSV</h2>
          <p className="text-gray-500 dark:text-gray-400 text-sm max-w-md mx-auto">
            Export your products from Shopify or WooCommerce and upload the CSV file here. Imported products will be saved as drafts.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-4 rounded-xl text-sm mb-6 border border-red-100 dark:border-red-900/50">
            {error}
          </div>
        )}

        {isUploading ? (
          <div className="text-center py-8">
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
                  <p className="text-gray-600 dark:text-gray-300 font-medium mb-1">Click to select a file</p>
                  <p className="text-gray-400 text-xs">CSV only (max 10MB)</p>
                </div>
              )}
            </div>
            <button onClick={processImport} disabled={!file} className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
              Start Import
            </button>
          </div>
        )}
      </div>
    </div>
  );
}