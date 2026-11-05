"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { loginUrl } from "@/lib/auth";
import ShareModal from "@/components/ui/ShareModal";
import { addToLocalCart } from "@/lib/cart";

interface ProductMenuProps {
  product: any;
  /** "page" is used on the product page itself, where cart and options are already on screen. */
  context?: "card" | "page";
  variant?: any;
  onAddToCart?: () => void;
  className?: string;
  buttonClassName?: string;
}

const MENU_WIDTH = 208;

// The three dot quick action menu for a product. Positioned with fixed coordinates so it
// never gets clipped by a card, a scroll area or the edge of a phone screen.
export default function ProductMenu({ product, context = "card", variant, onAddToCart, className = "", buttonClassName = "" }: ProductMenuProps) {
  const router = useRouter();
  const supabase = createClient();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [me, setMe] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState("");

  const hasVariants = product.product_variants?.length > 0;
  const soldOut = product.stock !== undefined && product.stock <= 0 && !hasVariants;
  const ownerId = product.stores?.owner_id;
  const isOwn = !!me && me === ownerId;
  const path = `/product/${product.id}`;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.(`[data-product-menu="${product.id}"]`)) setOpen(false); };
    const closeOnScroll = () => setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnScroll);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", closeOnScroll);
    };
  }, [open, product.id]);

  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (open) return setOpen(false);
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const left = Math.min(Math.max(8, rect.right - MENU_WIDTH), window.innerWidth - MENU_WIDTH - 8);
      const top = rect.bottom + 6 + 330 > window.innerHeight ? Math.max(8, rect.top - 6 - 330) : rect.bottom + 6;
      setPos({ top, left });
    }
    setOpen(true);
    if (me) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setMe(user.id);
    const { data } = await supabase.from("product_saves").select("id").eq("user_id", user.id).eq("product_id", product.id).maybeSingle();
    setSaved(!!data);
  };

  const needLogin = () => { setOpen(false); router.push(loginUrl()); };

  const toggleSave = async () => {
    if (!me) return needLogin();
    const was = saved;
    setSaved(!was);
    setOpen(false);
    const { error } = was
      ? await supabase.from("product_saves").delete().eq("user_id", me).eq("product_id", product.id)
      : await supabase.from("product_saves").insert({ user_id: me, product_id: product.id });
    if (error) { console.error(error); setSaved(was); setToast("Could not update saved items."); return; }
    setToast(was ? "Removed from saved" : "Saved to your profile");
  };

  const addToCart = () => {
    setOpen(false);
    if (onAddToCart) return onAddToCart();
    if (hasVariants) return router.push(path);
    addToLocalCart({ product, variant });
    setToast("Added to cart");
  };

  const report = async () => {
    if (!me) return needLogin();
    setOpen(false);
    const { error } = await supabase.from("product_reports").insert({ product_id: product.id, reporter_id: me, reason: "reported" });
    if (error && error.code !== "23505") { console.error(error); setToast("Could not report product."); return; }
    setToast("Thanks, we will review this product.");
  };

  const copyLink = async () => {
    setOpen(false);
    try { await navigator.clipboard.writeText(`${window.location.origin}${path}`); setToast("Link copied"); } catch { setToast("Could not copy link."); }
  };

  const item = "w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors";

  return (
    <div data-product-menu={product.id} className={className}>
      <button
        ref={buttonRef}
        onClick={toggle}
        aria-label="Product actions"
        className={buttonClassName || "w-8 h-8 rounded-full bg-white/90 dark:bg-black/70 backdrop-blur flex items-center justify-center shadow hover:scale-105 active:scale-95 transition-transform"}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" /></svg>
      </button>

      {open && (
        <div style={{ top: pos.top, left: pos.left, width: MENU_WIDTH }} className="fixed bg-white dark:bg-[#262626] border border-gray-200 dark:border-gray-800 rounded-xl shadow-xl z-[140] py-1 anim-pop">
          <button onClick={() => { setOpen(false); setSharing(true); }} className={item}>Share</button>
          {!soldOut && context === "card" && <button onClick={addToCart} className={item}>{hasVariants ? "Choose options" : "Add to cart"}</button>}
          {!soldOut && context === "page" && <button onClick={addToCart} className={item}>Add to cart</button>}
          <button onClick={toggleSave} className={item}>{saved ? "Remove from saved" : "Save for later"}</button>
          {ownerId && !isOwn && <button onClick={() => router.push(`/chat?sellerId=${ownerId}`)} className={item}>Message seller</button>}
          {product.stores?.handle && <button onClick={() => router.push(`/store/${product.stores.handle}`)} className={item}>Visit store</button>}
          <button onClick={copyLink} className={item}>Copy link</button>
          {isOwn && <button onClick={() => router.push(`/dashboard/products/${product.id}/edit`)} className={item}>Edit product</button>}
          {!isOwn && <button onClick={report} className={`${item} text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20`}>Report</button>}
        </div>
      )}

      {toast && <div className="fixed bottom-24 md:bottom-10 left-1/2 -translate-x-1/2 bg-black dark:bg-white text-white dark:text-black px-5 py-2.5 rounded-full shadow-xl z-[150] text-sm font-semibold anim-pop">{toast}</div>}
      {sharing && <ShareModal path={path} title="Share product" onClose={() => setSharing(false)} />}
    </div>
  );
}
