"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { DashboardSkeleton } from "@/components/ui/PageSkeletons";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/time";
import { checkAnswer, friendlyQaError, MAX_ANSWER } from "@/lib/qa";

/** Questions shoppers asked about your products. Waiting ones come first. */
export default function DashboardQuestions() {
  const supabase = createClient();
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<"waiting" | "all">("waiting");

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.rpc("my_store_questions", { p_limit: 200 });
    if (err) { setError(friendlyQaError(err.message)); setRows([]); return; }
    setError(""); setRows(data || []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);

  const send = async (id: string) => {
    const c = checkAnswer(draft, MAX_ANSWER);
    if (!c.ok) return setError(c.message);
    setBusy(true); setError("");
    const { error: err } = await supabase.rpc("answer_product_question", { p_question: id, p_answer: c.value });
    setBusy(false);
    if (err) return setError(friendlyQaError(err.message));
    setOpenId(null); setDraft("");
    load();
  };

  if (rows === null) return <LoadingGate><DashboardSkeleton /></LoadingGate>;
  const waiting = rows.filter((r) => !r.answer).length;
  const visible = filter === "waiting" ? rows.filter((r) => !r.answer) : rows;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">Questions</h2>
        <p className="text-sm text-gray-500">Shoppers ask before they buy. A fast answer helps a sale. Answers show on the product page for everyone.</p>
      </div>

      <div className="flex gap-2">
        {([["waiting", `Waiting ${waiting}`], ["all", `All ${rows.length}`]] as const).map(([key, label]) => (
          <button key={key} onClick={() => setFilter(key)} className={`px-4 py-1.5 rounded-full text-sm font-semibold ${filter === key ? "bg-black dark:bg-white text-white dark:text-black" : "bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800"}`}>{label}</button>
        ))}
      </div>

      {error && <p role="alert" className="text-sm text-red-500">{error}</p>}

      {visible.length === 0 ? (
        <div className="bg-white dark:bg-[#0A084B] p-12 text-center rounded-3xl border border-gray-200 dark:border-gray-800 text-gray-500">{filter === "waiting" ? "No questions are waiting. Nice work." : "No questions yet."}</div>
      ) : (
        <div className="space-y-3">
          {visible.map((q) => (
            <article key={q.id} className="bg-white dark:bg-[#0A084B] rounded-3xl border border-gray-200 dark:border-gray-800 p-4">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/product/${q.product_id}#questions`} className="text-xs font-bold text-blue-500 truncate">{q.product_title}</Link>
                <span className="text-xs text-gray-500 shrink-0">{timeAgo(q.created_at)}</span>
              </div>
              <p className="font-semibold mt-1 break-words">{q.question}</p>
              {q.answer && <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 whitespace-pre-wrap break-words"><span className="font-bold text-green-600 mr-1">You</span>{q.answer}</p>}
              {openId === q.id ? (
                <div className="mt-3 space-y-2">
                  <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={MAX_ANSWER} placeholder="Your answer" aria-label="Your answer" className="w-full rounded-2xl bg-gray-100 dark:bg-[#1C1C4A] px-4 py-3 text-[16px] outline-none resize-none focus:ring-2 focus:ring-blue-500" />
                  <div className="flex gap-2">
                    <button onClick={() => send(q.id)} disabled={busy} className="h-10 px-5 rounded-full bg-black dark:bg-white text-white dark:text-black text-sm font-bold disabled:opacity-50">{busy ? "Saving" : "Send answer"}</button>
                    <button onClick={() => { setOpenId(null); setDraft(""); }} className="h-10 px-4 text-sm font-semibold text-gray-500">Cancel</button>
                  </div>
                </div>
              ) : (
                <button onClick={() => { setOpenId(q.id); setDraft(q.answer || ""); setError(""); }} className="mt-3 h-9 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-xs font-semibold">{q.answer ? "Edit answer" : "Answer"}</button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
