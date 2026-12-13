"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { loginUrl, getAuthUser } from "@/lib/auth";
import ShareModal from "@/components/ui/ShareModal";
import { addToLocalCart } from "@/lib/cart";
import { isPhone } from "@/lib/deviceMedia";
import { MENU_CARD } from "@/components/ui/menuStyles";
import PopRow from "@/components/ui/PopRow";

interface ProductMenuProps {
  product: any;
  /** "page" is used on the product page itself, where cart and options are already on screen. */
  context?: "card" | "page";
  variant?: any;
  onAddToCart?: () => void;
  className?: string;
  buttonClassName?: string;
  /** If provided, use this ref instead of the internal button for menu positioning */
  anchorRef?: React.RefObject<HTMLElement | null>;
  /** External open state control */
  open?: boolean;
  /** Called when menu closes */
  onClose?: () => void;
}

const MENU_WIDTH = 216;

// The three dot quick action menu for a product. Positioned with fixed coordinates so it
// never gets clipped by a card, a scroll area or the edge of a phone screen.
export default function ProductMenu({ product, context = "card", variant, onAddToCart, className = "", buttonClassName = "", anchorRef, open: externalOpen, onClose }: ProductMenuProps) {
  const router = useRouter();
  const supabase = createClient();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [internalOpen, setInternalOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const anchorRect = useRef<DOMRect | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number; maxH?: number }>({ top: 0, left: 0 });
  const [me, setMe] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState("");

  const hasVariants = product.product_variants?.length > 0;
  const soldOut = product.stock !== undefined && product.stock <= 0 && !hasVariants;
  const ownerId = product.stores?.owner_id;
  const isOwn = !!me && me === ownerId;
  const path = `/product/${product.id}`;

  const open = externalOpen ?? internalOpen;
  const setOpen = externalOpen !== undefined ? () => { setInternalOpen(false); onClose?.(); } : (val: boolean) => setInternalOpen(val);

  const getAnchorElement = () => anchorRef?.current ?? buttonRef.current;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { const t = e.target as Element; if (!t.closest?.(`[data-product-menu="${product.id}"]`) && !t.closest?.(`[data-product-menu-pop="${product.id}"]`)) setOpen(false); };
    const closeOnScroll = (e: Event) => { if ((e.target as Element)?.closest?.(`[data-product-menu-pop="${product.id}"]`)) return; setOpen(false); };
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
    setPos({ top: 0, left: 0 });
    anchorRect.current = getAnchorElement()?.getBoundingClientRect() || null;
    setOpen(true);
    if (me) return;
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return;
    setMe(user.id);
  };

  // The menu is drawn on the page itself (a portal), so no card, scroll area or transform can move or clip it.
  // After it renders we measure it and place it right next to its button, inside the visible area above the bottom bar.
  useLayoutEffect(() => {
    if (!open) return;
    const rect = getAnchorElement()?.getBoundingClientRect() || anchorRect.current;
    const menu = menuRef.current;
    if (!rect || !menu) return;
    const vv = window.visualViewport;
    const vw = vv?.width ?? window.innerWidth;
    const vh = vv?.height ?? window.innerHeight;
    const gap = 6, edge = 8;
    const phone = isPhone();
    const topLimit = phone ? 64 : edge;
    const bottomLimit = vh - (phone ? 84 : edge);
    const h = menu.offsetHeight;
    const below = bottomLimit - (rect.bottom + gap);
    const above = rect.top - gap - topLimit;
    const placeBelow = h <= below || below >= above;
    const maxH = Math.max(120, Math.floor(placeBelow ? below : above));
    const top = placeBelow ? rect.bottom + gap : Math.max(topLimit, rect.top - gap - Math.min(h, maxH));
    const left = Math.min(Math.max(edge, rect.right - MENU_WIDTH), vw - MENU_WIDTH - edge);
    setPos({ top, left, maxH });
  }, [open]);

  const needLogin = () => { setOpen(false); router.push(loginUrl()); };

  const addToCart = async () => {
    setOpen(false);
    if (onAddToCart) return onAddToCart();
    // The swipe on the card picked one option, so that is the one added; out of stock still stops.
    if (variant) {
      if (variant.stock !== undefined && variant.stock <= 0) { setToast("This product is sold out."); return; }
      addToLocalCart({ product, variant });
      return;
    }
    if (!hasVariants) { addToLocalCart({ product }); return; }
    // A product with options is added with its first option that is in stock (the one shown on the cover). The buyer can change it in the cart.
    let list: any[] = product.product_variants || [];
    if (!list[0]?.name) {
      const { data } = await supabase.from("product_variants").select("*").eq("product_id", product.id);
      if (data?.length) list = data;
    }
    const pick = list.find((v) => (v.stock ?? 0) > 0) || list[0];
    if (!pick || (pick.stock ?? 0) <= 0) { setToast("This product is sold out."); return; }
    addToLocalCart({ product, variant: pick });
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

  return (
    <div data-product-menu={product.id} className={className}>
      {externalOpen === undefined && (
        <button
          ref={buttonRef}
          onClick={toggle}
          aria-label="Product actions"
          className={buttonClassName || "w-9 h-9 rounded-full bg-white/90 dark:bg-black/70 backdrop-blur flex items-center justify-center shadow hover:scale-105 active:scale-95 transition-transform"}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" /></svg>
        </button>
      )}

      {open && typeof document !== "undefined" && createPortal(
        <div ref={menuRef} data-product-menu-pop={product.id} style={{ top: pos.top, left: pos.left, width: MENU_WIDTH, maxHeight: pos.maxH, overflowY: "auto", visibility: pos.maxH === undefined ? "hidden" : "visible" }} className={`fixed ${MENU_CARD} !overflow-y-auto z-[140] anim-pop`}>
          <PopRow label="Share" onClick={() => { setOpen(false); setSharing(true); }} />
          {!soldOut && context === "card" && <PopRow label="Add to cart" onClick={addToCart} />}
          {!soldOut && context === "page" && <PopRow label="Add to cart" onClick={addToCart} />}
          {product.stores?.handle && <PopRow label="Visit store" onClick={() => router.push(`/store/${product.stores.handle}`)} />}
          <PopRow label="Copy link" onClick={copyLink} />
          {isOwn && <PopRow label="Edit product" hint="Change photos, price and details" onClick={() => router.push(`/dashboard/products/${product.id}/edit`)} />}
          {!isOwn && <PopRow label="Report" danger onClick={report} />}
        </div>,
        document.body
      )}

      {toast && typeof document !== "undefined" && createPortal(<div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] md:bottom-10 left-1/2 -translate-x-1/2 toast-pill text-[var(--app-text)] px-5 min-h-[44px] flex items-center rounded-full z-[150] text-sm font-semibold anim-pop">{toast}</div>, document.body)}
      {sharing && <ShareModal path={path} title="Share product" onClose={() => setSharing(false)} />}
    </div>
  );
}
