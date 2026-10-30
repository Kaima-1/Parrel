"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [store, setStore] = useState<any>(null);

  useEffect(() => {
    const fetchStore = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from("stores").select("name").eq("owner_id", user.id).single();
        if (data) setStore(data);
      }
    };
    fetchStore();
  }, [supabase]);

  const tabs = [
    { name: "Overview", href: "/dashboard" },
    { name: "Products", href: "/dashboard/products" },
    { name: "Orders", href: "/dashboard/orders" },
    { name: "Store Settings", href: "/dashboard/settings" },
  ];

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 pb-24 md:pb-8">
        {/* Dashboard Header */}
        <div className="bg-white dark:bg-[#16181C] border-b border-gray-200 dark:border-gray-800 px-4 md:px-8 pt-6">
          <div className="max-w-6xl mx-auto">
            <h1 className="text-2xl font-black mb-6">{store?.name || "Dashboard"}</h1>
            <div className="flex gap-6 overflow-x-auto scrollbar-hide">
              {tabs.map((tab) => {
                const isActive = pathname === tab.href;
                return (
                  <Link
                    key={tab.name}
                    href={tab.href}
                    className={`pb-4 px-2 text-sm font-semibold whitespace-nowrap transition-colors border-b-2 ${
                      isActive ? "border-black dark:border-white text-black dark:text-white" : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
                    }`}
                  >
                    {tab.name}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* Dashboard Content */}
        <div className="p-4 md:p-8 max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}