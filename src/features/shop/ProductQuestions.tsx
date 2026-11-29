"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { loginUrl } from "@/lib/auth";
import { timeAgo } from "@/lib/time";
import { checkAnswer, checkQuestion, friendlyQaError, MAX_ANSWER, MAX_QUESTION } from "@/lib/qa";

/** Questions and answers on a product. Anyone can read them. Signed in shoppers ask, and only the seller answers. */
export default function ProductQuestions({ productId, me, isOwner }: { productId: string; me: any; isOwner: boolean }) {
  const supabase = createClient();
  const router = useRouter();
  const [items, setItems] = useState<any[] | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [all, setAll] = useState(false);
  const [answering, setAnswering] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("product_questions").select("id, asker_id, question, answer, answered_at, hidden, created_at").eq("product_id", productId).order("created_at", { ascending: false }).limit(50);
    // Before the SQL is run the table does not exist: show nothing rather than an error
    setItems(error ? [] : data || []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!me) return;
    supabase.rpc("is_admin").then(({ data }: any) => setIsAdmin(!!data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);

  const ask = async () => {
    if (!me) return router.push(loginUrl());
    const c = checkQuestion(text);
    if (!c.ok) return setNote(c.message);
    setBusy(true); setNote("");
    const { error } = await supabase.rpc("ask_product_question", { p_product: productId, p_question: c.value });
    setBusy(false);
    if (error) return setNote(friendlyQaError(error.message));
    setText(""); setNote("Sent. You get a notice when the seller answers.");
    load();
  };

  const saveAnswer = async (id: string) => {
    const c = checkAnswer(draft, MAX_ANSWER);
    if (!c.ok) return setNote(c.message);
    setBusy(true); setNote("");
    const { error } = await supabase.rpc("answer_product_question", { p_question: id, p_answer: c.value });
    setBusy(false);
    if (error) return setNote(friendlyQaError(error.message));
    setAnswering(null); setDraft("");
    load();
  };

  const removeMine = async (id: string) => {
    setItems((cur) => (cur || []).filter((q) => q.id !== id));
    await supabase.from("product_questions").delete().eq("id", id);
  };

  const hide = async (id: string, hidden: boolean) => {
    const { error } = await supabase.rpc("admin_hide_question", { p_question: id, p_hidden: hidden });
    if (error) return setNote(friendlyQaError(error.message));
    load();
  };

  // Seller view shows everything; shoppers see answered questions first, plus their own waiting ones
  const visible = (items || []).filter((q) => isOwner ? !q.hidden : q.answer || q.asker_id === me?.id || isAdmin);
  const shown = all ? visible : visible.slice(0, 3);

  if (items === null) return null;
  if (visible.length === 0 && isOwner) return null;

  return (
    <section id="questions" className="scroll-mt-20 mt-8 px-4 md:px-0">
      <h2 className="text-xl font-bold mb-3">Questions &amp; answers</h2>

      {visible.length === 0 && <p className="text-sm text-gray-500 mb-3">No questions yet. Ask the seller about size, colour, delivery or anything else.</p>}

      <div className="space-y-3">
        {shown.map((q) => (
          <article key={q.id} className={`rounded-2xl bg-white dark:bg-[#16146A] border border-gray-200 dark:border-gray-800 p-4 ${q.hidden ? "opacity-60" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-sm break-words min-w-0"><span className="text-[var(--accent)] mr-1">Q</span>{q.question}</p>
              <span className="text-xs text-gray-500 shrink-0">{timeAgo(q.created_at)}</span>
            </div>
            {q.answer ? (
              <p className="mt-2 text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words"><span className="font-bold text-green-600 mr-1">Seller</span>{q.answer}</p>
            ) : (
              <p className="mt-2 text-xs text-gray-500">{q.asker_id === me?.id ? "Waiting for the seller to answer." : "Not answered yet."}</p>
            )}

            {isOwner && (
              answering === q.id ? (
                <div className="mt-3 space-y-2">
                  <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={MAX_ANSWER} placeholder="Your answer" aria-label="Your answer" className="w-full rounded-2xl bg-gray-100 dark:bg-[#1C1C4A] px-4 py-3 text-[16px] outline-none resize-none focus:ring-2 focus:ring-blue-500" />
                  <div className="flex gap-2">
                    <button onClick={() => saveAnswer(q.id)} disabled={busy} className="h-10 px-5 rounded-full bg-black dark:bg-white text-white dark:text-black text-sm font-bold disabled:opacity-50">{busy ? "Saving" : "Save answer"}</button>
                    <button onClick={() => { setAnswering(null); setDraft(""); }} className="h-10 px-4 text-sm font-semibold text-gray-500">Cancel</button>
                  </div>
                </div>
              ) : (
                <button onClick={() => { setAnswering(q.id); setDraft(q.answer || ""); setNote(""); }} className="mt-2 h-9 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-xs font-semibold">{q.answer ? "Edit answer" : "Answer"}</button>
              )
            )}

            <div className="mt-2 flex gap-4">
              {q.asker_id === me?.id && <button onClick={() => removeMine(q.id)} className="text-xs font-semibold text-red-500">Delete my question</button>}
              {isAdmin && <button onClick={() => hide(q.id, !q.hidden)} className="text-xs font-semibold text-orange-500">{q.hidden ? "Show again" : "Hide (admin)"}</button>}
            </div>
          </article>
        ))}
      </div>

      {visible.length > 3 && <button onClick={() => setAll((v) => !v)} className="mt-3 h-10 px-4 -ml-4 text-sm font-semibold text-blue-500">{all ? "Show fewer" : `See all ${visible.length} questions`}</button>}

      {!isOwner && (
        <div className="mt-4">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={MAX_QUESTION} placeholder="Ask the seller a question" aria-label="Ask the seller a question" className="w-full rounded-2xl bg-white dark:bg-[#16146A] border border-gray-200 dark:border-gray-800 px-4 py-3 text-[16px] outline-none resize-none focus:ring-2 focus:ring-blue-500" />
          <div className="mt-2 flex items-center gap-3">
            <button onClick={ask} disabled={busy || text.trim().length < 5} className="h-11 px-6 rounded-full bg-[var(--accent)] text-white text-sm font-bold disabled:opacity-40">{busy ? "Sending" : "Ask"}</button>
            <span className="text-xs text-gray-500">{text.length}/{MAX_QUESTION}</span>
          </div>
        </div>
      )}
      {note && <p role="status" className="text-sm text-gray-600 dark:text-gray-400 mt-2">{note}</p>}
    </section>
  );
}
