"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function CreatePost({ onPostCreated }: { onPostCreated?: () => void }) {
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      const { error } = await supabase.from("posts").insert({
        user_id: user.id,
        content: content.trim(),
      });

      if (!error) {
        setContent("");
        if (onPostCreated) onPostCreated();
      }
    }
    setLoading(false);
  };

  return (
    <div className="bg-white dark:bg-[#16181C] p-4 md:p-6 rounded-none md:rounded-xl shadow-sm border-b md:border border-gray-200 dark:border-gray-800 mb-0 md:mb-6 transition-colors">
      <form onSubmit={handleSubmit}>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="What's on your mind?"
          className="w-full p-3 border border-gray-200 dark:border-gray-700 bg-transparent text-gray-900 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none text-sm md:text-base placeholder-gray-400 dark:placeholder-gray-500"
          rows={3}
          disabled={loading}
        />
        <div className="flex justify-end mt-3">
          <button
            type="submit"
            disabled={loading || !content.trim()}
            className="bg-blue-600 text-white px-6 py-2 rounded-full font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm md:text-base"
          >
            {loading ? "Posting..." : "Post"}
          </button>
        </div>
      </form>
    </div>
  );
}