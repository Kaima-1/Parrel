"use client";

import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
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

/** A captioned list of rows. On phones it is plain rows on the page with a soft band between lists, from md up a glass panel. */
export function Group({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`ui-list ${className}`}>
      {title && <h2 className="ui-list-title">{title}</h2>}
      {children}
    </section>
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
    <div className="ui-header sticky top-0 z-40 flex items-center gap-3 pt-[calc(env(safe-area-inset-top,0px)+12px)] md:pt-[18px]">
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

/** Rounded panel with a title: holds tiles, bars and charts */
export function Panel({ title, right, children, className = "" }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`ui-panel ${className}`}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-3 mb-3.5">
          {title && <h2 className="ui-panel-title truncate">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** A number tile: small label, big value, small line under it. Pass onClick to make it a selectable tab. */
export function Tile({ label, value, sub, on, onClick, tone, className = "" }: { label: ReactNode; value: ReactNode; sub?: ReactNode; on?: boolean; onClick?: () => void; tone?: "good" | "bad"; className?: string }) {
  const color = tone === "good" ? "text-emerald-500" : tone === "bad" ? "text-red-500" : "";
  const body = (
    <>
      <p className="text-[13px] font-semibold text-gray-500 truncate">{label}</p>
      <p className={`mt-1.5 text-[26px] leading-none font-extrabold tracking-tight truncate ${color}`}>{value}</p>
      {sub && <p className="mt-1.5 text-[12.5px] text-gray-500 truncate">{sub}</p>}
    </>
  );
  const cls = `ui-tilecard text-left block ${on ? "on" : ""} ${className}`;
  return onClick ? <button type="button" onClick={onClick} className={`${cls} active:scale-[0.98] transition-transform`}>{body}</button> : <div className={cls}>{body}</div>;
}

/** Pill bar with a label on the left and a value on the right, like a ranked list */
export function BarRow({ label, value, max, display }: { label: ReactNode; value: number; max: number; display?: ReactNode }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="py-1.5">
      <div className="flex items-baseline justify-between gap-3 text-[15px]"><span className="truncate">{label}</span><span className="font-bold tabular-nums">{display ?? value}</span></div>
      <div className="ui-bar mt-1.5"><i style={{ width: `${w}%` }} /></div>
    </div>
  );
}

/** Line chart with a soft fill, drawn without any library */
export function Spark({ data, height = 120, labels }: { data: number[]; height?: number; labels?: [string, string] }) {
  const w = 300, h = height, pad = 6;
  const max = Math.max(1, ...data), min = Math.min(0, ...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => [pad + (i * (w - pad * 2)) / Math.max(1, data.length - 1), h - pad - ((v - min) / span) * (h - pad * 2)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = pts.length ? `${line} L${pts[pts.length - 1][0].toFixed(1)} ${h} L${pts[0][0].toFixed(1)} ${h} Z` : "";
  const id = `sp${data.length}${Math.round(max)}`;
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height }} preserveAspectRatio="none" role="img" aria-label="Trend">
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" /><stop offset="100%" stopColor="var(--accent)" stopOpacity="0" /></linearGradient></defs>
        {area && <path d={area} fill={`url(#${id})`} />}
        {line && <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
      </svg>
      {labels && <div className="flex justify-between text-[12px] text-gray-500 mt-1"><span>{labels[0]}</span><span>{labels[1]}</span></div>}
    </div>
  );
}

/** Vertical bars, for things like busy hours */
export function Bars({ data, labels, height = 150 }: { data: number[]; labels: string[]; height?: number }) {
  const max = Math.max(1, ...data);
  return (
    <div>
      <div className="flex items-end gap-2" style={{ height }}>
        {data.map((v, i) => <div key={i} className="flex-1 rounded-t-2xl" style={{ height: `${Math.max(4, (v / max) * 100)}%`, background: "linear-gradient(180deg, var(--accent), color-mix(in srgb, var(--accent) 55%, #fff))" }} />)}
      </div>
      <div className="flex gap-2 mt-2 text-[12px] text-gray-500">{labels.map((l, i) => <span key={i} className="flex-1 text-center">{l}</span>)}</div>
    </div>
  );
}

/** The frame every Settings page sits in: no top bar swap, a glass title bar glued under the status bar, one centred column */
export function SettingsShell({ title, sub, back = "/settings", right, children, wide = false }: { title: string; sub?: string; back?: string | null; right?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className="ui-page flex flex-col md:flex-row min-h-screen">
      <Navbar hideTopBar />
      <main className="flex-1 min-w-0 pb-28 md:pb-10">
        <PageHeader title={title} sub={sub} back={back} right={right} />
        <div className={`ui-wrap ${wide ? "ui-wrap-wide" : ""} !px-0 md:!px-7 pt-2 md:pt-5`}>{children}</div>
      </main>
    </div>
  );
}
