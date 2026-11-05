/** Prices are stored in kobo. Formats them as naira. */
export function formatPrice(kobo: number | null | undefined): string {
  const naira = (kobo ?? 0) / 100;
  return `₦${naira.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function productImages(product: any): string[] {
  if (Array.isArray(product?.image_urls) && product.image_urls.length > 0) return product.image_urls;
  return product?.image_url ? [product.image_url] : [];
}
