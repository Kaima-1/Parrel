import { categoryLabel } from "@/lib/categories";

// The same rule Explore uses: every word typed has to appear in the title, description, brand, tags or category of the product
export function productMatches(query: string, p: any): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = [p.title, p.description, p.brand, p.tags, categoryLabel(p.category)].flat().filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}
