import CachedImage from "@/components/ui/CachedImage";
import { productImages } from "@/lib/format";

interface ProductImageProps {
  product?: any;
  url?: string | null;
  alt?: string;
  className?: string;
}

/** Product photo with a tidy placeholder, so a product never shows as an empty grey box. */
export default function ProductImage({ product, url, alt = "", className = "" }: ProductImageProps) {
  const src = url ?? (product ? productImages(product)[0] : null);
  if (src) return <CachedImage src={src} alt={alt || product?.title || ""} className={`w-full h-full object-cover ${className}`} />;
  return (
    <div className={`w-full h-full flex items-center justify-center bg-gray-100 dark:bg-gray-800 text-gray-300 dark:text-gray-600 ${className}`} role="img" aria-label="No photo">
      <svg className="w-1/3 h-1/3 min-w-[16px] min-h-[16px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
    </div>
  );
}
