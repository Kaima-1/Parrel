import { PageSkeleton } from "@/components/ui/PageSkeletons";

// Shown instantly while any page without its own loading screen is on its way
export default function Loading() {
  return <PageSkeleton />;
}
