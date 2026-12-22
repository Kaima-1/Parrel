// Store categories (clothing, beauty and design only). The Shop tab on Explore shows one swipeable page for each of these,
// and sellers pick one when they add a product. To add a category, add a line here.
export interface Category { key: string; label: string; short?: string }

export const CATEGORIES: Category[] = [
  { key: "women", label: "Women's clothing", short: "Women" },
  { key: "men", label: "Men's clothing", short: "Men" },
  { key: "curve", label: "Curve & plus size", short: "Curve" },
  { key: "kids", label: "Kids' clothing", short: "Kids" },
  { key: "lingerie", label: "Lingerie & sleep", short: "Lingerie & sleep" },
  { key: "jewelry", label: "Jewelry & accessories", short: "Accessories" },
  { key: "shoes", label: "Shoes", short: "Shoes" },
  { key: "bags", label: "Bags", short: "Bags" },
  { key: "sports", label: "Sports & activewear", short: "Sports" },
  { key: "toys", label: "Toys & cosplay", short: "Toys" },
  { key: "office", label: "Office & workwear", short: "Office" },
  { key: "beauty", label: "Beauty & care", short: "Beauty" },
  { key: "design", label: "Design & fabrics", short: "Design" },
];

export const categoryLabel = (key?: string | null) => CATEGORIES.find((c) => c.key === key)?.label || "";

// Common option names a seller can add with one tap
export const OPTION_PRESETS = ["Size", "Color", "Material", "Style", "Length"];

export const SIZE_SETS: Record<string, string[]> = {
  Clothing: ["XS", "S", "M", "L", "XL", "XXL"],
  Shoes: ["38", "39", "40", "41", "42", "43", "44", "45"],
  Rings: ["5", "6", "7", "8", "9", "10"],
};
