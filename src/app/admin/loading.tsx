import { AdminPageSkeleton } from "@/components/ui/PageSkeletons";

// Same shape as the admin page's own loading screen, so there is no jump between the two
export default function Loading() {
  return <AdminPageSkeleton />;
}