"use client";

import { usePathname } from "next/navigation";
import { AppShellSkeleton, PageSkeleton, ShopSkeleton } from "@/components/ui/PageSkeletons";

/**
 * The fallback for every page that has no loading screen of its own. Without one, the app waits for the server before it moves
 * at all, so a tap looks ignored for a second or two. With one, the new page appears at once and fills in.
 */
export default function Loading() {
  const path = usePathname();
  return path === "/" ? <AppShellSkeleton><ShopSkeleton /></AppShellSkeleton> : <PageSkeleton />;
}
