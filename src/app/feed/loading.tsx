import { AppShellSkeleton, FeedSkeleton } from "@/components/ui/PageSkeletons";

export default function Loading() {
  return <AppShellSkeleton><FeedSkeleton posts={2} /></AppShellSkeleton>;
}