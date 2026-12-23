/** Prices are stored in kobo. Formats them as naira. */
export function formatPrice(kobo: number | null | undefined): string {
  const naira = (kobo ?? 0) / 100;
  return `₦${naira.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function productImages(product: { image_urls?: unknown; image_url?: string | null } | null | undefined): string[] {
  if (Array.isArray(product?.image_urls) && product.image_urls.length > 0) return product.image_urls as string[];
  return product?.image_url ? [product.image_url] : [];
}

interface ProductCardVariant { id?: string; image_url?: string | null; sort_order?: number | null; price?: number | null; stock?: number | null }
export interface ProductCardSlide { key: string; url: string; variant?: ProductCardVariant }

/** Card swipe order: the product cover first, then variations in their saved order. Without a cover, the first variation leads. */
export function productCardSlides(product: { image_urls?: unknown; image_url?: string | null; product_variants?: ProductCardVariant[] | null } | null | undefined): ProductCardSlide[] {
  const cover = productImages(product)[0];
  const variants = [...(product?.product_variants || [])]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .filter((v): v is ProductCardVariant & { image_url: string } => !!v.image_url);
  const slides: ProductCardSlide[] = cover ? [{ key: "cover", url: cover }] : [];
  for (const v of variants) {
    if (v.image_url === cover) continue;
    slides.push({ key: v.id || v.image_url, url: v.image_url, variant: v });
  }
  return slides;
}
