"use client";
import { getAuthUser } from "@/lib/auth";
import { showToast } from "@/lib/toast";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import { useRouter } from "next/navigation";

export default function PricingPage() {
  const [plans, setPlans] = useState<any[]>([]);
  const [currentPlan, setCurrentPlan] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchData = async () => {
      const { data: { user } } = await getAuthUser(supabase);
      if (!user) {
        router.push("/login");
        return;
      }
      setUser(user);

      // Fetch all plans
      const { data: plansData } = await supabase.from("plans").select("*").order("price", { ascending: true });
      if (plansData) setPlans(plansData);

      // Fetch user's current subscription
      const { data: subData } = await supabase.from("user_subscriptions").select(`*, plans(*)`).eq("user_id", user.id).single();
      if (subData) setCurrentPlan(subData.plans);
      else {
        // If no subscription, default to Free plan
        const freePlan = plansData?.find(p => p.name === "Free");
        if (freePlan) setCurrentPlan(freePlan);
      }

      setLoading(false);
    };
    fetchData();
  }, [router, supabase]);

  const handleUpgrade = async (plan: any) => {
    if (plan.name === "Free" || processing) return;
    setProcessing(true);

    // MOCK PAYMENT PROCESSING
    // In Phase 5, this is where we integrate Paystack. 
    // For now, we simulate a successful payment and update the database.
    await new Promise(resolve => setTimeout(resolve, 1500)); 

    const { error } = await supabase.from("user_subscriptions").upsert({
      user_id: user.id,
      plan_id: plan.id,
      status: "active",
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });

    if (!error) {
      setCurrentPlan(plan);
      showToast(`Successfully upgraded to ${plan.name}!`);
    } else {
      showToast("Upgrade failed. Please try again.");
      console.error(error);
    }
    setProcessing(false);
  };

  if (loading) return null;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 p-4 md:p-8 max-w-6xl mx-auto w-full pb-24 md:pb-8">
        
        <div className="text-center mb-12">
          <h1 className="text-4xl font-black mb-4">Upgrade Your Business</h1>
          <p className="text-gray-500 dark:text-gray-400 max-w-2xl mx-auto">
            Choose the plan that fits your needs. Whether you're just starting out or scaling to thousands of orders, we have you covered.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {plans.map((plan) => {
            const isCurrent = currentPlan?.id === plan.id;
            const isPopular = plan.name === "Plus";
            const features = typeof plan.features === 'string' ? JSON.parse(plan.features) : plan.features;

            return (
              <div key={plan.id} className={`relative bg-white dark:bg-[#0A084B] rounded-3xl p-8 shadow-sm border-2 transition-all ${isPopular ? 'border-blue-600 dark:border-blue-500 scale-105 z-10' : 'border-gray-200 dark:border-gray-800'}`}>
                {isPopular && (
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-blue-600 text-white px-4 py-1 rounded-full text-sm font-bold tracking-wide">
                    MOST POPULAR
                  </div>
                )}
                
                <h2 className="text-2xl font-bold mb-2">{plan.name}</h2>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="text-4xl font-black">₦{(plan.price / 100).toLocaleString()}</span>
                  <span className="text-gray-500 dark:text-gray-400">/month</span>
                </div>

                <ul className="space-y-4 mb-8">
                  {features.map((feature: string, i: number) => (
                    <li key={i} className="flex items-center gap-3">
                      <svg className="w-5 h-5 text-green-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      <span className="text-sm font-medium">{feature}</span>
                    </li>
                  ))}
                </ul>

                <button 
                  onClick={() => handleUpgrade(plan)}
                  disabled={isCurrent || processing}
                  className={`w-full py-3 rounded-xl font-bold transition-colors ${isCurrent ? 'bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500 cursor-not-allowed' : isPopular ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200'}`}
                >
                  {isCurrent ? "Current Plan" : processing ? "Processing..." : "Upgrade Now"}
                </button>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}