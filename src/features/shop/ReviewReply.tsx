"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { checkAnswer, friendlyQaError, MAX_REPLY } from "@/lib/qa";

/** The seller's reply under a review. Everyone sees the reply. Only the seller of the product can write, edit or remove it. */
export default function ReviewReply({ review, isOwner, onSaved }: { review: any; isOwner: boolean; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState<string>(review.seller_reply || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (value: string) => {
    const c = checkAnswer(value, MAX_REPLY);
    if (!c.ok) return setError(c.message);
    setBusy(true); setError("");
    const { error: err } = await createClient().rpc("reply_to_review", { p_review: review.id, p_reply: c.value });
    setBusy(false);
    if (err) return setError(friendlyQaError(err.message));
    setEditing(false);
    onSaved();
  };

  if (editing) {
    return (
      <div className="rounded-2xl bg-gray-50 dark:bg-black/30 p-3 space-y-2" data-no-swipe>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={MAX_REPLY} placeholder="Reply to this review" aria-label="Reply to this review" className="w-full rounded-xl bg-white dark:bg-[#1C1C4A] px-3 py-2 text-[16px] outline-none resize-none focus:ring-2 focus:ring-blue-500" />
        {error && <p className="text-xs text-red-500">{error}</p>}
        <div className="flex gap-2">
          <button onClick={() => save(text)} disabled={busy || text.trim().length === 0} className="h-9 px-4 rounded-full bg-black dark:bg-white text-white dark:text-black text-xs font-bold disabled:opacity-40">{busy ? "Saving" : "Post reply"}</button>
          <button onClick={() => { setEditing(false); setText(review.seller_reply || ""); setError(""); }} className="h-9 px-3 text-xs font-semibold text-gray-500">Cancel</button>
        </div>
      </div>
    );
  }

  if (review.seller_reply) {
    return (
      <div className="rounded-2xl bg-gray-50 dark:bg-black/30 p-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Reply from the seller</p>
        <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words mt-1">{review.seller_reply}</p>
        {isOwner && (
          <div className="mt-1 flex gap-4">
            <button onClick={() => setEditing(true)} className="text-xs font-semibold text-blue-500">Edit reply</button>
            <button onClick={() => save("")} disabled={busy} className="text-xs font-semibold text-red-500 disabled:opacity-50">Remove reply</button>
          </div>
        )}
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
      </div>
    );
  }

  if (isOwner) return <button onClick={() => setEditing(true)} className="self-start h-9 px-4 rounded-full border border-gray-300 dark:border-gray-700 text-xs font-semibold">Reply</button>;
  return null;
}
