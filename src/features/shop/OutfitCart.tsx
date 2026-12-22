"use client";
import Link from "next/link";
import { CartLine } from "@/lib/cart";
import { readCartOutfits } from "@/lib/fit";
import { formatPrice } from "@/lib/format";
export default function OutfitCart({ items, selected, onToggle, onGroup }: { items: CartLine[]; selected: string[]; onToggle: (id: string) => void; onGroup: (ids: string[]) => void }) {
  const groups = readCartOutfits().map(g => ({ ...g, lines: g.lineIds.map(id => items.find(i => i.cartItemId === id)).filter((i): i is CartLine => !!i) })).filter(g => g.lines.length);
  return <div className="space-y-3">
    {!groups.length && <div className="ui-card p-6"><p>No outfits in your cart yet.</p><Link href="/profile/outfits" className="text-[var(--accent)] font-bold">Open outfit studio</Link></div>}
    {groups.map(g => {
      const available = g.lines.filter(i => !i.unavailable).map(i => i.cartItemId);
      return <section key={g.id} className="ui-card p-4 space-y-3">
        <label className="flex items-center gap-3 font-bold"><input type="checkbox" disabled={!available.length} checked={!!available.length && available.every(id => selected.includes(id))} onChange={() => onGroup(available)}/>{g.name}</label>
        {g.lines.map(i => <label key={i.cartItemId} className="flex items-center gap-3 text-sm"><input type="checkbox" disabled={i.unavailable} checked={!i.unavailable && selected.includes(i.cartItemId)} onChange={() => onToggle(i.cartItemId)}/>
          <span className="flex-1">{i.title} {i.variantName && "· " + i.variantName} {i.unavailable && <strong className="text-red-500">Sold out · Excluded</strong>}</span><span>{formatPrice(i.price * i.quantity)}</span></label>)}
      </section>;
    })}
  </div>;
}
