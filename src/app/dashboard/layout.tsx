"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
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
    { name: "Customers", href: "/dashboard/customers" },
    { name: "Discounts", href: "/dashboard/discounts" },
    { name: "Customize Store", href: "/dashboard/settings" },
  ];

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 pb-32 md:pb-8">
        <div className="bg-white dark:bg-[#16181C] border-b border-gray-200 dark:border-gray-800 px-4 md:px-8 pt-4 md:pt-6 sticky top-[53px] md:top-0 z-40 bg-white/90 dark:bg-[#16181C]/90 backdrop-blur-md">
          <div className="max-w-6xl mx-auto">
            <h1 className="text-xl md:text-2xl font-black mb-3 md:mb-6 truncate">{store?.name || "Dashboard"}</h1>
            <div className="flex gap-4 md:gap-6 overflow-x-auto scrollbar-hide pb-1">
              {tabs.map((tab) => {
                const isActive = pathname === tab.href;
                return (
                  <Link
                    key={tab.name}
                    href={tab.href}
                    className={`pb-3 px-1 text-sm font-semibold whitespace-nowrap transition-colors border-b-2 ${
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
        <div className="p-4 md:p-8 max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}