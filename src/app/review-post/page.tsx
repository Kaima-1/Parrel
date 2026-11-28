"use client";
import { getAuthUser } from "@/lib/auth";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Toast from "@/components/ui/Toast";
import { createPost, MAX_CAPTION } from "@/lib/posts";
import { productImages } from "@/lib/format";

const MAX_PHOTOS = 4;

/** A buyer shares a post about a product they received. The product is tagged and the post shows a verified purchase badge. */
export default function ReviewPost() {
  const router = useRouter();
  const supabase = createClient();
  const [product, setProduct] = useState<any>(null);
  const [me, setMe] = useState<string | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    (async () => {
      const id = new URLSearchParams(window.location.search).get("product");
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push(`/login?next=${encodeURIComponent(`/review-post?product=${id || ""}`)}`);
      setMe(user.id);
      if (!id) return setAllowed(false);
      const [{ data: p }, { data: ok }] = await Promise.all([
        supabase.from("products").select("id, title, image_urls").eq("id", id).maybeSingle(),
        supabase.rpc("user_received_product", { p_user: user.id, p_product: id }),
      ]);
      setProduct(p || null);
      setAllowed(!!p && ok === true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []).filter((f) => f.type.startsWith("image/"));
    setFiles((cur) => [...cur, ...picked].slice(0, MAX_PHOTOS));
    e.target.value = "";
  };

  const share = async () => {
    if (!me || !product || busy) return;
    if (text.trim().length < 5 && files.length === 0) return setToast("Write a few words or add a photo.");
    setBusy(true);
    try {
      const created = await createPost(supabase, me, text, files, { productId: product.id });
      window.dispatchEvent(new Event("parrel:post-created"));
      router.replace(`/post/${created.id}`);
    } catch (err: any) {
      setToast(err?.message || "Could not share your post. Please try again.");
      setBusy(false);
    }
  };

  const thumb = product ? productImages(product)[0] : null;
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        <div className="bg-white dark:bg-[#0A084B] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 flex items-center gap-4">
          <button onClick={() => router.back()} aria-label="Back" className="p-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
          <h1 className="text-xl font-bold">Share a review post</h1>
        </div>
        <div className="max-w-xl mx-auto p-4 mt-4">
          {allowed === null ? <p className="text-sm text-gray-500">Loading...</p> : !allowed ? (
            <div className="rounded-xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 p-5 text-sm">You can share a review post once an order that includes this product has been delivered.</div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 p-3">
                {thumb && <img src={thumb} alt="" className="w-14 h-14 rounded-lg object-cover" />}
                <div className="min-w-0"><p className="font-bold truncate">{product.title}</p><p className="text-xs text-green-600 font-semibold">Verified purchase</p></div>
              </div>
              <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, MAX_CAPTION))} rows={5} placeholder="How is it? Fit, quality, delivery" className="w-full rounded-2xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0A084B] p-3 text-[16px] outline-none" />
              <div className="flex flex-wrap gap-2">
                {previews.map((u, i) => (
                  <div key={u} className="relative w-20 h-20 rounded-xl overflow-hidden">
                    <img src={u} alt="" className="w-full h-full object-cover" />
                    <button onClick={() => setFiles((f) => f.filter((_, x) => x !== i))} aria-label="Remove photo" className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white text-sm leading-none">x</button>
                  </div>
                ))}
                {files.length < MAX_PHOTOS && (
                  <label className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 flex items-center justify-center text-xs font-semibold text-gray-500 cursor-pointer">
                    Add photo<input type="file" accept="image/*" multiple className="hidden" onChange={pick} />
                  </label>
                )}
              </div>
              <button onClick={share} disabled={busy} className="w-full h-12 rounded-full bg-[var(--accent)] text-white font-bold disabled:opacity-50">{busy ? "Sharing" : "Share post"}</button>
            </div>
          )}
        </div>
      </main>
      {toast && <Toast text={toast} onDismiss={() => setToast("")} />}
    </div>
  );
}
