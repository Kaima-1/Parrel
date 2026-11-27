"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { confirmAsk } from "@/lib/confirm";
import { DashboardSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Toast from "@/components/ui/Toast";
import { formatPrice } from "@/lib/format";

const card = "bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-2xl p-5";

function Meter({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const pct = limit === null ? 0 : limit === 0 ? 100 : Math.min(100, Math.round((used / limit) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm mb-1.5">
        <span className="font-semibold">{label}</span>
        <span className="text-gray-500">{limit === null ? `${used} used, unlimited` : `${used} of ${limit}`}</span>
      </div>
      <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
        <div className={`h-full rounded-full ${pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-[var(--accent)]"}`} style={{ width: `${limit === null ? 4 : pct}%` }} />
      </div>
    </div>
  );
}

function PlanInner() {
  const router = useRouter();
  const params = useSearchParams();
  const ref = params.get("ref");
  const supabase = createClient();
  const [usage, setUsage] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [waiting, setWaiting] = useState(!!ref);

  const load = useCallback(async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");
    const { data: u, error } = await supabase.rpc("my_plan_usage");
    if (error) setToast(error.message || "Could not load your plan.");
    setUsage(u || null);
    const { data: rows } = await supabase.from("subscription_payments").select("id, plan_name, amount, status, reference, paid_at, created_at").order("created_at", { ascending: false }).limit(24);
    setHistory(rows || []);
    setLoading(false);
    return rows || [];
  }, [router, supabase]);

  useEffect(() => { load(); }, [load]);

  // After paying, the webhook confirms the payment, so wait for it and never trust the return page alone
  useEffect(() => {
    if (!ref) return;
    let tries = 0;
    const timer = setInterval(async () => {
      tries += 1;
      const rows: any[] = (await load()) || [];
      const row = rows.find((r) => r.reference === ref);
      if (row && row.status !== "pending") {
        clearInterval(timer);
        setWaiting(false);
        setToast(row.status === "paid" ? `You are now on the ${row.plan_name} plan.` : "The payment did not go through. You have not been charged for a plan.");
        router.replace("/dashboard/plan");
      } else if (tries >= 20) {
        clearInterval(timer);
        setWaiting(false);
        setToast("Still waiting for confirmation. Refresh in a minute if your plan has not changed.");
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [ref, load, router]);

  const cancel = async () => {
    const ok = await confirmAsk({ title: "Cancel your subscription?", body: "You keep your plan until the period you already paid for ends. Products over the free limit will be locked after that, not deleted.", confirmLabel: "Cancel subscription", cancelLabel: "Keep plan", danger: true });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await fetch("/api/subscriptions/cancel", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not cancel.");
      setToast("Subscription cancelled. Your plan stays until the end of the paid period.");
      await load();
    } catch (e: any) {
      setToast(e.message || "Could not cancel.");
    }
    setBusy(false);
  };

  if (loading) return <LoadingGate><DashboardSkeleton /></LoadingGate>;

  const paid = usage && usage.plan?.toLowerCase() !== "free";
  const limits = usage?.limits || {};
  const end = usage?.period_end ? new Date(usage.period_end).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : null;

  return (
    <div className="space-y-5 max-w-3xl">
      <div><h1 className="text-2xl font-black">Plan and billing</h1><p className="text-sm text-gray-500">Your plan, what you have used and what you have paid.</p></div>

      {waiting && <div className={`${card} text-sm font-semibold`}>Confirming your payment with Paystack. This usually takes a few seconds.</div>}

      <div className={card}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-gray-500 font-bold">Current plan</p>
            <p className="text-2xl font-black">{usage?.plan || "Free"}</p>
            {paid && <p className="text-sm text-gray-500">{formatPrice(usage.price)} a month{end ? (usage.cancel_at_period_end ? `, ends on ${end}` : `, renews around ${end}`) : ""}</p>}
            {usage?.status === "past_due" && <p className="text-sm text-red-500 font-semibold mt-1">The last payment failed. Update your card on Paystack to keep your plan.</p>}
          </div>
          <div className="ml-auto flex gap-2">
            <Link href="/pricing" className="h-10 px-5 rounded-full bg-[var(--accent)] text-white text-sm font-bold flex items-center">{paid ? "Change plan" : "Upgrade"}</Link>
            {usage?.can_cancel && <button onClick={cancel} disabled={busy} className="h-10 px-5 rounded-full border border-red-300 text-red-500 text-sm font-semibold disabled:opacity-50">Cancel</button>}
          </div>
        </div>
      </div>

      <div className={`${card} space-y-4`}>
        <p className="font-bold">Usage</p>
        <Meter label="Products" used={usage?.products ?? 0} limit={limits.max_products ?? null} />
        <p className="text-sm text-gray-500">Images per product: {limits.max_images_per_product == null ? "unlimited" : `up to ${limits.max_images_per_product}`}</p>
        {limits.max_products != null && (usage?.products ?? 0) > limits.max_products && (
          <p className="text-sm text-amber-600 font-semibold">You are over your plan limit. Extra products are locked for editing until you upgrade or delete some. Shoppers can still buy them.</p>
        )}
      </div>

      <div className={card}>
        <p className="font-bold mb-3">Billing history</p>
        {history.length === 0 ? <p className="text-sm text-gray-500">No payments yet.</p> : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {history.map((h) => (
              <div key={h.id} className="py-2.5 flex items-center gap-3 text-sm">
                <div className="min-w-0"><p className="font-semibold">{h.plan_name} plan</p><p className="text-xs text-gray-500">{new Date(h.paid_at || h.created_at).toLocaleDateString()}</p></div>
                <span className="ml-auto font-semibold">{formatPrice(h.amount)}</span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${h.status === "paid" ? "bg-green-500/15 text-green-600" : h.status === "pending" ? "bg-amber-500/15 text-amber-600" : "bg-red-500/15 text-red-500"}`}>{h.status === "amount_mismatch" ? "failed" : h.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {toast && <Toast text={toast} onDismiss={() => setToast("")} />}
    </div>
  );
}

export default function DashboardPlan() {
  return <Suspense fallback={null}><PlanInner /></Suspense>;
}
