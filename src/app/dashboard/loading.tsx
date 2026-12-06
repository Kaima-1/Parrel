import { DashboardPaneSkeleton } from "@/components/ui/PageSkeletons";

// The dashboard layout already draws the store header and tab bar, so this is only the content area (no second app frame)
export default function Loading() {
  return <DashboardPaneSkeleton />;
}
