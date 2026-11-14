import { AppShellSkeleton, SinglePostSkeleton } from "@/components/ui/PageSkeletons";

export default function Loading() {
  return <AppShellSkeleton><div className="h-full overflow-hidden"><SinglePostSkeleton /></div></AppShellSkeleton>;
}
