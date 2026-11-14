import { AppShellSkeleton, ProfileSkeleton } from "@/components/ui/PageSkeletons";

export default function Loading() {
  return <AppShellSkeleton><div className="h-full overflow-hidden"><ProfileSkeleton /></div></AppShellSkeleton>;
}
