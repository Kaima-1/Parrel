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
import Avatar from "@/components/ui/Avatar";
import ActionOverlay from "@/components/ui/ActionOverlay";
import CommunityPurchasesTray from "@/features/shop/CommunityPurchasesTray";
import { friendBuyers, useFriendsBought } from "@/lib/friendsBought";
import { useOutsideDismiss } from "@/hooks/useOutsideDismiss";
import type { MenuAction } from "@/types/ui";

interface ProductMenuProps {
  product: any;
  /** "page" is used on the product page itself, where cart and options are already on screen. */
  context?: "card" | "page";
  variant?: any;
  onAddToCart?: () => void;
  className?: string;
  buttonClassName?: string;
  /** Lifted preview shown above the menu when opened via long press */
  preview?: React.ReactNode;
  /** External long-press overlay open state */
  overlayOpen?: boolean;
  /** Called when the long-press overlay closes */
  onOverlayClose?: () => void;
  /** Fallback overlay alignment when the card position is unavailable. */
  isRightColumn?: boolean;
}

const MENU_WIDTH = 250;
// The owner's saved order, so "first option" means the same here as on the product page.
const bySortOrder = (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0);

// The three dot quick action menu for a product (and the ActionOverlay menu on long press).
// Positioned with fixed coordinates or portaled so it never gets clipped by a card, scroll area or phone edge.
export default function ProductMenu({ product, context = "card", variant, onAddToCart, className = "", buttonClassName = "", preview, overlayOpen = false, onOverlayClose, isRightColumn = false }: ProductMenuProps) {
  const router = useRouter();
  const supabase = createClient();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const anchorRect = useRef<DOMRect | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number; maxH?: number }>({ top: 0, left: 0 });
  const [me, setMe] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [overlayAlign, setOverlayAlign] = useState<"left" | "center" | "right">(isRightColumn ? "right" : "left");
  const [toast, setToast] = useState("");
  const community = useFriendsBought(product.id, open || overlayOpen);

  const hasVariants = product.product_variants?.length > 0;
  const soldOut = product.stock !== undefined && product.stock <= 0 && !hasVariants;
  const ownerId = product.stores?.owner_id;
  const isOwn = !!me && me === ownerId;
  const path = `/product/${product.id}`;

  const closeAll = () => {
    setOpen(false);
    onOverlayClose?.();
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if ((!open && !overlayOpen) || me) return;
    let cancelled = false;
    getAuthUser(supabase).then(({ data: { user } }) => {
      if (!cancelled && user) setMe(user.id);
    });
    return () => { cancelled = true; };
  }, [open, overlayOpen, me, supabase]);

  useLayoutEffect(() => {
    if (!overlayOpen) return;
    const updateAlign = () => {
      const rect = menuRootRef.current?.parentElement?.getBoundingClientRect();
      if (!rect) { setOverlayAlign(isRightColumn ? "right" : "left"); return; }
      const width = window.visualViewport?.width ?? window.innerWidth;
      const center = rect.left + rect.width / 2;
      setOverlayAlign(center < width * 0.38 ? "left" : center > width * 0.62 ? "right" : "center");
    };
    updateAlign();
    window.addEventListener("resize", updateAlign);
    window.visualViewport?.addEventListener("resize", updateAlign);
    return () => {
      window.removeEventListener("resize", updateAlign);
      window.visualViewport?.removeEventListener("resize", updateAlign);
    };
  }, [overlayOpen, product.id, isRightColumn]);

  useOutsideDismiss(
    open,
    (t) => !!t.closest?.(`[data-product-menu="${product.id}"]`) || !!t.closest?.(`[data-product-menu-pop="${product.id}"]`),
    () => setOpen(false),
  );

  useEffect(() => {
    if (!open) return;
    const closeOnScroll = (e: Event) => { if ((e.target as Element)?.closest?.(`[data-product-menu-pop="${product.id}"]`)) return; setOpen(false); };
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnScroll);
    return () => {
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", closeOnScroll);
    };
  }, [open, product.id]);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (open) return setOpen(false);
    setPos({ top: 0, left: 0 });
    anchorRect.current = buttonRef.current?.getBoundingClientRect() || null;
    setOpen(true);
  };

  // The menu is drawn on the page itself (a portal), so no card, scroll area or transform can move or clip it.
  // After it renders we measure it and place it right next to its button, inside the visible area above the bottom bar.
  useLayoutEffect(() => {
    if (!open) return;
    const rect = buttonRef.current?.getBoundingClientRect() || anchorRect.current;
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

  const needLogin = () => { closeAll(); router.push(loginUrl()); };

  const addToCart = async () => {
    closeAll();
    if (onAddToCart) return onAddToCart();
    // The swipe on the card picked one option, so that is the one added; out of stock still stops.
    if (variant) {
      if (variant.stock !== undefined && variant.stock <= 0) { setToast("This product is sold out."); return; }
      addToLocalCart({ product, variant });
      return;
    }
    if (!hasVariants) { addToLocalCart({ product }); return; }
    // A product with options is added with its first option that is in stock (the one shown on the cover). The buyer can change it in the cart.
    let list: any[] = [...(product.product_variants || [])].sort(bySortOrder);
    if (!list[0]?.name) {
      const { data } = await supabase.from("product_variants").select("*").eq("product_id", product.id);
      if (data?.length) list = [...data].sort(bySortOrder);
    }
    const pick = list.find((v) => (v.stock ?? 0) > 0) || list[0];
    if (!pick || (pick.stock ?? 0) <= 0) { setToast("This product is sold out."); return; }
    addToLocalCart({ product, variant: pick });
  };

  const report = async () => {
    if (!me) return needLogin();
    closeAll();
    const { error } = await supabase.from("product_reports").insert({ product_id: product.id, reporter_id: me, reason: "reported" });
    if (error && error.code !== "23505") { console.error(error); setToast("Could not report product."); return; }
    setToast("Thanks, we will review this product.");
  };

  const copyLink = async () => {
    closeAll();
    try { await navigator.clipboard.writeText(`${window.location.origin}${path}`); setToast("Link copied"); } catch { setToast("Could not copy link."); }
  };

  const openCommunity = () => {
    closeAll();
    setCommunityOpen(true);
  };

  const friends = friendBuyers(community?.buyers);
  const communityAction: MenuAction[] = friends.length ? [{
    label: "Community",
    iconNode: (
      <span aria-hidden="true" className="flex items-center -space-x-2 shrink-0">
        {friends.slice(0, 3).map((buyer) => (
          <Avatar key={buyer.id} url={buyer.avatar_url} name={buyer.display_name || buyer.username} size={22} className="!w-[22px] !h-[22px]" />
        ))}
        {friends.length > 3 && <span className="ml-1 text-[11px] font-semibold ui-num">+{friends.length - 3}</span>}
      </span>
    ),
    onClick: openCommunity,
  }] : [];

  const menuActions: MenuAction[] = [
    { label: "Share", onClick: () => { closeAll(); setSharing(true); } },
    ...(!soldOut && (context === "card" || context === "page") ? [{ label: "Add to cart", onClick: addToCart }] : []),
    ...(product.stores?.handle ? [{ label: "Visit store", icon: "M3 9l1.6-5h14.8L21 9M3 9v11h18V9M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M9.5 20v-5h5v5", onClick: () => { closeAll(); router.push(`/store/${product.stores.handle}`); } }] : []),
    { label: "Copy link", onClick: copyLink },
    ...communityAction,
    ...(isOwn ? [{ label: "Edit product", hint: "Change photos, price and details", onClick: () => { closeAll(); router.push(`/dashboard/products/${product.id}/edit`); } }] : []),
    ...(!isOwn ? [{ label: "Report", danger: true, onClick: report }] : []),
  ];

  return (
    <div ref={menuRootRef} data-product-menu={product.id} className={className} onPointerDown={(e) => e.stopPropagation()}>
      <button
        ref={buttonRef}
        onClick={toggle}
        aria-label="Product actions"
        className={buttonClassName || "w-9 h-9 rounded-full bg-white/90 dark:bg-black/70 backdrop-blur flex items-center justify-center shadow hover:scale-105 active:scale-95 transition-transform"}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" /></svg>
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <div ref={menuRef} data-product-menu-pop={product.id} style={{ top: pos.top, left: pos.left, width: MENU_WIDTH, maxHeight: pos.maxH, overflowY: "auto", visibility: pos.maxH === undefined ? "hidden" : "visible" }} className={`fixed ${MENU_CARD} !overflow-y-auto z-[140] anim-pop`}>
          {menuActions.map((a) => (
            <PopRow key={a.label} label={a.label} hint={a.hint} icon={a.icon} iconNode={a.iconNode} danger={a.danger} onClick={a.onClick} />
          ))}
        </div>,
        document.body
      )}

      {overlayOpen && preview && typeof document !== "undefined" && createPortal(
        <ActionOverlay
          align={overlayAlign}
          preview={preview}
          actions={menuActions}
          productMenu
          onPreviewClick={context === "card" ? () => { closeAll(); router.push(path); } : undefined}
          onClose={closeAll}
        />,
        document.body
      )}

      {toast && typeof document !== "undefined" && createPortal(<div className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] md:bottom-10 left-1/2 -translate-x-1/2 toast-pill text-[var(--app-text)] px-5 min-h-[44px] flex items-center rounded-full z-[150] text-sm font-semibold anim-pop">{toast}</div>, document.body)}
      {sharing && <ShareModal path={path} title="Share product" onClose={() => setSharing(false)} />}
      {communityOpen && !!community?.buyers.length && typeof document !== "undefined" && createPortal(
        <CommunityPurchasesTray productId={product.id} buyers={community.buyers} onClose={() => setCommunityOpen(false)} />,
        document.body,
      )}
    </div>
  );
}
