"use client";
import type { WardrobeItem } from "@/lib/fit";

// A schematic preview. Garment photography is shown beside the figure.
export default function FitMannequin({ items = [] }: { items?: WardrobeItem[] }) {
  const categories = items.map(i => i.category);
  const clothing = items.filter(i => ["women","men","kids","sports","lingerie","office"].includes(i.category));
  const title = (i: WardrobeItem) => String(i.product.title || "").toLowerCase();
  const bottoms = clothing.some(i => /\b(trouser|trousers|pants|jeans|shorts|skirt|leggings)\b/.test(title(i)));
  const skirt = clothing.some(i => /\bskirt\b/.test(title(i)));
  const dress = clothing.some(i => /\b(dress|gown|jumpsuit|romper)\b/.test(title(i)));
  const top = clothing.some(i => !/\b(trouser|trousers|pants|jeans|shorts|skirt|leggings|dress|gown|jumpsuit|romper)\b/.test(title(i)));
  const shoes = categories.includes("shoes");
  const bag = categories.includes("bags");
  const color = "var(--accent)";
  return <div className="relative overflow-hidden rounded-[28px] bg-[var(--surface-2)] flex items-center justify-center min-h-[260px]">
    <svg viewBox="0 0 180 340" role="img" aria-label="Illustrated outfit mannequin" className="h-[min(48dvh,360px)] w-full max-w-[220px]">
      <ellipse cx="90" cy="324" rx="53" ry="8" fill="currentColor" opacity=".10"/>
      <g fill="currentColor" opacity=".28" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M77 45 Q72 36 75 22 Q78 9 90 9 Q103 9 106 23 Q109 36 102 45 L100 55 L112 61 Q123 64 128 83 L144 151 Q146 162 140 165 Q134 166 131 155 L111 101 L111 144 Q124 163 116 191 L106 250 L106 308 Q115 314 112 319 L94 319 L88 254 L90 202 L87 254 L82 319 L65 319 Q62 315 72 307 L73 250 L63 191 Q55 164 69 144 L69 101 L49 155 Q46 166 40 165 Q34 162 36 151 L52 83 Q57 64 68 61 L80 55 Z"/>
      </g>
      <path d="M80 53 Q90 60 100 53 M69 144 Q90 151 111 144 M90 202 L90 174" fill="none" stroke="currentColor" opacity=".2" strokeWidth="1.5"/>
      {bottoms && (skirt ? <path d="M69 143 Q90 151 111 143 L125 211 Q90 222 55 211Z" fill={color} opacity=".75"/> :
        <path d="M68 143 Q90 150 112 143 L115 181 L106 255 L106 306 L94 307 L89 202 L84 255 L82 307 L71 307 L73 252 L63 183Z" fill={color} opacity=".75"/>)}
      {dress && <path d="M68 61 L80 56 Q90 66 100 56 L112 61 L108 114 L112 145 L130 230 Q90 241 50 230 L68 145 L72 114Z" fill={color} opacity=".85"/>}
      {top && <path d="M68 61 L80 56 Q90 66 100 56 L112 61 Q122 66 128 86 L135 111 L119 118 L109 96 L112 146 Q90 153 68 146 L71 96 L61 118 L45 111 L52 86 Q58 66 68 61Z" fill={color} opacity=".85"/>}
      {top && <path d="M80 57 Q90 72 100 57" fill="none" stroke="var(--surface)" strokeWidth="2"/>}
      {shoes && <g fill={color}><path d="M72 304 L83 305 L83 320 L62 320 Q59 314 72 304Z"/><path d="M95 305 L106 304 Q120 314 118 320 L94 320Z"/></g>}
      {bag && <g fill={color}><path d="M119 110 L132 174" stroke={color} strokeWidth="3" fill="none"/><rect x="119" y="161" width="28" height="25" rx="5"/></g>}
    </svg>
  </div>;
}
