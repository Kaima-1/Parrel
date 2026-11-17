"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { markAppWarm } from "@/components/ui/LoadingGate";

// After the first page change, loading screens wait a moment before appearing (see LoadingGate)
export default function NavigationState() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    markAppWarm();
  }, [pathname]);
  return null;
}
