import { Skeleton, SkeletonCircle, SkeletonLines, SkeletonRoot } from "@/components/ui/Skeleton";
import { StaticBottomNav, StaticTopBar } from "@/components/layout/NavChrome";
import { PageHeader } from "@/components/ui/Surface";
import Link from "next/link";

// The same frame the real pages use: a narrow rail on desktop and a bottom bar on phones.
// It is drawn here too because the app bar is part of each page, so it is not on screen while a page loads.
export function AppShellSkeleton({ children, topBar = true }: { children: React.ReactNode; topBar?: boolean }) {
  // The phone's top and bottom bars are the real looking ones (see NavChrome), so only the content area is a placeholder
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-[var(--app-bg)] overflow-hidden">
      <aside className="hidden md:flex w-20 shrink-0 flex-col items-center gap-6 py-6 border-r border-gray-200 dark:border-gray-800">
        <Skeleton className="h-10 w-10 rounded-xl" />
        {Array.from({ length: 5 }).map((_, i) => <SkeletonCircle key={i} size={28} />)}
        {/* Thin divider above the menu icon */}
        <div className="w-5 h-px bg-gray-300 dark:bg-gray-700 mb-2" />
        {/* Menu icon pinned at the bottom */}
        <SkeletonCircle size={28} />
      </aside>
      <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
        {topBar && <StaticTopBar />}
        <div className="flex-1 min-h-0 min-w-0 w-full overflow-hidden pb-[calc(56px+env(safe-area-inset-bottom,0px))] md:pb-0">{children}</div>
      </div>
      <StaticBottomNav />
    </div>
  );
}

export function PostCardSkeleton() {
  return (
    <div className="bg-[var(--app-bg)] md:border md:border-gray-200 md:dark:border-gray-800 md:rounded-2xl md:mb-4 overflow-hidden">
      <div className="flex items-center gap-3 px-4 pt-3 pb-2">
        <SkeletonCircle size={44} />
        <div className="flex-1 space-y-2"><Skeleton className="h-4 w-36" /><Skeleton className="h-3 w-16" /></div>
      </div>
      <div className="px-4 pb-3"><SkeletonLines lines={2} /></div>
      <div className="mx-3"><Skeleton className="w-full aspect-[4/5] max-h-[55dvh] rounded-[22px]" /></div>
      <div className="px-4 py-4 flex gap-6"><Skeleton className="h-6 w-14 rounded-full" /><Skeleton className="h-6 w-14 rounded-full" /><Skeleton className="h-6 w-14 rounded-full" /></div>
    </div>
  );
}

export function FeedSkeleton({ posts = 2 }: { posts?: number }) {
  return (
    <SkeletonRoot label="Loading feed">
      <div className="h-full overflow-hidden">
        <div className="flex gap-4 px-4 py-3 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5 shrink-0"><SkeletonCircle size={60} /><Skeleton className="h-2.5 w-12" /></div>
          ))}
        </div>
        <div className="max-w-[560px] mx-auto">
          {Array.from({ length: posts }).map((_, i) => <PostCardSkeleton key={i} />)}
        </div>
      </div>
    </SkeletonRoot>
  );
}

export function ChatRowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-3 py-2.5">
      <SkeletonCircle size={52} />
      <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-3 w-44 max-w-full" /></div>
      <Skeleton className="h-2.5 w-9" />
    </div>
  );
}

export function ChatListSkeleton({ rows = 7 }: { rows?: number }) {
  return (
    <SkeletonRoot label="Loading chats">
      <div>{Array.from({ length: rows }).map((_, i) => <ChatRowSkeleton key={i} />)}</div>
    </SkeletonRoot>
  );
}

// Message bubbles alternating left and right
export function MessagesSkeleton() {
  const rows: [boolean, string][] = [[false, "58%"], [false, "40%"], [true, "52%"], [false, "66%"], [true, "34%"], [true, "48%"], [false, "44%"]];
  return (
    <SkeletonRoot label="Loading messages">
      <div className="p-4 space-y-3">
        {rows.map(([mine, w], i) => (
          <div key={i} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <Skeleton className="h-10 rounded-[22px]" style={{ width: w }} />
          </div>
        ))}
      </div>
    </SkeletonRoot>
  );
}

// Whole chat screen: list on the left, conversation on the right (desktop), list only on phones
export function ChatPageSkeleton() {
  return (
    <AppShellSkeleton>
      <div className="flex h-full">
        <div className="w-full md:w-[380px] shrink-0 border-r border-gray-200 dark:border-gray-800">
          <div className="p-4 flex items-center justify-between"><Skeleton className="h-6 w-28" /><SkeletonCircle size={32} /></div>
          <div className="px-4 pb-3 flex gap-4 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className="flex flex-col items-center gap-1.5 shrink-0"><SkeletonCircle size={56} /><Skeleton className="h-2.5 w-12" /></div>)}
          </div>
          <div className="px-4 pb-3"><Skeleton className="h-9 w-full rounded-xl" /></div>
          <ChatListSkeleton />
        </div>
        <div className="hidden md:flex flex-1 flex-col">
          <div className="p-3 border-b border-gray-200 dark:border-gray-800 flex items-center gap-3"><SkeletonCircle size={40} /><Skeleton className="h-3.5 w-32" /></div>
          <div className="flex-1"><MessagesSkeleton /></div>
        </div>
      </div>
    </AppShellSkeleton>
  );
}

// A column of posts with no stories row, the way the profile and explore timelines read
export function TimelineSkeleton({ posts = 2 }: { posts?: number }) {
  return (
    <SkeletonRoot label="Loading posts">
      <div className="md:pt-2 max-w-[560px] mx-auto">
        {Array.from({ length: posts }).map((_, i) => <PostCardSkeleton key={i} />)}
      </div>
    </SkeletonRoot>
  );
}

// Same shape as the real profile, measure for measure: full width banner (with the phone status bar room), picture on its bottom edge,
// chip, bio, counts, buttons, tab row, then posts. Same sizes as the page so nothing jumps when the real profile replaces it.
export function ProfileSkeleton() {
  return (
    <SkeletonRoot label="Loading profile">
      <div className="relative">
        <Skeleton className="w-full h-[calc(11.5rem+env(safe-area-inset-top,0px))] md:h-60 rounded-none" />
        {/* Phone glass buttons on the banner (back on other profiles, cart/bell/menu on the right); desktop uses the sidebar instead */}
        <div className="md:hidden absolute left-3" style={{ top: "calc(env(safe-area-inset-top, 0px) + 5px)" }}><SkeletonCircle size={44} className="!bg-white/20" /></div>
        <div className="md:hidden absolute right-3 flex gap-2" style={{ top: "calc(env(safe-area-inset-top, 0px) + 5px)" }}><SkeletonCircle size={44} className="!bg-white/20" /><SkeletonCircle size={44} className="!bg-white/20" /><SkeletonCircle size={44} className="!bg-white/20" /></div>
        <div className="absolute inset-x-0 bottom-0">
          <div className="max-w-4xl mx-auto px-4 md:px-8 flex items-end gap-2">
            <div className="relative shrink-0">
              <SkeletonCircle size={120} className="!bg-white/25" />
              {/* The little + on the picture's bottom right (own profile) */}
              <div className="absolute -bottom-1 left-[calc(100%-36px)]"><SkeletonCircle size={32} className="!bg-white/25" /></div>
            </div>
            <div className="min-w-0 flex-1 pb-4 flex items-end gap-3">
              <div className="min-w-0 space-y-2"><Skeleton className="h-6 md:h-7 w-[115px] max-w-full !bg-white/25" /><Skeleton className="h-3.5 md:h-4 w-[80px] max-w-full !bg-white/20" /></div>
              <Skeleton className="h-8 w-[117px] rounded-full !bg-white/25 shrink-0" />
            </div>
          </div>
        </div>
      </div>
      <div className="max-w-4xl mx-auto">
        <div className="px-4 md:px-8 pt-3">
          <div className="mb-4">
            <div className="inline-flex items-center gap-1.5 h-8 px-3 mb-2.5 max-w-full rounded-full ui-glass text-[13px] font-semibold mb-2">
              <Skeleton className="h-4 w-4" />
              <Skeleton className="h-4 w-[117px]" />
            </div>
            <div className="h-6 flex items-center"><Skeleton className="h-4 w-[125px] max-w-lg" /></div>
          </div>
          <div className="flex items-center gap-x-4 mb-4 h-9"><Skeleton className="h-4 w-[105px]" /></div>
          <div className="mb-2" />
        </div>
        <div className="border-t border-gray-200 dark:border-gray-800 mt-2">
          <div className="flex md:justify-center border-b border-gray-200 dark:border-gray-800">
            {["w-9", "w-[48px]", "w-9", "w-9"].map((w, i) => <div key={i} className="flex-1 md:flex-none px-5 min-h-[52px] flex items-center justify-center"><Skeleton className={`h-4 ${w}`} /></div>)}
          </div>
          {/* Underline under the first (active) tab */}
          <div className="h-1 w-full bg-black dark:bg-white" />
        </div>
        {/* Centered Post button (own profile), same place and size as the real one */}
        <div className="flex justify-center py-4"><Skeleton className="h-10 w-[100px] rounded-full" /></div>
        <TimelineSkeleton posts={2} />
      </div>
    </SkeletonRoot>
  );
}

// The profile inside the app frame, for the route loading screen - matching actual profile page layout
export function ProfilePageSkeleton() {
  return <AppShellSkeleton topBar={false}><div className="h-full overflow-hidden"><ProfileSkeleton /></div></AppShellSkeleton>; }
export function PostPageSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading post">
        <div className="ui-page flex flex-col md:flex-row min-h-[100dvh]">
          <main className="flex-1 min-w-0 pb-28 md:pb-10">
            <div className="ui-header ui-header-safe sticky top-0 z-30 flex items-center gap-4">
              <Skeleton className="h-5 w-5" />
              <h1 className="text-[20px] font-extrabold tracking-tight"><Skeleton className="h-5 w-12" /></h1>
            </div>
            <div className="w-full max-w-[640px] mx-auto min-h-[70dvh]">
              {/* Post content skeleton */}
              <div className="px-4 pt-4">
                <div className="flex items-start gap-3">
                  <SkeletonCircle size={44} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-3.5 w-16" />
                  </div>
                </div>
                <Skeleton className="h-4 w-[85%] mt-3" />
                {/* Image */}
                <Skeleton className="w-full aspect-[16/10] rounded-[20px] mt-3" />
              </div>
            </div>
          </main>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}
export function GridPageSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading">
        <div className="flex-1 min-w-0 pb-24 md:pb-8">
          <div className="bg-white dark:bg-[#0A084B] border-b border-gray-200 dark:border-gray-800 p-4 md:p-6 flex items-center gap-4">
            <button aria-label="Back" className="p-1"><Skeleton className="h-6 w-6" /></button>
            <h1 className="text-xl font-bold"><Skeleton className="h-5 w-32" /></h1>
          </div>
          <div className="max-w-3xl mx-auto p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="mb-3 last:mb-0">
                <Link href="#" className="block rounded-2xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 overflow-hidden">
                  <div className="aspect-square bg-gray-100 dark:bg-gray-800 overflow-hidden" />
                  <div className="p-3">
                    <p className="font-semibold text-sm line-clamp-2"><Skeleton className="h-4 w-[85%]" /></p>
                    <p className="font-bold mt-1"><Skeleton className="h-4 w-16" /></p>
                  </div>
                  <button className="w-full h-10 border-t border-gray-100 dark:border-gray-800 text-xs font-semibold text-gray-500"><Skeleton className="h-4 w-20" /></button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

export function SinglePostSkeleton() {
  return (
    <SkeletonRoot label="Loading post">
      <div className="max-w-[560px] mx-auto md:py-4"><PostCardSkeleton /></div>
    </SkeletonRoot>
  );
}

// Rows of person or comment placeholders, used inside popups
export function ListRowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <SkeletonRoot>
      <div className="space-y-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <SkeletonCircle size={36} />
            <div className="flex-1 space-y-2"><Skeleton className="h-3 w-28" /><Skeleton className="h-3 w-full" /></div>
          </div>
        ))}
      </div>
    </SkeletonRoot>
  );
}

// Generic fallback for any page - uses minimal skeleton to avoid content mismatches
export function PageSkeleton() {
  return (
    <AppShellSkeleton>
      <div className="h-full overflow-hidden" />
    </AppShellSkeleton>
  );
}


// ---- Patch 24: skeletons that match the redesigned pages ----

export function ProductGridSkeleton({ count = 6, className = "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 md:gap-4" }: { count?: number; className?: string }) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-3xl overflow-hidden border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B]">
          <Skeleton className="aspect-[4/5] w-full rounded-none" />
          <div className="p-3 space-y-2"><Skeleton className="h-3.5 w-[85%]" /><Skeleton className="h-3 w-[40%]" /><Skeleton className="h-4 w-[30%]" /></div>
        </div>
      ))}
    </div>
  );
}

export function ShopSkeleton() {
  return (
    <SkeletonRoot label="Loading shop">
      <div className="space-y-4 px-3 md:px-0 pt-2">
        <Skeleton className="h-11 w-full rounded-full" />
        <div className="flex gap-2 overflow-hidden">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8 w-20 rounded-full shrink-0" />)}</div>
        <Skeleton className="h-[150px] md:h-[210px] w-full rounded-3xl" />
        <div className="flex gap-3 overflow-hidden">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="flex flex-col items-center gap-1.5 shrink-0"><SkeletonCircle size={58} /><Skeleton className="h-2.5 w-12" /></div>)}</div>
        {/* Reduced product grid for faster loading, matches typical shop state */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-3xl overflow-hidden border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B]">
              <Skeleton className="aspect-[4/5] w-full rounded-none" />
              <div className="p-3 space-y-2"><Skeleton className="h-3.5 w-[85%]" /><Skeleton className="h-3 w-[40%]" /></div>
            </div>
          ))}
        </div>
      </div>
    </SkeletonRoot>
  );
}

export function DetailsSkeleton() {
  return (
    <SkeletonRoot label="Loading details">
      <div className="px-4 pt-4"><div className="rounded-[30px] overflow-hidden relative"><Skeleton className="h-[210px] w-full !rounded-[30px]" /><div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5"><SkeletonCircle size={84} className="!bg-white/25" /><Skeleton className="h-5 w-36 !bg-white/25" /><Skeleton className="h-3 w-24 !bg-white/20" /></div></div></div>
      <div className="grid grid-cols-4 gap-2 px-4 pt-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="ui-card-sm flex flex-col items-center gap-2 py-3"><Skeleton className="w-[38px] h-[38px] !rounded-xl" /><Skeleton className="h-2.5 w-10" /></div>)}</div>
      <div className="flex gap-2 px-4 pt-4 overflow-hidden">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-24 rounded-full shrink-0" />)}</div>
      <div className="mt-3 grid grid-cols-3 gap-1 px-4">{Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="aspect-square !rounded-xl" />)}</div>
    </SkeletonRoot>
  );
}


// ---- Patch 33: every page waits with the shape of its own content, inside the real app frame ----

const Page = ({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) => (
  <AppShellSkeleton>
    <SkeletonRoot><div className={`h-full overflow-hidden w-full mx-auto px-4 md:px-8 py-4 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>{children}</div></SkeletonRoot>
  </AppShellSkeleton>
);

// Product page: big picture beside the details on desktop, picture over details on phones
export function ProductPageSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading product">
        <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 dark:bg-black text-gray-900 dark:text-gray-100 transition-colors">
          <main className="flex-1 min-w-0 pb-[calc(11rem+env(safe-area-inset-bottom,0px))] md:pb-10 overflow-x-clip">
            <div className="max-w-6xl mx-auto md:p-8">
              {/* Breadcrumb row - hidden on phones */}
              <nav className="hidden md:flex text-sm text-gray-500 mb-4 items-center gap-2 flex-wrap">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-4" />
                <Skeleton className="h-4 w-32" />
              </nav>

              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-10">
                {/* Gallery column */}
                <div className="lg:sticky lg:top-6 self-start min-w-0">
                  <div className="relative md:rounded-3xl overflow-hidden bg-gray-100 dark:bg-gray-800 md:border border-gray-200 dark:border-gray-800">
                    <Skeleton className="w-full aspect-[4/5] md:aspect-square rounded-none" />
                  </div>
                </div>
                {/* Buy box */}
                <div className="min-w-0 px-4 md:px-0 pt-5 md:pt-0">
                  {/* Brand line with heart and more circles */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Skeleton className="h-3.5 w-24" />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <SkeletonCircle size={28} />
                      <SkeletonCircle size={28} />
                      <SkeletonCircle size={28} />
                    </div>
                  </div>

                  {/* Title */}
                  <h1 className="text-2xl md:text-3xl font-black mt-1 break-words leading-tight"><Skeleton className="h-7 w-[70%]" /></h1>

                  {/* Stars row */}
                  <a href="#reviews" className="inline-flex items-center gap-2 mt-3 min-h-[32px]">
                    <SkeletonCircle size={18} />
                    <Skeleton className="h-4 w-16" />
                  </a>

                  {/* Price row with old price and save pill */}
                  <div className="mt-3 flex items-end gap-3 flex-wrap">
                    <Skeleton className="h-8 w-24 font-black" />
                    <Skeleton className="h-6 w-16 rounded-full" />
                  </div>

                  {/* Quantity stepper with stock pill */}
                  <div className="mt-6 flex items-center gap-3">
                    <div className="flex items-center h-12 rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0A084B] shrink-0">
                      <Skeleton className="w-11 h-full rounded-l-full" />
                      <Skeleton className="w-8 h-full" />
                      <Skeleton className="w-11 h-full rounded-r-full" />
                    </div>
                    <Skeleton className="h-8 w-24 rounded-full" />
                  </div>

                  {/* Add to cart and Buy now buttons */}
                  <div className="hidden md:grid grid-cols-2 gap-3 mt-6">
                    <Skeleton className="h-13 w-full rounded-full font-bold border-2" />
                    <Skeleton className="h-13 w-full rounded-full" />
                  </div>

                  {/* Delivery and Sold by cards */}
                  <div className="mt-6 grid sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-3xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800">
                      <Skeleton className="h-3 w-24 mb-1" />
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-40 mt-1" />
                    </div>
                    <div className="p-4 rounded-3xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800">
                      <Skeleton className="h-3 w-16 mb-1" />
                      <Skeleton className="h-5 w-28" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// Store page: glued search row, tabs, banner with the logo on it, fact chips, then the products
// Store page: glued search row, tabs, banner with the logo on it, fact chips, then the products
export function StorePageSkeleton() {
  return (
    <AppShellSkeleton topBar={false}>
      <SkeletonRoot label="Loading store">
        <div className="h-full overflow-hidden">
          {/* Banner */}
          <div className="relative">
            <Skeleton className="w-full h-[calc(11.5rem+env(safe-area-inset-top,0px))] md:h-60 rounded-none" />
            {/* Glass button on banner */}
            <button className="glass-circle absolute z-[60] md:!top-4 md:!right-4" style={{ top: "calc(env(safe-area-inset-top, 0px) + 5px)", right: "0.75rem" }} aria-label="Search" />
            <div className="absolute top-3 left-3"><SkeletonCircle size={44} className="!bg-white/20" /></div>
            <div className="absolute top-3 right-3"><SkeletonCircle size={44} className="!bg-white/20" /></div>
            {/* Logo and name */}
            <div className="relative z-10 max-w-4xl mx-auto px-4 md:px-8 -mt-[50px] flex items-start gap-3">
              <div className="relative shrink-0 rounded-[24px] bg-[var(--app-bg)] p-[2px]">
                <Skeleton className="w-[96px] h-[96px] !rounded-[22px]" />
              </div>
              <div className="min-w-0 flex-1 pt-[56px] space-y-2">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-3.5 w-20" />
              </div>
            </div>
          </div>
          {/* Store info below banner */}
          <div className="max-w-4xl mx-auto px-4 md:px-8 pt-3">
            <Skeleton className="h-10 w-full rounded-full mb-3" />
            <SkeletonLines lines={2} className="max-w-md" />
            <Skeleton className="h-4 w-24" />
            <div className="flex gap-1.5"><Skeleton className="h-10 w-[108px] rounded-full" /><Skeleton className="h-10 w-10 rounded-full" /></div>
            <div className="flex border-b border-[var(--card-edge)]">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="flex-1 h-11 flex items-center justify-center"><Skeleton className="h-4 w-12" /></div>)}</div>
            <Skeleton className="h-10 w-full rounded-full" />
            {/* Product grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-3xl overflow-hidden border border-gray-200 dark:border-gray-800">
                  <Skeleton className="aspect-[4/5] w-full" />
                  <div className="p-3 space-y-2"><Skeleton className="h-3.5 w-[85%]" /><Skeleton className="h-3 w-[40%]" /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// Order lists and receipts
export function OrderCardsSkeleton() {
  return (
    <SkeletonRoot label="Loading orders">
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="block p-4 hover:border-gray-400 dark:hover:border-gray-600 transition-colors ui-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-xs text-gray-500"><Skeleton className="h-4 w-12" /></p>
                <p className="font-bold truncate"><Skeleton className="h-4 w-24" /></p>
                <p className="text-xs text-gray-500"><Skeleton className="h-3 w-20" /></p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-bold"><Skeleton className="h-4 w-12" /></p>
                <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-gray-200 dark:bg-gray-700"><Skeleton className="h-3 w-8" /></span>
              </div>
            </div>
            <div className="flex gap-2 mt-3 overflow-hidden">
              <div key="0" className="w-14 h-14 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonRoot>
  );
}
// Orders skeleton using the Page wrapper with consistent sizing
export function OrdersSkeleton() {
  return (
    <AppShellSkeleton topBar={false}>
      <div className="flex-1 min-w-0 px-4 md:px-8 pt-[calc(env(safe-area-inset-top,0px)+16px)] md:pt-8 pb-28 md:pb-8">
        <div className="w-full max-w-3xl mx-auto">
          <h1 className="text-[26px] md:text-3xl font-extrabold tracking-tight mb-1"><Skeleton className="h-7 w-36" /></h1>
          <p className="text-sm text-gray-500 mb-5"><Skeleton className="h-4 w-64" /></p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar mb-5">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="ui-chip"><Skeleton className="h-4 w-12" /></div>)}</div>
          <OrderCardsSkeleton />
        </div>
      </div>
    </AppShellSkeleton>
  );
}

// Seller dashboard pages: title, a row of numbers, then rows with a picture, two lines and a status.
// The Pane version is only the content, for inside the dashboard (which already shows its own header and tab bar, so no second app frame).
export function DashboardPaneSkeleton() {
  return (
    <SkeletonRoot label="Loading">
      <div className="flex items-center justify-between mb-5"><Skeleton className="h-7 w-40" /><Skeleton className="h-10 w-28 rounded-full" /></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="rounded-3xl bg-black/[0.04] dark:bg-[#0A084B] p-4 space-y-3"><Skeleton className="h-3 w-16" /><Skeleton className="h-7 w-24" /></div>)}</div>
      <div className="rounded-3xl bg-black/[0.04] dark:bg-[#0A084B] divide-y divide-transparent">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 p-4"><Skeleton className="w-12 h-12 rounded-2xl shrink-0" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-[45%]" /><Skeleton className="h-3 w-[25%]" /></div><Skeleton className="h-6 w-16 rounded-full" /></div>
        ))}
      </div>
    </SkeletonRoot>
  );
}
export function DashboardSkeleton() {
  return <Page wide><DashboardPaneSkeleton /></Page>;
}

// Forms: a title, labelled fields, a button (the Pane version is only the content, for inside a page that already has its frame)
export function FormPaneSkeleton() {
  return (
    <SkeletonRoot label="Loading">
      <Skeleton className="h-7 w-48 mb-2" />
      <Skeleton className="h-3.5 w-64 max-w-full mb-6" />
      <div className="space-y-5">
        {Array.from({ length: 5 }).map((_, i) => <div key={i} className="space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-12 w-full rounded-2xl" /></div>)}
      </div>
      <Skeleton className="h-12 w-full rounded-full mt-8" />
    </SkeletonRoot>
  );
}
export function FormSkeleton() {
  return <Page><FormPaneSkeleton /></Page>;
}

// Edit profile page: navbar (hideTopBar mode with glass circles on mobile), banner/photo section, form fields, privacy toggles, submit button
export function FormPageSkeleton() {
  return (
    <SkeletonRoot label="Loading">
      {/* Mobile top bar spacer ( Navbar with hideTopBar shows glass circles on banner, not a top bar) */}
      <div aria-hidden className="md:hidden fixed top-0 inset-x-0 h-[env(safe-area-inset-top,0px)] bg-[var(--app-bg)] z-[55] pointer-events-none" />
      <div className="md:hidden h-[calc(53px+env(safe-area-inset-top,0px))] shrink-0" />

      {/* Desktop sidebar */}
      <div className="hidden md:block w-20 shrink-0" />
      <aside className="hidden md:flex flex-col fixed left-0 top-0 h-screen border-r border-gray-200 dark:border-gray-800 bg-[var(--app-bg)] p-4">
        <div className="w-10 h-10 rounded-xl bg-[#5a001e] flex items-center justify-center mx-auto mb-8" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-9 w-full rounded-xl mb-2 bg-gray-200 dark:bg-gray-800" />
        ))}
      </aside>

      <div className="flex flex-col md:flex-row min-h-screen">
        {/* Mobile glass circles on banner (Navbar hideTopBar shows cart, bell, menu) */}
        <div className="md:hidden absolute top-[calc(env(safe-area-inset-top,0px)+5px)] right-3 flex items-center gap-2 z-50">
          <SkeletonCircle size={44} className="!bg-white/20" />
          <SkeletonCircle size={44} className="!bg-white/20" />
          <SkeletonCircle size={44} className="!bg-white/20" />
        </div>

        {/* Mobile bottom nav */}
        <div className="md:hidden fixed bottom-0 inset-x-0 h-[56px] bg-[var(--app-bg)] border-t border-gray-200 dark:border-gray-800 flex justify-around items-stretch pb-[env(safe-area-inset-bottom)]">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center justify-center gap-0.5 pt-2 pb-1">
              <SkeletonCircle size={28} />
              <Skeleton className="h-2.5 w-8" />
            </div>
          ))}
        </div>

        <main className="flex-1 min-w-0 pb-28 md:pb-10">
          <PageHeader title="Edit profile" back="/profile" />
          <form className="ui-wrap !max-w-[620px] pt-4 space-y-3 md:space-y-4">
            {/* Banner section */}
            <section className="ui-card">
              <div className="relative">
                <Skeleton className="h-32 md:h-44 w-full bg-gradient-to-br from-[var(--hero-a)] to-[var(--hero-b)] rounded-[28px]" />
                {/* Banner upload button */}
                <Skeleton className="h-9 w-16 rounded-full absolute top-3 right-3" />
                {/* Avatar with camera button */}
                <div className="absolute -bottom-11 left-5">
                  <SkeletonCircle size={92} className="!bg-white dark:bg-[#0A084B] border-4" />
                  <Skeleton className="h-9 w-9 rounded-full absolute -bottom-0.5 -right-0.5" />
                </div>
              </div>
              <Skeleton className="h-12 md:h-14 w-full" />
            </section>

            {/* Form fields section */}
            <section className="ui-card p-4 md:p-5 space-y-3 md:space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-3 w-24" />
                  {i === 3 ? (
                    <Skeleton className="h-[96px] w-full rounded-3xl" />
                  ) : (
                    <Skeleton className="h-12 w-full rounded-2xl" />
                  )}
                </div>
              ))}
            </section>

            {/* Privacy settings sections */}
            {Array.from({ length: 3 }).map((_, i) => (
              <section key={`privacy-${i}`} className="ui-card p-4 md:p-5">
                <div className="flex items-center justify-between gap-4">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-5 w-12 rounded-full" />
                </div>
                <Skeleton className="h-3 w-40 mt-1.5" />
              </section>
            ))}

            {/* Submit button */}
            <Skeleton className="h-12 w-full rounded-full" />
          </form>
        </main>
      </div>
    </SkeletonRoot>
  );
}


// Cart page: store groups with items (checkbox, image, title, variant, qty, price), summary sidebar
export function CartPageSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading cart">
        <div className="h-full overflow-hidden max-w-5xl mx-auto p-4 md:p-8 pb-[calc(11rem+env(safe-area-inset-bottom,0px))] md:pb-8">
        {/* Cart content grid: items + summary sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
          {/* Items column */}
          <div className="space-y-4">
            {/* Store group */}
            {Array.from({ length: 2 }).map((_, si) => (
              <div key={si} className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl overflow-hidden">
                {/* Store header */}
                <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800">
                  <Skeleton className="w-5 h-5 rounded" />
                  <Skeleton className="h-4 w-32" />
                </div>
                {/* Cart items */}
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="p-4 flex gap-3 md:gap-4">
                      <Skeleton className="w-5 h-5 rounded shrink-0 mt-1" />
                      {/* Product image: w-20 h-20 md:w-24 md:h-24 rounded-2xl */}
                      <div className="w-20 h-20 md:w-24 md:h-24 rounded-2xl overflow-hidden shrink-0 bg-gray-100 dark:bg-gray-800">
                        <Skeleton className="w-full h-full" />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col">
                        <Skeleton className="h-4 w-[80%] font-semibold line-clamp-2" />
                        <Skeleton className="h-3.5 w-[50%] mt-1" />
                        <Skeleton className="h-4 w-[40%] mt-1 font-black" />
                        {/* Quantity control + Remove button */}
                        <div className="flex items-center justify-between mt-auto pt-2">
                          <div className="flex items-center border border-gray-200 dark:border-gray-700 rounded-full overflow-hidden">
                            <Skeleton className="w-10 h-10 rounded-full" />
                            <Skeleton className="w-8 text-center text-sm font-semibold" />
                            <Skeleton className="w-10 h-10 rounded-full" />
                          </div>
                          <Skeleton className="h-10 w-20 rounded-full shrink-0 -mr-3" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Summary sidebar on desktop */}
          <div className="hidden lg:block sticky top-6">
            <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-5 space-y-3">
              <Skeleton className="h-5 w-24 font-bold" />
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><Skeleton className="h-3.5 w-20" /><Skeleton className="h-3.5 w-16 font-semibold" /></div>
                <div className="flex justify-between"><Skeleton className="h-3.5 w-16 text-gray-500" /><Skeleton className="h-3.5 w-24 text-gray-500" /></div>
              </div>
              <div className="flex justify-between items-end mt-4 pt-4 border-t border-gray-100 dark:border-gray-800"><Skeleton className="h-5 w-16 font-bold" /><Skeleton className="h-8 w-24 font-black" /></div>
              <Skeleton className="h-12 w-full rounded-full mt-5" />
              <Skeleton className="h-3 w-full text-center mt-3" />
            </div>
          </div>
        </div>

        {/* You might also like section */}
        <section className="mt-8" aria-label="You might also like">
          <Skeleton className="h-5 md:h-6 w-40 md:w-48 font-black mb-3" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-4 auto-rows-fr">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="group relative flex flex-col h-full bg-white dark:bg-[#0A084B] rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <div className="relative aspect-[6/7] bg-gray-100 dark:bg-gray-800 overflow-hidden">
                  <Skeleton className="w-full h-full" />
                </div>
                <div className="px-2.5 pt-2 pb-2.5 flex flex-col gap-0.5 flex-1 min-w-0">
                  <Skeleton className="h-4 w-[85%] font-semibold line-clamp-2" />
                  <div className="flex items-center gap-1 min-w-0">
                    <Skeleton className="h-3 w-16 rounded-full" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                  <Skeleton className="h-4 w-[40%] font-bold pt-0.5" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      {/* Phones: sticky cart summary bar above the bottom navigation */}
      <div className="lg:hidden fixed bottom-[calc(56px+env(safe-area-inset-bottom,0px))] inset-x-0 z-40 bg-white/95 dark:bg-[#0A084B]/95 backdrop-blur-md border-t border-gray-200 dark:border-gray-800 p-3 flex items-center gap-3 pb-[calc(0.75rem)]">
        <div className="flex-1 min-w-0"><Skeleton className="h-3 w-16" /><Skeleton className="h-4 w-12" /></div>
        <Skeleton className="h-12 w-24 rounded-full" />
      </div>
    </SkeletonRoot>
  </AppShellSkeleton>
  );
}

// Checkout page: contact/delivery section, review items per store with delivery zones & discount codes, order summary sidebar
export function CheckoutPageSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading checkout">
        <div className="flex-1 min-w-0 p-4 md:p-8 pb-[calc(10rem+env(safe-area-inset-bottom,0px))] md:pb-8">
          <div className="w-full max-w-5xl mx-auto">
            <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
              <Link href="/cart"><Skeleton className="h-4 w-12" /></Link><span>/</span><span>Checkout</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black mb-6"><Skeleton className="h-8 w-32 rounded-full" /></h1>
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
              <div className="space-y-5 min-w-0">
                <section className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-5 md:p-6">
                  <h2 className="font-bold text-lg mb-4">1. Contact and delivery</h2>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div><Skeleton className="h-3 w-16 mb-1.5" /><Skeleton className="h-12 w-full rounded-full" /></div>
                    <div><Skeleton className="h-3 w-16 mb-1.5" /><Skeleton className="h-12 w-full rounded-full" /></div>
                  </div>
                  <Skeleton className="h-3 w-20 mt-5 mb-1.5" />
                  <Skeleton className="h-12 w-full rounded-full" />
                </section>
                <section className="space-y-4">
                  <div className="px-1"><h2 className="font-bold text-lg">2. Review items and delivery</h2><p className="text-xs text-gray-500 mt-0.5">Each store packs and delivers its own order, so you pay delivery and use codes per store.</p></div>
                  {Array.from({ length: 2 }).map((_, si) => (
                    <div key={si} className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl">
                      <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800 font-bold text-sm">Store</div>
                      <div className="divide-y divide-gray-100 dark:divide-gray-800">
                        {Array.from({ length: 2 }).map((_, i) => (
                          <div key={i} className="p-4 flex gap-3">
                            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800 shrink-0" />
                            <div className="flex-1 min-w-0"><Skeleton className="h-4 w-[80%]" /><Skeleton className="h-3 w-[50%] mt-1" /></div>
                            <Skeleton className="h-4 w-16 shrink-0" />
                          </div>
                        ))}
                      </div>
                      <div className="p-5 bg-gray-50 dark:bg-black/20 space-y-4 rounded-b-3xl">
                        <Skeleton className="h-3 w-20 mb-1.5" />
                        <div className="flex gap-2"><Skeleton className="h-12 flex-1 rounded-full" /><Skeleton className="h-12 w-24 rounded-full shrink-0" /></div>
                        <Skeleton className="h-3 w-16 mb-1.5" />
                        <div className="flex gap-2"><Skeleton className="h-12 flex-1 rounded-full" /><Skeleton className="h-12 w-24 rounded-full shrink-0" /></div>
                        <div className="space-y-1 pt-1">
                          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="flex justify-between"><Skeleton className="h-3.5 w-12" /><Skeleton className="h-3.5 w-16" /></div>)}
                        </div>
                      </div>
                    </div>
                  ))}
                </section>
              </div>
              <aside className="lg:sticky lg:top-6 space-y-4">
                <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-5">
                  <h2 className="font-bold text-lg mb-4">Order summary</h2>
                  <div className="space-y-2 text-sm">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex justify-between">
                        <Skeleton className="h-3.5 w-12" />
                        <Skeleton className="h-3.5 w-16" />
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between items-end mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                    <Skeleton className="h-5 w-16 font-bold" />
                    <Skeleton className="h-8 w-24 font-black" />
                  </div>
                  <Skeleton className="h-12 w-full rounded-full mt-5" />
                </div>
              </aside>
            </div>
          </div>
          {/* Phones: sticky place order bar */}
          <div className="lg:hidden fixed bottom-[calc(56px+env(safe-area-inset-bottom,0px))] inset-x-0 z-40 bg-white/95 dark:bg-[#0A084B]/95 backdrop-blur-md border-t border-gray-200 dark:border-gray-800 p-3 flex items-center gap-3">
            <div className="flex-1 min-w-0"><Skeleton className="h-3 w-16" /><Skeleton className="h-4 w-12" /></div>
            <Skeleton className="h-12 w-24 rounded-full" />
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// Admin page: 15 tabs, overview with tiles, tables, charts, security gauges, weekly metrics table
export function AdminPageSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading admin">
        <div className="h-full overflow-hidden max-w-5xl mx-auto p-4 md:p-6 lg:p-8">
          <div className="sticky top-[var(--topbar-h,53px)] md:top-0 z-40 -mx-4 md:mx-0 px-4 pt-3 pb-2.5 mb-4">
            <div className="flex items-center gap-3 mb-3">
              <SkeletonCircle size={44} className="!bg-white/20" />
              <div className="min-w-0"><Skeleton className="h-7 w-40" /><Skeleton className="h-3 w-24 mt-1" /></div>
            </div>
          </div>
          <div>
            <div className="flex gap-2 overflow-hidden mb-4">
              {Array.from({ length: 15 }).map((_, i) => <Skeleton key={i} className="h-10 w-24 rounded-full shrink-0" />)}
            </div>
            <div className="space-y-4">
              {/* Needs attention tiles */}
              <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-4">
                <Skeleton className="h-5 w-24 mb-3" />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {Array.from({ length: 4 }).map((_, i) => <div key={i} className="bg-black/[0.04] dark:bg-[#0A084B] rounded-2xl p-4 space-y-3"><Skeleton className="h-3 w-16" /><Skeleton className="h-7 w-24" /></div>)}
                </div>
              </div>
              {/* Platform tiles */}
              <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-4">
                <Skeleton className="h-5 w-24 mb-3" />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {Array.from({ length: 4 }).map((_, i) => <div key={i} className="bg-black/[0.04] dark:bg-[#0A084B] rounded-2xl p-4 space-y-3"><Skeleton className="h-3 w-16" /><Skeleton className="h-7 w-24" /></div>)}
                </div>
              </div>
              {/* Money tiles */}
              <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-4">
                <div className="flex justify-between mb-3"><Skeleton className="h-5 w-24" /><Skeleton className="h-3 w-20" /></div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {Array.from({ length: 4 }).map((_, i) => <div key={i} className="bg-black/[0.04] dark:bg-[#0A084B] rounded-2xl p-4 space-y-3"><Skeleton className="h-3 w-16" /><Skeleton className="h-7 w-24" /></div>)}
                </div>
              </div>
              {/* Money check */}
              <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-4">
                <Skeleton className="h-5 w-24 mb-2" />
                <Skeleton className="h-3 w-64 mb-3" />
                <div className="grid sm:grid-cols-3 gap-3 text-sm">
                  {Array.from({ length: 3 }).map((_, i) => <div key={i}><Skeleton className="h-3 w-20" /><Skeleton className="h-5 w-16 mt-1" /></div>)}
                </div>
              </div>
              {/* Free plan usage - progress bars */}
              <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-4">
                <Skeleton className="h-5 w-24 mb-1" />
                <Skeleton className="h-3 w-64 mb-3" />
                <div className="space-y-3">
                  {Array.from({ length: 2 }).map((_, i) => <div key={i}><div className="flex justify-between text-sm mb-1"><Skeleton className="h-3.5 w-16" /><Skeleton className="h-3.5 w-24" /></div><Skeleton className="h-2 w-full rounded-full" /></div>)}
                </div>
                <div className="mt-4 overflow-x-auto">
                  <Skeleton className="h-3 w-24 mb-2" />
                  <div className="h-30 bg-gray-100 dark:bg-gray-800 rounded-xl" />
                </div>
              </div>
              {/* Weekly numbers table */}
              <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-4">
                <Skeleton className="h-5 w-24 mb-1" />
                <Skeleton className="h-3 w-64 mb-3" />
                <div className="overflow-x-auto">
                  <div className="h-40 bg-gray-100 dark:bg-gray-800 rounded-xl" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// ---- Explore: each pill waits with the shape of its own content, in the same grid, spacing and card sizes the page uses ----

export type ExploreKind = "shop" | "posts" | "stores" | "people";

export function ExploreContentSkeleton({ kind = "shop" }: { kind?: ExploreKind }) {
  if (kind === "posts") return <div className="-mx-4 md:mx-0"><TimelineSkeleton posts={2} /></div>;
  if (kind === "stores") {
    return (
      <SkeletonRoot label="Loading stores">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-3.5 rounded-3xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B]">
              <Skeleton className="w-14 h-14 !rounded-2xl shrink-0" />
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-[60%]" /><Skeleton className="h-3 w-[35%]" /></div>
              <Skeleton className="h-8 w-[60px] rounded-full shrink-0" />
            </div>
          ))}
        </div>
      </SkeletonRoot>
    );
  }
  if (kind === "people") {
    return (
      <SkeletonRoot label="Loading people">
        <div className="rounded-3xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B] overflow-hidden">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 min-h-[68px] border-b border-gray-100 dark:border-gray-800 last:border-0">
              <SkeletonCircle size={46} />
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-[45%]" /><Skeleton className="h-3 w-[28%]" /></div>
            </div>
          ))}
        </div>
      </SkeletonRoot>
    );
  }
  return (
    <SkeletonRoot label="Loading products">
      <ProductGridSkeleton count={6} className="-mx-2.5 md:mx-0 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5" />
    </SkeletonRoot>
  );
}

// The whole Explore screen while its page loads: search bar, the four pills, then the shop grid
export function ExplorePageSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading explore">
        <div className="h-full overflow-hidden px-4 md:px-8 max-w-6xl mx-auto w-full">
          <div className="pt-2 pb-2">
            <Skeleton className="h-12 w-full rounded-full" />
            <div className="flex gap-2 mt-2.5 overflow-hidden">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-[84px] rounded-full shrink-0" />)}</div>
          </div>
          <div className="mt-3"><ExploreContentSkeleton kind="shop" /></div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}
