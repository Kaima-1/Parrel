import { AppShellSkeleton, ListRowsSkeleton } from "@/components/ui/PageSkeletons";

// Same shape as the admin page's own loading screen, so there is no jump between the two
export default function Loading() {
  return <AppShellSkeleton><div className="h-full overflow-hidden p-8"><ListRowsSkeleton rows={4} /></div></AppShellSkeleton>;
}
