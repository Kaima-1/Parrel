import { Skeleton, SkeletonRoot } from "@/components/ui/Skeleton";
import { ProductGridSkeleton } from "@/components/ui/PageSkeletons";

/** A quick placeholder for any page without its own: a title, then rows, a grid of product cards, or a picture with details. */
export default function RouteSkeleton({ variant = "list" }: { variant?: "list" | "grid" | "detail" }) {
  return (
    <SkeletonRoot>
      <div className="max-w-3xl mx-auto w-full p-4 space-y-4">
        <Skeleton className="h-8 w-40" />
        {variant === "grid" && <ProductGridSkeleton count={6} />}
        {variant === "detail" && (<><Skeleton className="aspect-square w-full !rounded-3xl" /><Skeleton className="h-6 w-2/3" /><Skeleton className="h-5 w-1/3" /><Skeleton className="h-24 w-full !rounded-2xl" /></>)}
        {variant === "list" && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 w-full !rounded-2xl" />)}
      </div>
    </SkeletonRoot>
  );
}
