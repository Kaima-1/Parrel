"use client";
import LoadingGate from "@/components/ui/LoadingGate";
import { ListRowsSkeleton } from "@/components/ui/PageSkeletons";
import { getAuthUser } from "@/lib/auth";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function DashboardAds() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Form State
  const [selectedPost, setSelectedPost] = useState("");
  const [budget, setBudget] = useState("");
  const [duration, setDuration] = useState("7");
  const [isCreating, setIsCreating] = useState(false);

  const router = useRouter();
  const supabase = createClient();

  const fetchData = async () => {
    const { data: { user } } = await getAuthUser(supabase);
    if (!user) return router.push("/login");

    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user.id).single();
    if (!store) return;

    // Fetch campaigns
    const { data: campData } = await supabase.from("ad_campaigns").select("*").eq("store_id", store.id).order("created_at", { ascending: false });
    if (campData) setCampaigns(campData);

    // Fetch user's posts to boost
    const { data: postData } = await supabase.from("posts").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
    if (postData) setPosts(postData);

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [router, supabase]);

  const createCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    const { data: { user } } = await getAuthUser(supabase);
    const { data: store } = await supabase.from("stores").select("id").eq("owner_id", user?.id).single();

    const budgetInKobo = Math.round(parseFloat(budget) * 100);

    await supabase.from("ad_campaigns").insert({
      store_id: store?.id,
      post_id: selectedPost,
      budget: budgetInKobo,
      duration_days: parseInt(duration),
      status: "active"
    });

    setBudget("");
    setSelectedPost("");
    setIsCreating(false);
    fetchData();
    alert("Campaign created successfully!");
  };

  if (loading) return <LoadingGate><div className="p-6 md:p-8 max-w-3xl mx-auto"><ListRowsSkeleton rows={6} /></div></LoadingGate>;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold mb-1">Marketing & Ads</h2>
        <p className="text-sm text-gray-500">Boost your posts to reach more customers.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        
        {/* Create Campaign Form */}
        <div className="md:col-span-1">
          <div className="bg-white dark:bg-[#16181C] p-6 rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800">
            <h3 className="font-bold mb-4">Boost a Post</h3>
            <form onSubmit={createCampaign} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Select Post</label>
                <select 
                  value={selectedPost} 
                  onChange={e => setSelectedPost(e.target.value)} 
                  required
                  className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-700 rounded-full px-4 h-11 text-[16px] outline-none"
                >
                  <option value="">Choose a post...</option>
                  {posts.map(p => (
                    <option key={p.id} value={p.id}>{p.content.substring(0, 30)}...</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Budget (₦)</label>
                <input type="number" value={budget} onChange={e => setBudget(e.target.value)} required placeholder="5000" className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-700 rounded-full px-4 h-11 text-[16px] outline-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Duration (Days)</label>
                <select value={duration} onChange={e => setDuration(e.target.value)} className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-700 rounded-full px-4 h-11 text-[16px] outline-none">
                  <option value="1">1 Day</option>
                  <option value="3">3 Days</option>
                  <option value="7">7 Days</option>
                  <option value="14">14 Days</option>
                </select>
              </div>
              <button type="submit" disabled={isCreating} className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors mt-2">
                {isCreating ? "Starting..." : "Start Campaign"}
              </button>
            </form>
          </div>
        </div>

        {/* Active Campaigns List */}
        <div className="md:col-span-2">
          <div className="bg-white dark:bg-[#16181C] rounded-3xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-black/30">
              <h3 className="font-bold">Active Campaigns</h3>
            </div>
            {campaigns.length === 0 ? (
              <div className="p-12 text-center text-gray-500 text-sm">
                No active campaigns. Boost a post to get started.
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {campaigns.map(camp => (
                  <div key={camp.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-sm">Post Campaign</p>
                      <p className="text-xs text-gray-500 mt-1">Budget: ₦{(camp.budget / 100).toFixed(2)} • {camp.duration_days} Days</p>
                    </div>
                    <span className="px-2 py-1 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded-lg text-xs font-bold uppercase">
                      {camp.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}