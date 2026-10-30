"use client";

import { useState } from "react";
import { createClient } from "@/utils/supabase/client";

export default function CreatePost() {
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || loading) return;

    setLoading(true);
    
    try {
      // Get the current user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError) {
        console.error("Error fetching user:", userError);
        alert("Failed to authenticate user");
        setLoading(false);
        return;
      }
      
      if (!user) {
        console.error("No authenticated user found");
        alert("Please log in to create posts");
        setLoading(false);
        return;
      }
      
      const { data, error } = await supabase
        .from("posts")
        .insert([
          {
            content: content.trim(),
            user_id: user.id
          }
        ]);
        
      if (error) {
        console.error("Error creating post:", error);
        alert(`Failed to create post: ${error.message}`);
      } else {
        // Clear the textarea on successful post
        setContent("");
      }
    } catch (error) {
      console.error("Unexpected error:", error);
      alert("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="What's on your mind?"
        className="w-full p-3 border border-gray-200 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        rows={3}
        disabled={loading}
      />
      <div className="flex justify-end mt-3">
        <button
          type="submit"
          disabled={!content.trim() || loading}
          className="bg-blue-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? "Posting..." : "Post"}
        </button>
      </div>
    </form>
  );
}
