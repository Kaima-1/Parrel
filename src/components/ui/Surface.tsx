"use client";

import Link from "next/link";
import type { ReactNode } from "react";

/** Small building blocks for the glass look used by Settings, the store dashboard and Admin. */

const CHEVRON = "M9 5l7 7-7 7";

export function Icon({ d, className = "w-5 h-5", stroke = 1.7 }: { d: string; className?: string; stroke?: number }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={stroke} d={d} />
    </svg>
  );
}

export function Card({ children, className = "", small = false }: { children: ReactNode; className?: string; small?: boolean }) {
  return <section className={`${small ? "ui-card-sm" : "ui-card"} overflow-hidden ${className}`}>{children}</section>;
}

/** A captioned group: small title above, one glass card below */
export function Group({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      {title && <h2 className="ui-caption">{title}</h2>}
      <Card>{children}</Card>
    </div>
  );
}

interface RowProps {
  icon?: string;
  label: string;
  hint?: string;
  href?: string;
  onClick?: () => void;
  danger?: boolean;
  /** Hides the arrow, for rows that are not links */
  plain?: boolean;
  right?: ReactNode;
}

/** One row in a card: squircle icon tile, label with a hint, arrow. A link, a button or plain depending on what it is given. */
export function Row({ icon, label, hint, href, onClick, danger = false, plain = false, right }: RowProps) {
  const body = (
    <>
      {icon && <span className={`ui-tile ${danger ? "ui-tile-danger" : ""}`}><Icon d={icon} /></span>}
      <span className="min-w-0 flex-1">
        <span className={`block text-[15.5px] font-semibold leading-tight truncate ${danger ? "text-red-500" : ""}`}>{label}</span>
        {hint && <span className="block text-[12.5px] text-gray-500 mt-0.5 truncate">{hint}</span>}
      </span>
      {right}
      {!plain && !danger && <Icon d={CHEVRON} className="w-[18px] h-[18px] text-gray-400 shrink-0" stroke={2} />}
    </>
  );
  if (href) return <Link href={href} className="ui-row">{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className="ui-row">{body}</button>;
  return <div className="ui-row">{body}</div>;
}

/** The big number tile used on the dashboard and admin overview */
export function Stat({ label, value, hint, icon, tone }: { label: string; value: ReactNode; hint?: ReactNode; icon?: string; tone?: "good" | "warn" | "bad" }) {
  const color = tone === "good" ? "text-emerald-500" : tone === "warn" ? "text-amber-500" : tone === "bad" ? "text-red-500" : "";
  return (
    <div className="ui-card-sm ui-stat min-w-0">
      <div className="flex items-center gap-2 text-gray-500">
        {icon && <span className="ui-tile !w-8 !h-8 !rounded-[10px]"><Icon d={icon} className="w-4 h-4" /></span>}
        <p className="text-[12.5px] font-semibold truncate">{label}</p>
      </div>
      <p className={`mt-2 text-[26px] leading-none font-black tracking-tight truncate ${color}`}>{value}</p>
      {hint && <p className="mt-1.5 text-[12px] text-gray-500 truncate">{hint}</p>}
    </div>
  );
}

/** Page title bar: back arrow on phones, glass, sticks under the app top bar */
export function PageHeader({ title, sub, back = "/settings", right }: { title: string; sub?: string; back?: string | null; right?: ReactNode }) {
  return (
    <div className="ui-header sticky top-[var(--topbar-h,53px)] md:top-0 transition-[top] duration-300 z-40 flex items-center gap-3">
      {back && (
        <Link href={back} aria-label="Back" className="ui-btn-ghost w-10 h-10 shrink-0 !p-0">
          <Icon d="M15 19l-7-7 7-7" className="w-5 h-5" stroke={2} />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-[20px] md:text-[24px] font-extrabold tracking-tight leading-tight truncate">{title}</h1>
        {sub && <p className="text-[12.5px] text-gray-500 truncate">{sub}</p>}
      </div>
      {right}
    </div>
  );
}
