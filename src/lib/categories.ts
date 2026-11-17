// Store categories. The Shop tab on Explore shows one swipeable page for each of these,
// and sellers pick one when they add a product. To add a category, add a line here.
export interface Category { key: string; label: string; short?: string }

export const CATEGORIES: Category[] = [
  { key: "women", label: "Women's clothing", short: "Women" },
  { key: "men", label: "Men's clothing", short: "Men" },
  { key: "jewelry", label: "Jewelry & accessories", short: "Jewelry" },
  { key: "shoes", label: "Shoes & bags", short: "Shoes" },
  { key: "beauty", label: "Beauty & care", short: "Beauty" },
  { key: "kids", label: "Kids & baby", short: "Kids" },
  { key: "home", label: "Home & living", short: "Home" },
  { key: "electronics", label: "Electronics", short: "Tech" },
  { key: "other", label: "Other", short: "Other" },
];

export const categoryLabel = (key?: string | null) => CATEGORIES.find((c) => c.key === key)?.label || "";

// Common option names a seller can add with one tap
export const OPTION_PRESETS = ["Size", "Color", "Material", "Style", "Length"];

export const SIZE_SETS: Record<string, string[]> = {
  Clothing: ["XS", "S", "M", "L", "XL", "XXL"],
  Shoes: ["38", "39", "40", "41", "42", "43", "44", "45"],
  Rings: ["5", "6", "7", "8", "9", "10"],
};
