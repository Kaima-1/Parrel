"use client";
import { getAuthUser } from "@/lib/auth";

import { useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { notify, uploadMedia } from "@/lib/social";

export type CreateMode = "post" | "thread";

export default function CreatePost({ onPostCreated, mode = "post" }: { onPostCreated?: () => void; mode?: CreateMode }) {
  const isThread = mode === "thread";
  const [content, setContent] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ id: string; url: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setFiles((prev) => [...prev, ...newFiles]);

      const newPreviews = newFiles.map(file => ({ id: crypto.randomUUID(), url: URL.createObjectURL(file) }));
      setPreviews((prev) => [...prev, ...newPreviews]);
    }
  };

  const removeImage = (id: string) => {
    const idx = previews.findIndex((p) => p.id === id);
    if (idx !== -1) {
      setFiles(files.filter((_, i) => i !== idx));
      setPreviews(previews.filter((_, i) => i !== idx));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && files.length === 0) return;

    setLoading(true);
    setUploadStatus("Uploading images...");

    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return;

    const uploadedUrls: string[] = [];
    for (const file of files) {
      try {
        uploadedUrls.push(await uploadMedia(supabase, user.id, file, "post"));
      } catch (err) {
        console.error("Upload error:", err);
      }
    }

    setUploadStatus("Creating post...");
    const { data: created, error } = await supabase
      .from("posts")
      .insert({ user_id: user.id, content: content.trim(), image_urls: uploadedUrls })
      .select("id")
      .single();

    if (!error && created) {
      // @username mentions become tags (shown on the Tagged tab) and notify the person
      const names = Array.from(new Set((content.match(/@([a-z0-9_.]+)/gi) || []).map((m) => m.slice(1).toLowerCase())));
      if (names.length > 0) {
        const { data: tagged } = await supabase.from("profiles").select("id, username").in("username", names);
        for (const person of tagged || []) {
          if (person.id === user.id) continue;
          const { error: tagError } = await supabase.from("post_tags").insert({ post_id: created.id, tagged_user_id: person.id, tagger_id: user.id });
          if (!tagError) await notify(supabase, person.id, user.id, "mention", created.id);
        }
      }
      setContent("");
      setFiles([]);
      setPreviews([]);
      if (onPostCreated) onPostCreated();
    }

    setLoading(false);
    setUploadStatus("");
  };

  return (
    <div className="bg-[var(--app-bg)] p-4 md:p-6 rounded-none md:rounded-xl shadow-sm border-b md:border border-gray-200 dark:border-gray-800 mb-0 md:mb-6 transition-colors">
      <form onSubmit={handleSubmit}>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={isThread ? "Start a thread... tag friends with @username" : "What's on your mind? Tag friends with @username"}
          className="w-full p-3 border border-gray-200 dark:border-gray-700 bg-transparent text-gray-900 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none text-sm md:text-base placeholder-gray-400 dark:placeholder-gray-500"
          rows={3}
          disabled={loading}
        />
        
        {/* Image Previews */}
        {previews.length > 0 && (
          <div className="flex gap-2 snap-x py-3 scrollbar-hide [touch-action:pan-y]">
            {previews.map((p) => (
              <div key={p.id} className="relative w-20 h-20 shrink-0">
                <img src={p.url} alt="Preview" className="w-full h-full object-cover rounded-lg" />
                <button
                  type="button"
                  onClick={() => removeImage(p.id)}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition-colors"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-between items-center mt-3">
          {/* Image Upload Button (not for threads) */}
          <div className={isThread ? "invisible" : ""}>
            <input 
              type="file" 
              accept="image/*" 
              multiple 
              className="hidden" 
              ref={fileInputRef}
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="text-gray-500 hover:text-blue-500 p-2 rounded-full hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            </button>
          </div>

          <button
            type="submit"
            disabled={loading || (!content.trim() && files.length === 0)}
            className="bg-blue-600 text-white px-6 py-2 rounded-full font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm md:text-base"
          >
            {loading ? uploadStatus : "Post"}
          </button>
        </div>
      </form>
    </div>
  );
}