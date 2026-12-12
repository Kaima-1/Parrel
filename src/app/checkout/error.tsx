"use client";
import { useEffect } from "react";
import ErrorPanel from "@/components/system/ErrorPanel";
import { reportError } from "@/lib/reportError";
import type { ErrorPageProps } from "@/types/ui";

export default function CheckoutError({ error, retry }: ErrorPageProps) {
  useEffect(() => { reportError(error, "checkout"); }, [error]);
  return (
    <ErrorPanel
      retry={retry}
      title="Checkout hit a snag"
      message="Your cart is safe. Try again, or go back to your cart."
      homeHref="/cart"
      homeLabel="Back to cart"
    />
  );
}
