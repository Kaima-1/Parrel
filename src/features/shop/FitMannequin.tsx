"use client";

type MannequinCategory = "top" | "bottom" | "dress" | "shoes" | "bag" | "accessory";

export interface MannequinItem {
  productId?: string;
  title?: string;
  category?: string | null;
  variantName?: string | null;
}

const PALETTE = ["#2b3f78", "#3c4f3f", "#6d3b4d", "#8a5a34", "#2f5d6b", "#5a4a8a", "#7b2d35", "#3a3a3f", "#b8a56a"];

function colorFor(seed: string, offset = 0) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTE[(hash + offset) % PALETTE.length];
}

export function mannequinCategory(category?: string | null, title = ""): MannequinCategory {
  const c = (category || "").toLowerCase();
  const t = title.toLowerCase();
  if (/(^|_)(shoe|shoes|footwear)/.test(c) || /\b(sneaker|sneakers|boot|boots|sandal|sandals|heel|heels|slipper|slides|loafer|shoe|shoes)\b/.test(t)) return "shoes";
  if (/(^|_)(bag|bags)/.test(c) || /\b(bag|handbag|tote|purse|clutch|backpack)\b/.test(t)) return "bag";
  if (/(^|_)(jewelry|jewellery|watch|accessor|design|beauty)/.test(c) || /\b(watch|necklace|chain|ring|earring|bracelet|cap|hat|sunglasses|glasses|scarf|belt)\b/.test(t)) return "accessory";
  if (/(^|_)(lingerie|dress)/.test(c) || /\b(dress|gown|jumpsuit|romper|overall)\b/.test(t)) return "dress";
  if (/\b(jeans|trousers|pants|shorts|skirt|leggings|joggers|cargo|palazzo|bottom|bottoms)\b/.test(t)) return "bottom";
  if (/\b(hoodie|hoodies|shirt|shirts|t-shirt|tshirt|tee|top|tops|jacket|coat|sweater|sweatshirt|blouse|polo|crop|blazer|cardigan|vest|tank|jersey)\b/.test(t)) return "top";
  if (c === "men" || c === "women" || c === "kids" || c === "sports") return "top";
  if (c === "lingerie") return "dress";
  return "accessory";
}

export default function FitMannequin({
  items = [],
  tone = "#c68b66",
  className = "",
  compact = false,
}: {
  items?: MannequinItem[];
  tone?: string;
  className?: string;
  compact?: boolean;
}) {
  const layers: Partial<Record<MannequinCategory, MannequinItem>> = {};
  for (const item of items) {
    if (!item) continue;
    const kind = mannequinCategory(item.category, item.title);
    if (!layers[kind]) layers[kind] = item;
  }
  // A dress replaces separate top and bottom so the silhouette stays clean.
  if (layers.dress) {
    delete layers.top;
    delete layers.bottom;
  }
  const topColor = layers.top ? colorFor(`${layers.top.title || ""}${layers.top.variantName || ""}`, 1) : null;
  const bottomColor = layers.bottom ? colorFor(`${layers.bottom.title || ""}${layers.bottom.variantName || ""}`, 3) : null;
  const dressColor = layers.dress ? colorFor(`${layers.dress.title || ""}${layers.dress.variantName || ""}`, 5) : null;
  const shoesColor = layers.shoes ? colorFor(`${layers.shoes.title || ""}${layers.shoes.variantName || ""}`, 0) : null;
  const bagColor = layers.bag ? colorFor(`${layers.bag.title || ""}`, 4) : null;

  return (
    <svg
      viewBox="0 0 200 420"
      role="img"
      aria-label={items.length ? "Mannequin preview of selected outfit" : "Mannequin preview"}
      className={className || "w-full h-full"}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <radialGradient id="mannequinGlow" cx="50%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mannequinSkin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="210" rx="92" ry="190" fill="url(#mannequinGlow)" />
      {!compact && <ellipse cx="100" cy="399" rx="54" ry="8" fill="#000" opacity="0.28" />}

      {/* Base mannequin */}
      <g>
        {/* legs */}
        <path d="M79 222 C75 262 74 310 76 368 L94 368 C95 316 97 270 100 230 Z" fill={tone} />
        <path d="M121 222 C125 262 126 310 124 368 L106 368 C105 316 103 270 100 230 Z" fill={tone} />
        <path d="M74 366 L95 366 L95 384 C88 390 78 388 73 382 Z" fill={tone} />
        <path d="M126 366 L105 366 L105 384 C112 390 122 388 127 382 Z" fill={tone} />
        {/* torso */}
        <path d="M78 112 C86 104 114 104 122 112 L130 158 C132 184 125 206 122 226 L78 226 C75 206 68 184 70 158 Z" fill={tone} />
        {/* arms */}
        <path d="M77 113 C66 126 60 162 58 205 C57 224 60 242 66 256 L76 252 C72 232 72 212 74 194 C77 167 82 142 87 124 Z" fill={tone} />
        <path d="M123 113 C134 126 140 162 142 205 C143 224 140 242 134 256 L124 252 C128 232 128 212 126 194 C123 167 118 142 113 124 Z" fill={tone} />
        {/* neck and head */}
        <rect x="89" y="82" width="22" height="32" rx="10" fill={tone} />
        <ellipse cx="100" cy="52" rx="28" ry="34" fill={tone} />
        <ellipse cx="100" cy="52" rx="28" ry="34" fill="url(#mannequinSkin)" />
        {/* face */}
        <g fill="#1c1c1f" opacity="0.78">
          <ellipse cx="89" cy="51" rx="3.2" ry="2.2" />
          <ellipse cx="111" cy="51" rx="3.2" ry="2.2" />
          <path d="M84 42 C87 39 92 39 95 42" stroke="#1c1c1f" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M105 42 C108 39 113 39 116 42" stroke="#1c1c1f" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M91 67 C96 71 104 71 109 67" stroke="#1c1c1f" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
        {/* hair */}
        <path d="M72 50 C70 26 84 14 100 14 C116 14 130 26 128 50 C121 37 112 34 100 34 C88 34 79 37 72 50 Z" fill="#26221f" />
      </g>

      {dressColor && layers.dress && (
        <g>
          <path d="M76 113 C88 108 112 108 124 113 L132 176 C136 200 142 224 150 302 C130 314 70 314 50 302 C58 224 64 200 68 176 Z" fill={dressColor} />
          <path d="M77 114 C65 128 60 152 59 178 L72 184 C74 160 79 138 87 124 Z" fill={dressColor} />
          <path d="M123 114 C135 128 140 152 141 178 L128 184 C126 160 121 138 113 124 Z" fill={dressColor} />
          <path d="M100 126 L100 302" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="2" />
          <path d="M82 138 C88 144 94 144 100 138" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="2" fill="none" />
        </g>
      )}

      {bottomColor && layers.bottom && (
        <g>
          <path d="M77 214 C84 210 116 210 123 214 L125 244 C126 282 128 322 125 370 L104 370 C103 326 101 280 100 242 C99 280 97 326 96 370 L75 370 C72 322 74 282 75 244 Z" fill={bottomColor} />
          <path d="M74 218 C84 213 116 213 126 218 L126 232 C116 236 84 236 74 232 Z" fill={bottomColor} />
          <path d="M100 232 L100 370" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.5" />
          <path d="M82 222 C88 226 94 226 100 222 C106 226 112 226 118 222" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="1.5" fill="none" />
        </g>
      )}

      {topColor && layers.top && (
        <g>
          <path d="M78 112 C88 106 112 106 122 112 L132 158 C134 180 129 198 126 220 L74 220 C71 198 66 180 68 158 Z" fill={topColor} />
          <path d="M78 114 C66 124 59 148 57 178 L72 184 C74 162 79 140 87 124 Z" fill={topColor} />
          <path d="M122 114 C134 124 141 148 143 178 L128 184 C126 162 121 140 113 124 Z" fill={topColor} />
          <path d="M86 109 C92 125 108 125 114 109 L118 120 C109 138 91 138 82 120 Z" fill="#ffffff" fillOpacity="0.16" />
          <path d="M82 122 C88 128 94 128 100 120 C106 128 112 128 118 122" stroke="#ffffff" strokeOpacity="0.24" strokeWidth="2" fill="none" />
          <path d="M70 196 C84 202 116 202 130 196" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="2" fill="none" />
          <path d="M100 138 L100 218" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.5" />
        </g>
      )}

      {shoesColor && layers.shoes && (
        <g fill={shoesColor}>
          <path d="M73 374 C80 370 88 372 95 376 L95 388 C86 393 76 391 71 385 Z" />
          <path d="M127 374 C120 370 112 372 105 376 L105 388 C114 393 124 391 129 385 Z" />
          <path d="M73 384 C82 388 89 388 95 386" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.5" fill="none" />
          <path d="M127 384 C118 388 111 388 105 386" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.5" fill="none" />
        </g>
      )}

      {bagColor && layers.bag && (
        <g>
          <path d="M137 224 C137 214 159 214 159 224 L161 264 C160 272 136 272 135 264 Z" fill={bagColor} />
          <path d="M142 224 C142 205 154 205 154 224" stroke={bagColor} strokeWidth="4" fill="none" strokeLinecap="round" />
          <circle cx="148" cy="244" r="3" fill="#ffffff" fillOpacity="0.4" />
        </g>
      )}

      {layers.accessory && (
        <g>
          <path d="M72 42 C74 20 86 12 100 12 C114 12 126 20 128 42 C120 33 110 30 100 30 C90 30 80 33 72 42 Z" fill={colorFor(layers.accessory.title || "cap", 6)} />
          <path d="M116 39 C130 38 140 40 144 45 C136 48 124 48 114 46 Z" fill={colorFor(layers.accessory.title || "cap", 6)} />
        </g>
      )}
    </svg>
  );
}
