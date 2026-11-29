"use client";
import { getAuthUser } from "@/lib/auth";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { checkUsername } from "@/lib/validators";

export default function CreateStore() {
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  
  const router = useRouter();
  const supabase = createClient();
  // The examples in the boxes use the name of whoever is opening the store
  const [who, setWho] = useState<{ first: string; handle: string }>({ first: "Your", handle: "yourstore" });
  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) return;
      const { data: p } = await supabase.from("profiles").select("username, display_name").eq("id", user.id).maybeSingle();
      const full = (p?.display_name || p?.username || "").trim();
      const first = full.split(/\s+/)[0] || "Your";
      const handle = (p?.username || first).toLowerCase().replace(/[^a-z0-9_.]/g, "");
      setWho({ first, handle: handle ? `${handle}store` : "yourstore" });
    })();
  }, [supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const check = checkUsername(handle);
    if (!check.ok) { setMessage(`Store link: ${check.message}`); setLoading(false); return; }
    if (name.trim().length < 2) { setMessage("Please enter your store name."); setLoading(false); return; }

    const { data: { user } } = await getAuthUser(supabase);
    if (!user) {
      router.push("/login");
      return;
    }

    const { error } = await supabase.from("stores").insert({
      owner_id: user.id,
      name: name.trim(),
      handle: handle.trim().toLowerCase(),
      description: description,
      published: true, 
    });

    if (error) {
      setMessage(error.code === "23505" ? "That store link is already taken. Try another." : error.message || "Could not open your store. Please try again.");
      setLoading(false);
    } else {
      // REDIRECT TO IMPORT PAGE WITH A SUCCESS FLAG
      router.push("/dashboard/import?newStore=true");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--app-bg)] p-4 transition-colors">
      <div className="w-full max-w-md bg-white dark:bg-[#0A084B] p-8 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800">
        <h1 className="text-2xl font-black mb-2 text-center">Open Your Store</h1>
        <p className="text-center text-gray-500 text-sm mb-6">Set up your shop in less than a minute.</p>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Store Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="mt-1 block w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder={who.first === "Your" ? "e.g. Your Closet" : `e.g. ${who.first}'s Closet`}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Store Handle</label>
            <div className="mt-1 flex rounded-xl shadow-sm">
              <span className="inline-flex items-center rounded-l-xl border border-r-0 border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 text-gray-500 sm:text-sm">
                @
              </span>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                required
                className="block w-full min-w-0 flex-1 rounded-none rounded-r-xl border border-gray-300 dark:border-gray-700 bg-transparent px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder={who.handle}
              />
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              rows={3}
              className="mt-1 block w-full bg-transparent border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none resize-none"
              placeholder="What do you sell?"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-white bg-black dark:bg-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-black disabled:opacity-50 transition-colors mt-6"
          >
            {loading ? "Creating..." : "Create Store"}
          </button>
        </form>

        {message && (
          <p className="mt-4 text-center text-sm text-red-600">{message}</p>
        )}
      </div>
    </div>
  );
}