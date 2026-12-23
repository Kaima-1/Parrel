"use client";
import PhotoStrip from "@/components/ui/PhotoStrip";
import { AdminPageSkeleton, ListRowsSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useCallback, useEffect, useRef, useState } from "react";
import SwipePane from "@/components/ui/SwipePane";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Panel, Tile } from "@/components/ui/Surface";
import Navbar from "@/components/layout/Navbar";
import Toast from "@/components/ui/Toast";
import { formatPrice } from "@/lib/format";
import { confirmAsk } from "@/lib/confirm";
import { toCsv } from "@/lib/importRules";
import { uploadMedia } from "@/lib/social";
import { DISPUTE_LABEL, STATUS_BADGE, STATUS_LABEL, orderNumber } from "@/lib/orders";

const TABS = ["Overview", "Disputes", "Refunds", "Stores", "Products", "Reports", "Feedback", "Errors", "Announce", "Users", "Orders", "Payouts", "Adverts", "Settings", "Audit"] as const;
type Tab = (typeof TABS)[number];

const card = "p-4 ui-card";
// Card lists: one per row on phones, two on desktop
const list = "grid gap-3 lg:grid-cols-2 items-start";
const btn = "h-9 px-4 rounded-full text-xs font-bold";
const dark = `${btn} bg-black dark:bg-white text-white dark:text-black`;
const line = `${btn} border border-gray-300 dark:border-gray-700`;
const danger = `${btn} bg-red-600 text-white`;

export default function AdminPage() {
  const router = useRouter();
  const supabase = createClient();
  const [ok, setOk] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("Overview");
  const [toast, setToast] = useState("");
  // Sections already opened stay alive (hidden) so coming back to one is instant; one that has been away a while loads fresh data
  const [seen, setSeen] = useState(() => new Map<Tab, { epoch: number; at: number }>([["Overview", { epoch: 0, at: Date.now() }]]));
  const lastTab = useRef<Tab>("Overview");

  useEffect(() => {
    setSeen((prev) => {
      const next = new Map(prev);
      if (lastTab.current !== tab) {
        const prevE = next.get(lastTab.current);
        if (prevE) prevE.at = Date.now();
      }
      const e = next.get(tab);
      if (!e) next.set(tab, { epoch: 0, at: Date.now() });
      else if (Date.now() - e.at > 2 * 60 * 1000) { e.epoch += 1; e.at = Date.now(); }
      return next;
    });
    lastTab.current = tab;
  }, [tab]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return router.push("/login?next=/admin");
      const { data } = await supabase.rpc("is_admin");
      setOk(!!data);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const say = (e: any, good: string) => setToast(e?.message ? e.message : good);

  if (ok === null) return <AdminPageSkeleton />;
  if (!ok) return <div className="flex min-h-screen ui-page"><Navbar /><main className="flex-1 p-8 flex items-center justify-center text-center"><div><p className="font-bold text-lg mb-2">Admins only</p><Link href="/" className="text-blue-500 font-semibold">Go home</Link></div></main></div>;

  return (
    <div className="flex flex-col md:flex-row min-h-screen ui-page transition-colors">
      <Navbar />
      <div className="flex-1 min-w-0 flex flex-col lg:flex-row">
        {/* Desktop: glass sidebar with every section, the same shape as the store dashboard */}
        <aside className="hidden lg:flex flex-col w-64 shrink-0 p-4 sticky top-0 h-screen">
          <div className="ui-card flex flex-col h-full p-3">
            <div className="flex items-center gap-3 mb-4 px-2 pt-1">
              <span className="ui-tile !w-11 !h-11 !rounded-[14px]"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg></span>
              <div className="min-w-0"><p className="font-bold truncate">Admin console</p><p className="text-xs text-gray-500">Manage Parrel</p></div>
            </div>
            <nav className="flex flex-col gap-0.5 flex-1 overflow-y-auto no-scrollbar" aria-label="Admin sections">
              {TABS.map((t) => (
                <button key={t} onClick={() => setTab(t)} aria-current={tab === t ? "page" : undefined} className={`flex items-center px-3 h-10 rounded-2xl text-sm font-semibold text-left transition-colors ${tab === t ? "bg-[var(--tile-bg)] text-[var(--accent)]" : "text-gray-600 dark:text-gray-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"}`}>{t}</button>
              ))}
            </nav>
          </div>
        </aside>

        <main className="flex-1 min-w-0 pb-28 md:pb-8">
          {/* Phones and tablets: sticky header with the admin identity and the scrolling tab bar */}
          <div className="lg:hidden ui-header sticky top-[var(--topbar-h,53px)] md:top-0 transition-[top] duration-300 z-40 !px-0 !pb-2.5">
            <div className="flex items-center gap-3 px-4 md:px-7 mb-2.5">
              <span className="ui-tile !w-11 !h-11 !rounded-[14px]"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg></span>
              <div className="min-w-0 flex-1"><h1 className="text-[19px] font-black tracking-tight truncate">Admin console</h1><p className="text-[12px] text-gray-500">Manage Parrel</p></div>
            </div>
            <div className="ui-seg mx-4 md:mx-7" role="tablist" aria-label="Admin sections">
              {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`ui-seg-item ${tab === t ? "on" : "text-gray-600 dark:text-gray-300"}`}>{t}</button>)}
            </div>
          </div>
          <SwipePane index={TABS.indexOf(tab)} count={TABS.length} onIndex={(i) => setTab(TABS[i])} className="p-4 md:p-7 lg:p-8 max-w-5xl mx-auto lg:mx-0 min-h-[50dvh]">
            <h2 className="hidden lg:block text-[26px] font-extrabold tracking-tight leading-tight mb-5">{tab}</h2>
            {seen.has("Overview") && <div key={`Overview:${seen.get("Overview")!.epoch}`} hidden={tab !== "Overview"}><Overview supabase={supabase} /></div>}
            {seen.has("Disputes") && <div key={`Disputes:${seen.get("Disputes")!.epoch}`} hidden={tab !== "Disputes"}><Disputes supabase={supabase} say={say} /></div>}
            {seen.has("Refunds") && <div key={`Refunds:${seen.get("Refunds")!.epoch}`} hidden={tab !== "Refunds"}><Refunds supabase={supabase} say={say} /></div>}
            {seen.has("Stores") && <div key={`Stores:${seen.get("Stores")!.epoch}`} hidden={tab !== "Stores"}><Stores supabase={supabase} say={say} /></div>}
            {seen.has("Products") && <div key={`Products:${seen.get("Products")!.epoch}`} hidden={tab !== "Products"}><Products supabase={supabase} say={say} /></div>}
            {seen.has("Reports") && <div key={`Reports:${seen.get("Reports")!.epoch}`} hidden={tab !== "Reports"}><Reports supabase={supabase} say={say} /></div>}
            {seen.has("Feedback") && <div key={`Feedback:${seen.get("Feedback")!.epoch}`} hidden={tab !== "Feedback"}><Feedback supabase={supabase} say={say} /></div>}
            {seen.has("Errors") && <div key={`Errors:${seen.get("Errors")!.epoch}`} hidden={tab !== "Errors"}><Errors supabase={supabase} say={say} /></div>}
            {seen.has("Announce") && <div key={`Announce:${seen.get("Announce")!.epoch}`} hidden={tab !== "Announce"}><Announce supabase={supabase} say={say} /></div>}
            {seen.has("Users") && <div key={`Users:${seen.get("Users")!.epoch}`} hidden={tab !== "Users"}><Users supabase={supabase} say={say} /></div>}
            {seen.has("Orders") && <div key={`Orders:${seen.get("Orders")!.epoch}`} hidden={tab !== "Orders"}><Orders supabase={supabase} /></div>}
            {seen.has("Payouts") && <div key={`Payouts:${seen.get("Payouts")!.epoch}`} hidden={tab !== "Payouts"}><Payouts supabase={supabase} /></div>}
            {seen.has("Adverts") && <div key={`Adverts:${seen.get("Adverts")!.epoch}`} hidden={tab !== "Adverts"}><Adverts supabase={supabase} say={say} /></div>}
            {seen.has("Settings") && <div key={`Settings:${seen.get("Settings")!.epoch}`} hidden={tab !== "Settings"}><Settings supabase={supabase} say={say} /></div>}
            {seen.has("Audit") && <div key={`Audit:${seen.get("Audit")!.epoch}`} hidden={tab !== "Audit"}><Audit supabase={supabase} /></div>}
          </SwipePane>
        </main>
      </div>
      {toast && <Toast text={toast} onDismiss={() => setToast("")} />}
    </div>
  );
}

function useRows<T = any>(fetcher: () => Promise<T[]>, deps: any[] = []) {
  const [rows, setRows] = useState<T[] | null>(null);
  const reload = useCallback(async () => setRows(await fetcher()), deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, [reload]);
  return [rows, reload] as const;
}
/** Saves what is on screen as a spreadsheet file. Every cell is cleaned, so it is safe to open in Excel. */
function downloadCsv(name: string, headers: string[], rows: unknown[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(headers, rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const Empty = ({ text }: { text: string }) => <div className={`${card} text-center text-gray-500 py-10`}>{text}</div>;
const Loading = () => <ListRowsSkeleton rows={3} />;

function Overview({ supabase }: { supabase: any }) {
  const [o, setO] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => { supabase.rpc("admin_overview").then(({ data, error }: any) => { if (error) setErr(error.message); else setO(data); }); }, [supabase]);
  const [weeks, setWeeks] = useState<any[] | null>(null);
  useEffect(() => { supabase.rpc("admin_weekly_metrics", { p_weeks: 8 }).then(({ data }: any) => setWeeks(data || [])); }, [supabase]);
  const [security, setSecurity] = useState<any>(null);
  const [setup, setSetup] = useState<any[] | null>(null);
  useEffect(() => {
    supabase.rpc("admin_security_report").then(({ data }: any) => setSecurity(data || null));
    fetch("/api/admin/config-status").then((r) => (r.ok ? r.json() : null)).then((j) => setSetup(j?.items || null)).catch(() => {});
  }, [supabase]);
  const [queues, setQueues] = useState<any>(null);
  const [referrers, setReferrers] = useState<any[]>([]);
  useEffect(() => {
    supabase.rpc("admin_queue_health").then(({ data }: any) => setQueues(data || null));
    supabase.rpc("admin_top_referrers", { p_limit: 5 }).then(({ data }: any) => setReferrers(data || []));
  }, [supabase]);
  const [usage, setUsage] = useState<any>(null);
  useEffect(() => { supabase.rpc("admin_usage").then(({ data }: any) => setUsage(data || null)); }, [supabase]);
  if (err) return <p className="text-red-500">{err}</p>;
  if (!o) return <Loading />;
  const attention: [string, any, boolean][] = [["Open disputes", o.open_disputes, o.open_disputes > 0], ["Pending refunds", o.pending_refunds, o.pending_refunds > 0], ["Stores awaiting verification", o.pending_verifications, o.pending_verifications > 0], ["Payouts in progress", o.queued_payouts, false]];
  return (
    <div className="space-y-4">
      <Panel title="Needs attention">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{attention.map(([l, v, hot]) => <Tile key={l} label={l} value={v ?? 0} tone={hot ? "bad" : undefined} className={hot ? "on" : ""} />)}</div>
      </Panel>
      <Panel title="Platform">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Tile label="Users" value={o.users} /><Tile label="Stores" value={o.stores} /><Tile label="Live products" value={o.products} /><Tile label="Orders" value={o.orders} />
        </div>
      </Panel>
      <Panel title="Money" right={<span className="text-[12.5px] text-gray-500">Last 30 days</span>}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Tile label="Paid orders" value={o.paid_orders_30d} /><Tile label="Sales" value={formatPrice(o.gmv_30d)} /><Tile label="Commission earned" value={formatPrice(o.commission_earned)} /><Tile label="Owed to sellers" value={formatPrice(o.unpaid_balance)} sub="Right now" />
        </div>
      </Panel>
      <div className={card}>
        <h3 className="font-bold mb-2">Money check</h3>
        <p className="text-sm text-gray-500 mb-3">Compare these with the Paystack dashboard every week. They should match.</p>
        <div className="grid sm:grid-cols-3 gap-3 text-sm">
          <div><p className="text-gray-500">Received from buyers</p><p className="font-bold">{formatPrice(o.cash_in)}</p></div>
          <div><p className="text-gray-500">Refunded to buyers</p><p className="font-bold">{formatPrice(o.cash_out_refunds)}</p></div>
          <div><p className="text-gray-500">Paid out to sellers</p><p className="font-bold">{formatPrice(o.cash_out_payouts)}</p></div>
        </div>
      </div>
      {usage && (() => {
        const MB = 1024 * 1024;
        const gauges = [["Database", usage.db_bytes, 500 * MB, "500 MB"], ["Stored files in Supabase", usage.files_bytes, 1024 * MB, "1 GB"]] as [string, number, number, string][];
        return (
          <div className={card}>
            <h3 className="font-bold mb-1">Free plan usage</h3>
            <p className="text-sm text-gray-500 mb-3">Upgrade before a bar reaches the end. Amber means 70 percent used, red means 90 percent.</p>
            <div className="space-y-3">{gauges.map(([label, used, max, maxLabel]) => {
              const pct = Math.min(100, Math.round((used / max) * 100));
              return (<div key={label}><div className="flex justify-between text-sm mb-1"><span className="font-semibold">{label}</span><span className="text-gray-500">{(used / MB).toFixed(1)} MB of {maxLabel} ({pct}%)</span></div>
                <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden"><div className={`h-full rounded-full ${pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-green-500"}`} style={{ width: `${Math.max(pct, 2)}%` }} /></div></div>);
            })}</div>
            {(usage.tables || []).length > 0 && <div className="mt-4 overflow-x-auto no-scrollbar"><table className="w-full text-sm whitespace-nowrap"><thead><tr className="text-left text-[11px] uppercase tracking-wider text-gray-500"><th className="py-1 pr-4">Biggest tables</th><th className="pr-4">Rows</th><th>Size</th></tr></thead><tbody>{usage.tables.map((t: any) => <tr key={t.name} className="border-t border-gray-100 dark:border-gray-800"><td className="py-1.5 pr-4 font-mono text-xs">{t.name}</td><td className="pr-4">{Number(t.rows).toLocaleString()}</td><td>{(t.bytes / MB).toFixed(1)} MB</td></tr>)}</tbody></table></div>}
          </div>
        );
      })()}
      {setup && (
        <div className={card}>
          <h3 className="font-bold mb-1">Setup status</h3>
          <p className="text-sm text-gray-500 mb-3">A tick means the setting is filled in. This only shows yes or no, never the secret itself.</p>
          <div className="divide-y divide-gray-100 dark:divide-gray-800 text-sm">
            {setup.map((i: any) => (
              <div key={i.key} className="py-2 flex items-start gap-3">
                <span className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${i.ok ? "bg-green-500 text-white" : "bg-orange-500 text-white"}`}>{i.ok ? "✓" : "!"}</span>
                <div className="min-w-0"><p className="font-semibold">{i.label}</p>{!i.ok && <p className="text-xs text-gray-500">{i.why}</p>}</div>
              </div>
            ))}
          </div>
        </div>
      )}
      {security && (() => {
        const groups: [string, string, string[]][] = [
          ["Tables with row security off", "Anyone with the public key could read or change these. Turn security on and add rules.", security.tables_without_rls || []],
          ["Functions a signed out visitor can run", "These run with owner rights. Close any that are not meant to be public.", security.open_functions || []],
          ["Tables a signed out visitor can write to", "Signed out visitors should not need to write anywhere.", security.anon_can_write || []],
          ["Write rules that let everyone through", "A rule that is always true allows every row. Check each one is on purpose.", (security.open_write_policies || []).map((p: any) => `${p.table}: ${p.policy} (${p.command})`)],
        ];
        const total = groups.reduce((n, g) => n + g[2].length, 0);
        return (
          <div className={card}>
            <h3 className="font-bold mb-1">Security check</h3>
            <p className="text-sm text-gray-500 mb-3">{total === 0 ? "Nothing to fix right now." : `${total} item${total === 1 ? "" : "s"} to look at. Some may be on purpose.`}</p>
            <div className="space-y-2">{groups.filter((g) => g[2].length > 0).map(([title, why, items]) => (
              <details key={title} className="ui-card-sm px-3 py-2">
                <summary className="cursor-pointer text-sm font-semibold">{title} ({items.length})</summary>
                <p className="text-xs text-gray-500 mt-1">{why}</p>
                <p className="text-xs font-mono mt-2 break-words">{items.join(", ")}</p>
              </details>
            ))}</div>
          </div>
        );
      })()}
      {queues && (
        <div className={card}>
          <h3 className="font-bold mb-1">Background jobs</h3>
          <p className="text-sm text-gray-500 mb-3">These should stay near zero. If a number keeps growing, the 10 minute maintenance job is not running, or emails are not set up.</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            {[["Emails waiting", queues.emails_waiting], ["Files to delete", queues.files_waiting], ["Open errors", queues.open_errors], ["Last weekly summary", queues.last_digest ? new Date(queues.last_digest).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "Not yet"]].map(([l, v]) => (
              <div key={l as string}><p className="text-gray-500">{l as string}</p><p className="font-bold text-lg">{v as any}</p></div>
            ))}
          </div>
        </div>
      )}
      {referrers.length > 0 && (
        <div className={card}>
          <h3 className="font-bold mb-2">Top referrers</h3>
          <div className="divide-y divide-gray-100 dark:divide-gray-800 text-sm">{referrers.map((r: any) => <div key={r.username} className="py-2 flex justify-between"><span className="font-semibold">@{r.username}</span><span className="text-gray-500">{r.joined} joined</span></div>)}</div>
        </div>
      )}
      <div className={card}>
        <h3 className="font-bold mb-1">Weekly numbers</h3>
        <p className="text-sm text-gray-500 mb-3">Check these every Friday. Day 7 return is the share of people who joined that week and did something again a week or more later.</p>
        {!weeks ? <Loading /> : (
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-sm whitespace-nowrap">
              <thead><tr className="text-left text-[11px] uppercase tracking-wider text-gray-500">{["Week of", "Sign ups", "Stores", "Products", "Orders", "Repeat buyers", "Posts", "Messages", "Day 7 return"].map((h) => <th key={h} className="py-2 pr-4 font-bold">{h}</th>)}</tr></thead>
              <tbody>{[...weeks].reverse().map((w: any) => (
                <tr key={w.week} className="border-t border-gray-100 dark:border-gray-800">
                  <td className="py-2 pr-4 font-semibold">{new Date(w.week).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</td>
                  <td className="pr-4">{w.signups}</td><td className="pr-4">{w.stores}</td><td className="pr-4">{w.products}</td><td className="pr-4">{w.orders}</td><td className="pr-4">{w.repeat_buyers}</td><td className="pr-4">{w.posts}</td><td className="pr-4">{w.messages}</td>
                  <td className="pr-4">{w.cohort > 0 ? `${Math.round((w.returned / w.cohort) * 100)}% (${w.returned} of ${w.cohort})` : "Too early"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function Disputes({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [rows, reload] = useRows(async () => (await supabase.from("disputes").select("*, orders ( id, reference, total, store_id, stores:store_id ( name ) )").order("created_at", { ascending: false }).limit(60)).data || []);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const decide = async (id: string, refund: boolean) => { const { error } = await supabase.rpc("decide_dispute", { p_dispute_id: id, p_refund: refund, p_note: notes[id] || null }); say(error, refund ? "Buyer refunded." : "Decided for the seller."); reload(); };
  if (!rows) return <Loading />;
  if (rows.length === 0) return <Empty text="No disputes." />;
  return <div className={list}>{rows.map((d: any) => {
    const order = Array.isArray(d.orders) ? d.orders[0] : d.orders;
    const open = ["open", "seller_responded"].includes(d.status);
    return (
      <div key={d.id} className={card}>
        <div className="flex justify-between gap-3"><div><p className="font-mono text-xs text-gray-500">{order ? orderNumber(order) : ""}</p><p className="font-bold">{d.reason}</p></div><div className="text-right"><p className="font-bold">{formatPrice(order?.total)}</p><p className="text-[11px] font-bold uppercase tracking-wider text-orange-500">{DISPUTE_LABEL[d.status]}</p></div></div>
        {d.details && <p className="text-sm mt-2 whitespace-pre-wrap break-words"><span className="font-semibold">Buyer:</span> {d.details}</p>}
        {d.seller_response && <p className="text-sm mt-1 whitespace-pre-wrap break-words"><span className="font-semibold">Seller:</span> {d.seller_response}</p>}
        {d.photos?.length > 0 && <PhotoStrip urls={d.photos} size={40} className="mt-3" />}
        {open ? (<div className="mt-3 space-y-2">
          <input value={notes[d.id] || ""} onChange={(e) => setNotes((n) => ({ ...n, [d.id]: e.target.value }))} placeholder="Decision note (shown to both sides)" className="w-full h-10 rounded-full border border-gray-300 dark:border-gray-700 bg-transparent px-4 text-[16px]" />
          <div className="flex gap-2"><button className={dark} onClick={() => decide(d.id, true)}>Refund buyer</button><button className={line} onClick={() => decide(d.id, false)}>Side with seller</button></div>
        </div>) : d.decision_note && <p className="text-sm text-gray-500 mt-2">Decision: {d.decision_note}</p>}
      </div>
    );
  })}</div>;
}

function Refunds({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [rows, reload] = useRows(async () => (await supabase.from("refunds").select("*, orders ( id, reference, total, status )").order("created_at", { ascending: false }).limit(60)).data || []);
  const send = async (orderId: string) => {
    const res = await fetch("/api/admin/refund", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId }) });
    const j = await res.json().catch(() => ({}));
    say(res.ok ? null : { message: (j as any).error || "Refund failed" }, "Refund sent.");
    reload();
  };
  if (!rows) return <Loading />;
  if (rows.length === 0) return <Empty text="No refunds." />;
  return <div className={list}>{rows.map((r: any) => {
    const order = Array.isArray(r.orders) ? r.orders[0] : r.orders;
    return (<div key={r.id} className={`${card} flex items-center justify-between gap-3`}>
      <div className="min-w-0"><p className="font-mono text-xs text-gray-500">{order ? orderNumber(order) : ""}</p><p className="font-bold">{formatPrice(r.amount)}</p><p className="text-xs text-gray-500 break-words">{r.reason}</p></div>
      {r.status === "pending" ? <button className={dark} onClick={() => send(r.order_id)}>Send refund</button> : <span className="text-[11px] font-bold uppercase tracking-wider text-green-600">{r.status}</span>}
    </div>);
  })}</div>;
}

function Stores({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [rows, reload] = useRows(async () => (await supabase.from("stores").select("id, name, handle, verification_status, verification_doc, verification_note, owner_id, created_at").order("created_at", { ascending: false }).limit(100)).data || []);
  const [note, setNote] = useState<Record<string, string>>({});
  const view = async (path: string) => { const { data, error } = await supabase.storage.from("verification").createSignedUrl(path, 120); if (error) say(error, ""); else window.open(data.signedUrl, "_blank"); };
  const review = async (id: string, approve: boolean) => { const { error } = await supabase.rpc("admin_review_store", { p_store: id, p_approve: approve, p_note: note[id] || null }); say(error, approve ? "Store verified." : "Verification rejected."); reload(); };
  if (!rows) return <Loading />;
  const sorted = [...rows].sort((a: any, b: any) => (b.verification_status === "pending" ? 1 : 0) - (a.verification_status === "pending" ? 1 : 0));
  return <div className={list}>{sorted.map((s: any) => (
    <div key={s.id} className={card}>
      <div className="flex justify-between gap-3"><div className="min-w-0"><p className="font-bold break-words">{s.name}</p><Link href={`/store/${s.handle}`} className="text-xs text-blue-500">@{s.handle}</Link></div>
        <span className={`self-start px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${s.verification_status === "approved" ? "bg-green-100 text-green-700" : s.verification_status === "pending" ? "bg-yellow-100 text-yellow-700" : "bg-gray-100 dark:bg-gray-800 text-gray-500"}`}>{s.verification_status}</span></div>
      {s.verification_status === "pending" && (<div className="mt-3 space-y-2">
        {s.verification_doc && <button className={line} onClick={() => view(s.verification_doc)}>View ID</button>}
        <input value={note[s.id] || ""} onChange={(e) => setNote((n) => ({ ...n, [s.id]: e.target.value }))} placeholder="Note (shown to the seller if rejected)" className="w-full h-10 rounded-full border border-gray-300 dark:border-gray-700 bg-transparent px-4 text-[16px]" />
        <div className="flex gap-2"><button className={dark} onClick={() => review(s.id, true)}>Approve</button><button className={danger} onClick={() => review(s.id, false)}>Reject</button></div>
      </div>)}
    </div>))}</div>;
}

function Reports({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [rows, reload] = useRows(async () => {
    const [p, c, pr, u] = await Promise.all([
      supabase.from("post_reports").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(40),
      supabase.from("comment_reports").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(40),
      supabase.from("product_reports").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(40),
      supabase.from("user_reports").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(40),
    ]);
    return [
      ...(p.data || []).map((r: any) => ({ ...r, kind: "post", target: r.post_id, link: `/post/${r.post_id}` })),
      ...(c.data || []).map((r: any) => ({ ...r, kind: "comment", target: r.comment_id, link: null })),
      ...(pr.data || []).map((r: any) => ({ ...r, kind: "product", target: r.product_id, link: `/product/${r.product_id}` })),
      ...(u.data || []).map((r: any) => ({ ...r, kind: "user", target: r.reported_user_id, link: null })),
    ].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
  });
  const resolve = async (r: any, remove: boolean) => { const { error } = await supabase.rpc("admin_resolve_report", { p_kind: r.kind, p_report: r.id, p_remove: remove, p_note: null }); say(error, remove ? "Content removed." : "Report dismissed."); reload(); };
  if (!rows) return <Loading />;
  if (rows.length === 0) return <Empty text="No open reports." />;
  return <div className={list}>{rows.map((r: any) => (
    <div key={`${r.kind}-${r.id}`} className={`${card} flex items-center justify-between gap-3`}>
      <div className="min-w-0"><p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{r.kind} report</p><p className="font-semibold break-words">{r.reason}{r.details ? `: ${r.details}` : ""}</p><p className="text-xs text-gray-500">{new Date(r.created_at).toLocaleString()}</p>{r.link && <Link href={r.link} className="text-xs text-blue-500 font-semibold">Open</Link>}{r.kind === "user" && <span className="text-xs text-gray-500"> Use the Users tab to act on the account.</span>}</div>
      <div className="flex gap-2 shrink-0"><button className={line} onClick={() => resolve(r, false)}>Dismiss</button>{r.kind !== "user" && <button className={danger} onClick={() => resolve(r, true)}>Remove</button>}</div>
    </div>))}</div>;
}

function Users({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [q, setQ] = useState("");
  const [rows, reload] = useRows(async () => {
    let query = supabase.from("profiles").select("id, username, display_name, is_admin, banned, suspended_until, created_at").order("created_at", { ascending: false }).limit(40);
    if (q.trim()) query = query.or(`username.ilike.%${q.trim()}%,display_name.ilike.%${q.trim()}%`);
    return (await query).data || [];
  }, [q]);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const showEmail = async (id: string) => {
    const { data, error } = await supabase.rpc("admin_get_user_email", { p_user: id });
    if (error) return say(error, "");
    setEmails((e) => ({ ...e, [id]: data || "No email on file" }));
  };
  const chatBan = async (id: string) => {
    const note = window.prompt("Reason (the person may see this)");
    if (note === null) return;
    const { error } = await supabase.rpc("admin_set_chat_ban", { p_user: id, p_days: 7, p_note: note });
    say(error, "Chat ban set for 7 days.");
  };
  const liftChatBan = async (id: string) => {
    const { error } = await supabase.rpc("admin_lift_chat_ban", { p_user: id });
    say(error, "Chat ban lifted.");
  };
  const act = async (id: string, action: string) => {
    const note = action === "warn" || action === "ban" || action === "suspend" ? window.prompt("Reason (the person may see this)") : "";
    if (note === null) return;
    const { error } = await supabase.rpc("admin_set_user_status", { p_user: id, p_action: action, p_note: note });
    say(error, "Done."); reload();
  };
  const pill = "inline-flex items-center h-5 px-2 rounded-full text-[10px] font-bold uppercase tracking-wider";
  return (<div className="space-y-3">
    <div className="flex flex-col sm:flex-row gap-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search username or name" className="flex-1 min-w-0 w-full h-11 rounded-full px-4 text-[16px] ui-glass" />
      <button className={`${line} h-11 justify-center`} disabled={!rows || rows.length === 0} onClick={() => downloadCsv("parrel-users", ["Username", "Name", "Admin", "Banned", "Joined"], (rows || []).map((u: any) => [u.username, u.display_name, u.is_admin ? "yes" : "", u.banned ? "yes" : "", new Date(u.created_at).toLocaleDateString()]))}>Export CSV</button>
    </div>
    {!rows ? <Loading /> : <div className={list}>{rows.map((u: any) => {
      const suspended = u.suspended_until && new Date(u.suspended_until) > new Date();
      const name = u.display_name || u.username || "?";
      return (<div key={u.id} className={card}>
        <div className="flex items-start gap-3">
          <span aria-hidden className="w-10 h-10 rounded-full bg-black/[0.06] dark:bg-white/10 text-sm font-black uppercase flex items-center justify-center shrink-0">{name.slice(0, 1)}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Link href={`/user/${u.username}`} className="font-bold break-words">{name}</Link>
              {u.is_admin && <span className={`${pill} bg-blue-500/10 text-blue-600 dark:text-blue-400`}>Admin</span>}
              {u.banned && <span className={`${pill} bg-red-500/10 text-red-600 dark:text-red-400`}>Banned</span>}
              {suspended && <span className={`${pill} bg-amber-500/10 text-amber-600 dark:text-amber-400`}>Suspended</span>}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">@{u.username} · joined {new Date(u.created_at).toLocaleDateString()}</p>
            {emails[u.id] ? <p className="text-xs font-mono break-all mt-1">{emails[u.id]}</p> : <button className="mt-1 text-xs font-semibold text-blue-500" onClick={() => showEmail(u.id)}>Show email</button>}
          </div>
        </div>
        {!u.is_admin && <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          <button className={`${line} w-full sm:w-auto`} onClick={() => act(u.id, "warn")}>Warn</button>
          <button className={`${line} w-full sm:w-auto`} onClick={() => chatBan(u.id)}>Chat ban 7d</button>
          <button className={`${line} w-full sm:w-auto`} onClick={() => liftChatBan(u.id)}>Lift chat ban</button>
          {u.banned || suspended ? <button className={`${dark} w-full sm:w-auto`} onClick={() => act(u.id, "restore")}>Restore</button> : <><button className={`${line} w-full sm:w-auto`} onClick={() => act(u.id, "suspend")}>Suspend 7d</button><button className={`${danger} w-full sm:w-auto`} onClick={() => act(u.id, "ban")}>Ban</button></>}
        </div>}
      </div>);
    })}</div>}
    {rows && rows.length === 0 && <Empty text="No users found." />}
  </div>);
}

function Orders({ supabase }: { supabase: any }) {
  const [q, setQ] = useState("");
  const [rows] = useRows(async () => {
    let query = supabase.from("orders").select("id, reference, total, status, created_at, stores:store_id ( name )").order("created_at", { ascending: false }).limit(50);
    if (q.trim()) query = query.ilike("reference", `%${q.trim()}%`);
    return (await query).data || [];
  }, [q]);
  return (<div className="space-y-3">
    <div className="flex gap-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order number" className="flex-1 min-w-0 w-full h-11 rounded-full px-4 text-[16px] ui-glass" />
      <button className={line} disabled={!rows || rows.length === 0} onClick={() => downloadCsv("parrel-orders", ["Order", "Store", "Status", "Total (NGN)", "Date"], (rows || []).map((o: any) => { const st = Array.isArray(o.stores) ? o.stores[0] : o.stores; return [orderNumber(o), st?.name, STATUS_LABEL[o.status] || o.status, o.total / 100, new Date(o.created_at).toLocaleDateString()]; }))}>Export CSV</button>
    </div>
    {!rows ? <Loading /> : <div className={list}>{rows.map((o: any) => {
      const store = Array.isArray(o.stores) ? o.stores[0] : o.stores;
      return <div key={o.id} className={`${card} flex items-center justify-between gap-3`}><div className="min-w-0"><p className="font-mono text-xs text-gray-500">{orderNumber(o)}</p><p className="font-semibold break-words">{store?.name}</p><p className="text-xs text-gray-500">{new Date(o.created_at).toLocaleString()}</p></div><div className="text-right shrink-0"><p className="font-bold">{formatPrice(o.total)}</p><span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${STATUS_BADGE[o.status] || ""}`}>{STATUS_LABEL[o.status] || o.status}</span></div></div>;
    })}</div>}
  </div>);
}

function Payouts({ supabase }: { supabase: any }) {
  const [rows] = useRows(async () => (await supabase.from("payouts").select("*, stores:store_id ( name )").order("created_at", { ascending: false }).limit(60)).data || []);
  if (!rows) return <Loading />;
  if (rows.length === 0) return <Empty text="No payouts yet." />;
  return <div className={list}>{rows.map((p: any) => {
    const store = Array.isArray(p.stores) ? p.stores[0] : p.stores;
    return <div key={p.id} className={`${card} flex items-center justify-between gap-3`}><div className="min-w-0"><p className="font-bold break-words">{store?.name}</p><p className="text-xs text-gray-500">{p.reference} · {new Date(p.created_at).toLocaleString()}</p>{p.failure_reason && <p className="text-xs text-red-500">{p.failure_reason}</p>}</div><div className="text-right shrink-0"><p className="font-bold">{formatPrice(p.amount)}</p><span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{p.status}</span></div></div>;
  })}</div>;
}

// Shop banner adverts: image, text, button label and link. Saved changes show on the shop page straight away.
function Adverts({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [rows, reload] = useRows(async () => (await supabase.from("adverts").select("*").order("sort_order").order("created_at")).data || []);
  const [busy, setBusy] = useState("");
  const blank = { title: "", subtitle: "", cta_label: "", link_url: "", image_url: null as string | null, active: true };
  const add = async () => {
    const { error } = await supabase.from("adverts").insert({ ...blank, title: "New advert", sort_order: (rows?.length || 0) });
    say(error, "Advert added."); reload();
  };
  const save = async (a: any, patch: any) => {
    const { error } = await supabase.from("adverts").update(patch).eq("id", a.id);
    say(error, "Saved."); reload();
  };
  const del = async (a: any) => {
    const { error } = await supabase.from("adverts").delete().eq("id", a.id);
    say(error, "Advert deleted."); reload();
  };
  const move = async (a: any, dir: -1 | 1) => {
    const list = (rows || []) as any[];
    const i = list.findIndex((x) => x.id === a.id);
    const other = list[i + dir];
    if (!other) return;
    await Promise.all([
      supabase.from("adverts").update({ sort_order: other.sort_order }).eq("id", a.id),
      supabase.from("adverts").update({ sort_order: a.sort_order }).eq("id", other.id),
    ]);
    reload();
  };
  const pick = async (a: any, file?: File | null) => {
    if (!file) return;
    setBusy(a.id);
    try {
      const { data: { user } } = await getAuthUser(supabase);
      const url = await uploadMedia(supabase, user?.id || "admin", file, "advert");
      await save(a, { image_url: url });
    } catch (e: any) { say({ message: e?.message || "Upload failed." }, ""); }
    setBusy("");
  };
  const field = "w-full h-10 px-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent text-sm";
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">These slides rotate at the top of the Shop page. Use a wide photo (about 2:1).</p>
        <button onClick={add} className={dark}>Add advert</button>
      </div>
      {rows === null ? <ListRowsSkeleton rows={3} /> : rows.length === 0 ? <div className={card}>No adverts yet.</div> : <div className={list}>{rows.map((a: any, i: number) => (
        <div key={a.id} className={card}>
          <div className="flex gap-3">
            <label className="relative w-32 h-20 shrink-0 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-xs font-semibold text-gray-500 cursor-pointer">
              {a.image_url ? <img src={a.image_url} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <span>{busy === a.id ? "Uploading..." : "Add image"}</span>}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { pick(a, e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <div className="flex-1 min-w-0 space-y-2">
              <input defaultValue={a.title} placeholder="Title" onBlur={(e) => e.target.value !== a.title && save(a, { title: e.target.value })} className={field} />
              <input defaultValue={a.subtitle} placeholder="Text under the title" onBlur={(e) => e.target.value !== a.subtitle && save(a, { subtitle: e.target.value })} className={field} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <input defaultValue={a.cta_label} placeholder="Button label (optional)" onBlur={(e) => e.target.value !== a.cta_label && save(a, { cta_label: e.target.value })} className={field} />
            <input defaultValue={a.link_url} placeholder="Link, for example /explore" onBlur={(e) => e.target.value !== a.link_url && save(a, { link_url: e.target.value })} className={field} />
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <button onClick={() => save(a, { active: !a.active })} className={a.active ? dark : line}>{a.active ? "Showing" : "Hidden"}</button>
            <button disabled={i === 0} onClick={() => move(a, -1)} className={`${line} disabled:opacity-30`}>Up</button>
            <button disabled={i === rows.length - 1} onClick={() => move(a, 1)} className={`${line} disabled:opacity-30`}>Down</button>
            {a.image_url && <button onClick={() => save(a, { image_url: null })} className={line}>Remove image</button>}
            <button onClick={() => del(a)} className={`${danger} ml-auto`}>Delete</button>
          </div>
        </div>
      ))}</div>}
    </div>
  );
}

function Settings({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [settings, reloadS] = useRows(async () => (await supabase.from("platform_settings").select("*").order("key")).data || []);
  const [flags, reloadF] = useRows(async () => (await supabase.from("feature_flags").select("*").order("key")).data || []);
  const [words, reloadW] = useRows(async () => (await supabase.from("banned_keywords").select("*").order("word")).data || []);
  const [word, setWord] = useState("");
  const [severe, setSevere] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const save = async (key: string) => {
    let value: any;
    try { value = JSON.parse(draft[key]); } catch { return say({ message: "That value is not valid. Use a number, true, false, or text in quotes." }, ""); }
    const { error } = await supabase.rpc("admin_set_setting", { p_key: key, p_value: value }); say(error, "Saved."); reloadS();
  };
  const HELP: Record<string, string> = {
    payment_mode: 'Use "test" while building (orders are paid at once). Use "paystack" when real payments are ready.',
    commission_bps: "Parrel's share in basis points. 500 means 5 percent.",
    min_payout_kobo: "Smallest payout in kobo. 100000 is 1,000 naira.",
    dispute_window_days: "Days after completion that a buyer can still open a dispute.",
    review_requires_purchase: "true means only buyers who received the item can review it.",
  };
  return (<div className="space-y-6">
    <section><h3 className="font-bold mb-2">Platform settings</h3><div className="space-y-3">{(settings || []).map((s: any) => (
      <div key={s.key} className={card}><p className="font-mono text-sm font-bold">{s.key}</p><p className="text-xs text-gray-500 mb-2">{HELP[s.key]}</p>
        <div className="flex gap-2"><input value={draft[s.key] ?? JSON.stringify(s.value)} onChange={(e) => setDraft((d) => ({ ...d, [s.key]: e.target.value }))} className="flex-1 min-w-0 h-10 rounded-full border border-gray-300 dark:border-gray-700 bg-transparent px-4 text-[16px] font-mono" /><button className={dark} onClick={() => save(s.key)}>Save</button></div></div>))}</div></section>
    <section><h3 className="font-bold mb-2">Feature flags</h3><div className="space-y-3">{(flags || []).map((f: any) => (
      <div key={f.key} className={`${card} flex items-center justify-between gap-3`}><div><p className="font-mono text-sm font-bold">{f.key}</p><p className="text-xs text-gray-500">{f.description}</p></div>
        <button onClick={async () => { const { error } = await supabase.rpc("admin_set_flag", { p_key: f.key, p_enabled: !f.enabled }); say(error, "Saved."); reloadF(); }} aria-pressed={f.enabled} className={`w-12 h-7 rounded-full flex items-center px-1 transition-colors shrink-0 ${f.enabled ? "bg-blue-500" : "bg-gray-300 dark:bg-gray-600"}`}><span className={`w-5 h-5 rounded-full bg-white transition-transform ${f.enabled ? "translate-x-5" : ""}`} /></button></div>))}</div></section>
    <section>
      <div className="flex items-baseline justify-between gap-3 mb-1"><h3 className="font-bold">Blocked words</h3>{words && words.length > 0 && <span className="text-xs font-semibold text-gray-500">{words.length} {words.length === 1 ? "word" : "words"}</span>}</div>
      <p className="text-xs text-gray-500 mb-3 max-w-3xl">Restricted everywhere: usernames, names, bios, store and product text, posts, comments, messages, reviews and questions, including edits. A word is matched as a whole word, with number and symbol tricks caught. Tick severe to also block it inside other words and inside names with spaces removed.</p>
      <div className={card}>
        <div className="flex flex-col sm:flex-row gap-2">
          <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="Add a word or phrase" className="flex-1 min-w-0 h-11 rounded-full border border-gray-300 dark:border-gray-700 bg-transparent px-4 text-[16px]" />
          <label className="h-11 px-4 rounded-full border border-gray-300 dark:border-gray-700 flex items-center gap-2 text-xs font-semibold shrink-0 cursor-pointer"><input type="checkbox" checked={severe} onChange={(e) => setSevere(e.target.checked)} />Severe</label>
          <button className="h-11 px-5 rounded-full text-xs font-bold bg-black dark:bg-white text-white dark:text-black disabled:opacity-40" disabled={!word.trim()} onClick={async () => { if (!word.trim()) return; const { error } = await supabase.from("banned_keywords").insert({ word: word.trim().toLowerCase(), contains: severe }); say(error, "Added."); setWord(""); setSevere(false); reloadW(); }}>Add word</button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 max-h-56 overflow-y-auto no-scrollbar">
          {!words ? <p className="text-xs text-gray-500">Loading blocked words...</p> : words.length === 0 ? <p className="text-xs text-gray-500">No blocked words yet.</p> : words.map((w: any) => (
            <button key={w.word} onClick={async () => { await supabase.from("banned_keywords").delete().eq("word", w.word); reloadW(); }} aria-label={`Remove ${w.word}`} className={`h-9 pl-3 pr-2 rounded-full inline-flex items-center gap-2 text-xs font-semibold transition active:scale-95 ${w.contains ? "bg-red-500/10 text-red-600 dark:text-red-400" : "bg-black/[0.05] dark:bg-white/10"}`}>
              <span>{w.word}</span>
              {w.contains && <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">Severe</span>}
              <span aria-hidden className="w-5 h-5 rounded-full grid place-items-center bg-black/10 dark:bg-white/15 text-[13px] leading-none">×</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  </div>);
}

function Audit({ supabase }: { supabase: any }) {
  const [rows] = useRows(async () => (await supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(100)).data || []);
  if (!rows) return <Loading />;
  if (rows.length === 0) return <Empty text="No admin actions yet." />;
  return <div className={list}>{rows.map((a: any) => <div key={a.id} className={card}><p className="font-semibold text-sm">{a.action} <span className="text-gray-500 font-normal">· {a.target_type} {a.target_id}</span></p><p className="text-xs text-gray-500">{new Date(a.created_at).toLocaleString()}{a.details?.note ? ` · ${a.details.note}` : ""}</p></div>)}</div>;
}

function Products({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [q, setQ] = useState("");
  const [rows, reload] = useRows(async () => {
    let query = supabase.from("products").select("id, title, published, admin_hidden, admin_hidden_note, created_at, stores ( name, handle )").order("created_at", { ascending: false }).limit(50);
    if (q.trim()) query = query.ilike("title", `%${q.trim().replace(/[%,]/g, " ")}%`);
    return (await query).data || [];
  }, [q]);
  const [note, setNote] = useState<Record<string, string>>({});
  const set = async (id: string, hidden: boolean) => { const { error } = await supabase.rpc("admin_set_product_hidden", { p_product: id, p_hidden: hidden, p_note: note[id] || null }); say(error, hidden ? "Product hidden." : "Product restored."); reload(); };
  return (<div className="space-y-3">
    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products by title" className="w-full h-11 rounded-full border border-gray-300 dark:border-gray-700 bg-transparent px-4 text-[16px] outline-none" />
    {!rows ? <Loading /> : rows.length === 0 ? <Empty text="No products found." /> : <div className={list}>{rows.map((p: any) => {
      const store: any = Array.isArray(p.stores) ? p.stores[0] : p.stores;
      return (<div key={p.id} className={card}>
        <div className="flex justify-between gap-3"><div className="min-w-0"><Link href={`/product/${p.id}`} className="font-bold break-words block">{p.title}</Link><p className="text-xs text-gray-500 break-words">{store?.name || "Unknown store"}</p></div>
          <span className={`self-start px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${p.admin_hidden ? "bg-red-100 text-red-700" : p.published ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>{p.admin_hidden ? "Hidden by admin" : p.published ? "Published" : "Draft"}</span></div>
        {p.admin_hidden_note && <p className="text-xs text-gray-500 mt-2">Note: {p.admin_hidden_note}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {!p.admin_hidden && <input value={note[p.id] || ""} onChange={(e) => setNote((n) => ({ ...n, [p.id]: e.target.value }))} placeholder="Reason (optional)" className="flex-1 min-w-[160px] h-10 rounded-full border border-gray-300 dark:border-gray-700 bg-transparent px-4 text-sm outline-none" />}
          {p.admin_hidden ? <button className={dark} onClick={() => set(p.id, false)}>Restore</button> : <button className={danger} onClick={() => set(p.id, true)}>Hide</button>}
        </div>
      </div>);
    })}</div>}
  </div>);
}

function Feedback({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [rows, reload] = useRows(async () => {
    const { data } = await supabase.from("feedback").select("*").order("created_at", { ascending: false }).limit(60);
    const ids = Array.from(new Set((data || []).map((f: any) => f.user_id)));
    const people = new Map<string, any>();
    if (ids.length) { const { data: ps } = await supabase.from("profiles").select("id, username, display_name").in("id", ids); (ps || []).forEach((p: any) => people.set(p.id, p)); }
    return (data || []).map((f: any) => ({ ...f, person: people.get(f.user_id) || null }));
  });
  const [reply, setReply] = useState<Record<string, string>>({});
  const act = async (id: string, status: string) => { const { error } = await supabase.rpc("admin_update_feedback", { p_id: id, p_status: status, p_reply: reply[id] || null }); say(error, status === "resolved" ? "Answered." : "Saved."); reload(); };
  if (!rows) return <Loading />;
  if (rows.length === 0) return <Empty text="No messages yet." />;
  const order: Record<string, number> = { new: 0, read: 1, resolved: 2 };
  return <div className={list}>{[...rows].sort((a: any, b: any) => order[a.status] - order[b.status]).map((f: any) => (
    <div key={f.id} className={card}>
      <div className="flex justify-between gap-3 text-xs text-gray-500"><span className="font-bold uppercase tracking-wider">{f.kind} from @{f.person?.username || "unknown"}</span><span>{new Date(f.created_at).toLocaleString()}</span></div>
      <p className="text-sm mt-2 whitespace-pre-wrap break-words">{f.message}</p>
      {f.admin_reply && <p className="text-sm mt-2 ui-inset p-3 whitespace-pre-wrap break-words">Reply: {f.admin_reply}</p>}
      <textarea value={reply[f.id] || ""} onChange={(e) => setReply((r) => ({ ...r, [f.id]: e.target.value }))} rows={2} placeholder="Write a reply the person will see in Help and feedback" className="mt-3 w-full rounded-2xl border border-gray-300 dark:border-gray-700 bg-transparent p-3 text-sm outline-none" />
      <div className="mt-2 flex gap-2">{f.status === "new" && <button className={line} onClick={() => act(f.id, "read")}>Mark seen</button>}<button className={dark} onClick={() => act(f.id, "resolved")}>{reply[f.id]?.trim() ? "Send reply" : "Mark answered"}</button></div>
    </div>
  ))}</div>;
}

function Errors({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [showResolved, setShowResolved] = useState(false);
  const [rows, reload] = useRows(async () => {
    const { data } = await supabase.from("client_errors").select("*").eq("resolved", showResolved).order("last_seen", { ascending: false }).limit(100);
    return data || [];
  }, [showResolved]);
  const resolve = async (id: string, value: boolean) => { const { error } = await supabase.from("client_errors").update({ resolved: value }).eq("id", id); say(error, value ? "Marked fixed." : "Reopened."); reload(); };
  return (<div className="space-y-3">
    <div className="flex gap-2 flex-wrap">
      <button className={!showResolved ? dark : line} onClick={() => setShowResolved(false)}>Open</button>
      <button className={showResolved ? dark : line} onClick={() => setShowResolved(true)}>Fixed</button>
      <button className={line} disabled={!rows || rows.length === 0} onClick={() => downloadCsv("parrel-errors", ["Message", "Page", "Times", "Last seen"], (rows || []).map((e: any) => [e.message, e.url, e.count, new Date(e.last_seen).toLocaleString()]))}>Export CSV</button>
    </div>
    {!rows ? <Loading /> : rows.length === 0 ? <Empty text={showResolved ? "Nothing marked fixed yet." : "No errors. Good."} /> : <div className={list}>{rows.map((e: any) => (
      <div key={e.id} className={card}>
        <div className="flex justify-between gap-3 text-xs text-gray-500"><span className="font-bold">{e.count} time{e.count === 1 ? "" : "s"}</span><span>Last seen {new Date(e.last_seen).toLocaleString()}</span></div>
        <p className="text-sm font-semibold mt-1 break-words">{e.message}</p>
        <p className="text-xs text-gray-500 mt-0.5 break-all">{e.url || "unknown page"}</p>
        {e.stack && <details className="mt-2"><summary className="text-xs font-semibold text-blue-500 cursor-pointer">Details</summary><pre className="mt-1 text-[11px] whitespace-pre-wrap break-all ui-inset p-2">{e.stack}{"\n\n"}{e.user_agent}</pre></details>}
        <div className="mt-3">{showResolved ? <button className={line} onClick={() => resolve(e.id, false)}>Reopen</button> : <button className={dark} onClick={() => resolve(e.id, true)}>Mark fixed</button>}</div>
      </div>
    ))}</div>}
  </div>);
}

function Announce({ supabase, say }: { supabase: any; say: (e: any, good: string) => void }) {
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const [audience, setAudience] = useState("all");
  const [banner, setBanner] = useState("");
  const [busy, setBusy] = useState(false);
  const [past, reload] = useRows(async () => (await supabase.from("broadcasts").select("id, message, link, recipients, sent_at").order("sent_at", { ascending: false }).limit(10)).data || []);
  const send = async () => {
    if (!(await confirmAsk({ title: "Send to everyone?", body: `${audience === "all" ? "Every person on Parrel" : audience === "sellers" ? "Every seller" : "Every buyer (people without a store)"} gets this in their notifications. It cannot be taken back.`, confirmLabel: "Send announcement", danger: true }))) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_broadcast", { p_message: message, p_link: link, p_audience: audience });
    setBusy(false);
    say(error, `Sent to ${data} people.`);
    if (!error) { setMessage(""); setLink(""); reload(); }
  };
  return (<div className="space-y-4">
    <div className={card}>
      <h3 className="font-bold mb-1">Announcement</h3>
      <p className="text-sm text-gray-500 mb-3">Shown in every person's notifications. It is not emailed. One announcement every 30 minutes at most.</p>
      <textarea value={message} onChange={(e) => setMessage(e.target.value.slice(0, 200))} rows={3} placeholder="For example: New feature, you can now save products with the heart button." className="w-full rounded-2xl border border-gray-300 dark:border-gray-700 bg-transparent p-3 text-[16px] outline-none" />
      <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link inside Parrel (optional), for example /explore" className="mt-2 w-full h-11 rounded-full border border-gray-300 dark:border-gray-700 bg-transparent px-4 text-[16px] outline-none" />
      <select value={audience} onChange={(e) => setAudience(e.target.value)} className="mt-2 w-full h-11 rounded-full border border-gray-300 dark:border-gray-700 bg-transparent px-4 text-[16px] outline-none">
        <option value="all">Everyone</option><option value="sellers">Sellers only</option><option value="buyers">Buyers only (no store)</option>
      </select>
      <div className="mt-3 flex items-center justify-between"><span className="text-xs text-gray-500">{message.length} of 200</span><button className={dark} disabled={busy || message.trim().length < 5} onClick={send}>{busy ? "Sending" : "Send to everyone"}</button></div>
    </div>
    <div className={card}>
      <h3 className="font-bold mb-1">Site banner</h3>
      <p className="text-sm text-gray-500 mb-3">A yellow bar at the top of every page, for example "Parrel will be down for a short update tonight at 11pm". People can dismiss it. Leave it empty to remove it.</p>
      <input value={banner} onChange={(e) => setBanner(e.target.value.slice(0, 160))} placeholder="Message for the banner" className="w-full h-11 rounded-full border border-gray-300 dark:border-gray-700 bg-transparent px-4 text-[16px] outline-none" />
      <div className="mt-3 flex gap-2"><button className={dark} onClick={async () => { const { error } = await supabase.rpc("admin_set_setting", { p_key: "site_notice", p_value: banner.trim() }); say(error, banner.trim() ? "Banner is live." : "Banner removed."); }}>{banner.trim() ? "Show banner" : "Remove banner"}</button></div>
    </div>
    {past && past.length > 0 && <div className={card}><h3 className="font-bold mb-2">Sent before</h3><div className="divide-y divide-gray-100 dark:divide-gray-800 text-sm">{past.map((b: any) => <div key={b.id} className="py-2"><p className="break-words">{b.message}</p><p className="text-xs text-gray-500">{new Date(b.sent_at).toLocaleString()} to {b.recipients} people{b.link ? `, link ${b.link}` : ""}</p></div>)}</div></div>}
  </div>);
}
