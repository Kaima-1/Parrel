"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Toast from "@/components/ui/Toast";

/** Shows "Added to cart" with a View cart button whenever something goes in the cart. Goes away by itself after 5 seconds. */
export default function CartToastHost() {
  const router = useRouter();
  const [note, setNote] = useState<{ id: number; title: string } | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      setNote({ id: Date.now(), title: d.title || "Item" });
    };
    window.addEventListener("parrel:cart-added", on);
    return () => window.removeEventListener("parrel:cart-added", on);
  }, []);
  const dismiss = useCallback(() => setNote(null), []);
  if (!note) return null;
  return (
    <Toast
      key={note.id}
      text="Added to cart"
      actionLabel="View cart"
      ms={5000}
      onAction={() => { setNote(null); router.push("/cart"); }}
      onDismiss={dismiss}
    />
  );
}
