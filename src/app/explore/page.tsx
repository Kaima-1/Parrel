"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Avatar from "@/components/ui/Avatar";
import ProductCard from "@/features/shop/ProductCard";

type Tab = "all" | "products" | "stores" | "people" | "posts";
const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "products", label: "Products" },
  { key: "stores", label: "Stores" },
  { key: "people", label: "People" },
  { key: "posts", label: "Posts" },
];

// Keeps characters that would break a PostgREST filter out of the search term
const clean = (q: string) => q.replace(/[,()%*\\]/g, " ").trim();

const PRODUCT_SELECT = "*, stores ( name, handle, owner_id ), product_variants ( id )";

export default function ExplorePage() {
  const supabase = createClient();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<any[]>([]);
  const [stores, setStores] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);

  // Browse mode (empty search) shows everything that is published
  useEffect(() => {
    const term = clean(query);
    setLoading(true);
    const timer = setTimeout(async () => {
      const like = `%${term}%`;

      let productQuery = supabase.from("products").select(PRODUCT_SELECT).eq("published", true).order("created_at", { ascending: false }).limit(term ? 40 : 60);
      if (term) productQuery = productQuery.or(`title.ilike.${like},description.ilike.${like}`);

      let storeQuery = supabase.from("stores").select("*").eq("published", true).limit(term ? 20 : 12);
      if (term) storeQuery = storeQuery.or(`name.ilike.${like},handle.ilike.${like}`);

      let userQuery = supabase.from("profiles").select("id, username, display_name, avatar_url, bio").limit(term ? 20 : 12);
      if (term) userQuery = userQuery.or(`username.ilike.${like},display_name.ilike.${like}`);

      let postQuery = supabase.from("posts").select("*, profiles ( username, display_name, avatar_url )").order("created_at", { ascending: false }).limit(term ? 30 : 18);
      if (term) postQuery = postQuery.ilike("content", like);

      const [p, s, u, po] = await Promise.all([productQuery, storeQuery, userQuery, postQuery]);
      if (p.error) console.error(p.error);
      setProducts(p.data || []);
      setStores(s.data || []);
      setUsers(u.data || []);
      setPosts((po.data || []).map((x: any) => ({ ...x, profiles: Array.isArray(x.profiles) ? x.profiles[0] : x.profiles })));
      setLoading(false);
    }, term ? 350 : 0);
    return () => clearTimeout(timer);
  }, [query, supabase]);

  const searching = clean(query).length > 0;
  const show = (t: Tab) => tab === "all" || tab === t;
  const nothing = !loading && products.length + stores.length + users.length + posts.length === 0;

  const Section = ({ title, children, count }: { title: string; children: React.ReactNode; count: number }) =>
    count === 0 ? null : (
      <section>
        <h2 className="text-lg font-bold mb-3">{title}</h2>
        {children}
      </section>
    );

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 min-w-0 p-4 md:p-8 max-w-6xl mx-auto w-full pb-24 md:pb-8">
        <div className="sticky top-[var(--topbar-h,53px)] transition-[top] duration-300 md:top-0 z-40 bg-gray-50/90 dark:bg-black/90 backdrop-blur-md py-2 -mx-1 px-1">
          <div className="relative">
            <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input
              type="text"
              placeholder="Search products, stores, people and posts"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 rounded-2xl pl-12 pr-10 py-3.5 focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm transition-colors placeholder-gray-400"
            />
            {query && <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>}
          </div>
          <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => setTab(t.key)} className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${tab === t.key ? "bg-black text-white dark:bg-white dark:text-black" : "bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800"}`}>{t.label}</button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[4/5] rounded-2xl bg-gray-200 dark:bg-gray-800 animate-pulse" />)}
          </div>
        ) : nothing ? (
          <div className="text-center py-20 text-gray-500">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{searching ? "No results found" : "Nothing to explore yet"}</h2>
            <p>{searching ? `We couldn't find anything matching "${query}".` : "Published products and posts will show up here."}</p>
          </div>
        ) : (
          <div className="space-y-10 mt-6">
            {show("products") && (
              <Section title={searching ? "Products" : "Shop all products"} count={products.length}>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
                  {products.map((p) => <ProductCard key={p.id} product={p} />)}
                </div>
              </Section>
            )}

            {show("stores") && (
              <Section title="Stores" count={stores.length}>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {stores.map((s) => (
                    <Link key={s.id} href={`/store/${s.handle}`} className="flex items-center gap-3 p-4 bg-white dark:bg-[#16181C] rounded-2xl border border-gray-200 dark:border-gray-800 hover:shadow-md transition-all">
                      <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-center justify-center font-bold text-gray-400 shrink-0">
                        {s.logo_url ? <img src={s.logo_url} alt="" className="w-full h-full object-cover" /> : s.name?.charAt(0)}
                      </div>
                      <div className="min-w-0"><p className="font-bold truncate">{s.name}</p><p className="text-xs text-gray-500 truncate">@{s.handle}</p></div>
                    </Link>
                  ))}
                </div>
              </Section>
            )}

            {show("people") && (
              <Section title="People" count={users.length}>
                <div className="bg-white dark:bg-[#16181C] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                  {users.map((u) => (
                    <div key={u.id} className="flex items-center gap-3 p-4 border-b border-gray-100 dark:border-gray-800 last:border-0">
                      <Avatar url={u.avatar_url} name={u.username} size={44} userId={u.id} username={u.username} />
                      <Link href={`/user/${u.username}`} className="min-w-0 flex-1">
                        <p className="font-bold truncate">{u.display_name}</p>
                        <p className="text-sm text-gray-500 truncate">@{u.username}</p>
                      </Link>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {show("posts") && (
              <Section title="Posts" count={posts.length}>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {posts.map((post) => {
                    const img = post.image_urls?.[0] || post.image_url;
                    return (
                      <Link key={post.id} href={`/post/${post.id}`} className="relative aspect-square rounded-xl overflow-hidden bg-white dark:bg-[#16181C] border border-gray-200 dark:border-gray-800 hover:opacity-90 transition-opacity">
                        {img ? <img src={img} alt="" className="w-full h-full object-cover" loading="lazy" /> : <p className="p-3 text-sm line-clamp-6 break-words text-gray-700 dark:text-gray-300">{post.content}</p>}
                        <span className="absolute left-2 bottom-2 px-2 py-0.5 rounded-full bg-black/60 text-white text-[11px] font-medium">@{post.profiles?.username}</span>
                      </Link>
                    );
                  })}
                </div>
              </Section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
