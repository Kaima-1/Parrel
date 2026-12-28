import { Skeleton, SkeletonCircle, SkeletonLines, SkeletonRoot } from "@/components/ui/Skeleton";
import { StaticBottomNav, StaticTopBar } from "@/components/layout/NavChrome";
import { PageHeader } from "@/components/ui/Surface";
import ProductGrid from "@/features/shop/ProductGrid";

// The same frame the real pages use: a narrow rail on desktop and a bottom bar on phones.
// It is drawn here too because the app bar is part of each page, so it is not on screen while a page loads.
export function AppShellSkeleton({ children, topBar = true, bottomNav = true }: { children: React.ReactNode; topBar?: boolean; bottomNav?: boolean }) {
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
      {bottomNav && <StaticBottomNav />}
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
      <div className="w-full max-w-[560px] mx-auto md:py-8">
        {Array.from({ length: posts }).map((_, i) => <PostCardSkeleton key={i} />)}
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
      <div className="flex h-full min-h-0 bg-[var(--app-bg)]">
        <div className="w-full md:w-[300px] md:max-w-[300px] lg:w-[340px] lg:max-w-[340px] xl:w-[380px] xl:max-w-[380px] shrink-0 flex flex-col min-h-0 border-r border-gray-200 dark:border-gray-800">
          <div className="p-4 flex items-center justify-between max-md:hidden"><Skeleton className="h-6 w-28" /><SkeletonCircle size={32} /></div>
          {/* Friend stories above the list: 56px ring, w-16 label */}
          <div className="px-4 pb-3 max-md:pt-3 flex gap-4 overflow-hidden shrink-0">
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className="flex flex-col items-center gap-1.5 shrink-0 w-16"><SkeletonCircle size={56} /><Skeleton className="h-2.5 w-12" /></div>)}
          </div>
          {/* Search chats with the compose button beside it on phones */}
          <div className="px-4 pb-3 border-b border-gray-100 dark:border-gray-800 shrink-0 flex items-center gap-2">
            <Skeleton className="h-10 flex-1 rounded-full" />
            <SkeletonCircle size={40} className="md:hidden" />
          </div>
          <div className="flex-1 min-h-0 overflow-hidden pt-1"><ChatListSkeleton /></div>
        </div>
        <div className="hidden md:flex flex-1 flex-col min-w-0 min-h-0">
          <div className="room-bar flex items-center gap-3 px-4 glass-bar"><SkeletonCircle size={40} /><Skeleton className="h-4 w-32" /></div>
          <div className="flex-1 min-h-0 overflow-hidden pt-16"><MessagesSkeleton /></div>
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
            {["w-9", "w-[48px]", "w-9", "w-9"].map((w, i) => <div key={i} className={`flex-1 md:flex-none px-5 py-4 min-h-[52px] flex items-center justify-center border-b-2 ${i === 0 ? "border-black dark:border-white" : "border-transparent"}`}><Skeleton className={`h-4 ${w}`} /></div>)}
          </div>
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
// The article inside a post page: author, words, media, tagged product, date, counts, actions, reply box and replies.
// Shared by the route loading screen and the page's own loading state, so both have the same shape.
function PostArticleSkeleton() {
  return (
    <div className="w-full">
      <article className="px-4 pt-4">
        <div className="flex items-start gap-3">
          <SkeletonCircle size={48} />
          <div className="min-w-0 flex-1 pt-0.5 space-y-1.5"><Skeleton className="h-4 w-28" /><Skeleton className="h-3.5 w-20" /></div>
          <Skeleton className="h-8 w-20 rounded-full shrink-0" />
          <SkeletonCircle size={36} />
        </div>
        <div className="mt-3 space-y-2"><Skeleton className="h-5 w-[92%]" /><Skeleton className="h-5 w-[64%]" /></div>
        <Skeleton className="mt-3 w-full aspect-[16/10] rounded-[20px]" />
        <div className="mt-3 flex items-center gap-3 p-2.5 pr-4 rounded-2xl border border-[var(--card-edge)]">
          <Skeleton className="w-14 h-14 rounded-xl shrink-0" />
          <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-2.5 w-16" /><Skeleton className="h-3.5 w-[70%]" /></div>
          <Skeleton className="h-4 w-14 shrink-0" />
        </div>
        <Skeleton className="mt-3 h-3.5 w-24" />
        <div className="mt-3 py-3 border-y border-[var(--card-edge)] flex gap-5">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-3.5 w-14" />)}
        </div>
        <div className="flex items-center border-b border-[var(--card-edge)]">
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="flex-1 h-12 flex items-center justify-center"><SkeletonCircle size={24} /></div>)}
        </div>
      </article>
      <div className="px-4 py-3 border-b border-[var(--card-edge)]">
        <div className="flex items-start gap-3"><SkeletonCircle size={40} /><div className="flex-1 pt-1"><Skeleton className="h-5 w-[55%]" /></div><Skeleton className="h-9 w-16 rounded-full shrink-0" /></div>
      </div>
      <div className="divide-y divide-[var(--card-edge)]">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="flex gap-3 px-4 pt-3">
            <SkeletonCircle size={40} />
            <div className="flex-1 pb-3 space-y-2"><Skeleton className="h-3.5 w-[55%]" /><Skeleton className="h-3.5 w-[90%]" /><Skeleton className="h-3 w-[45%]" /><div className="flex gap-6 pt-1"><Skeleton className="h-3 w-8" /><Skeleton className="h-3 w-8" /></div></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Post page route loading screen: the back/title header, then the article
export function PostPageSkeleton() {
  return (
    <AppShellSkeleton topBar={false}>
      <SkeletonRoot label="Loading post">
        <div className="ui-page flex flex-col md:flex-row min-h-[100dvh]">
          <main className="flex-1 min-w-0 pb-28 md:pb-10">
            <div className="ui-header ui-header-safe sticky top-0 z-30 flex items-center gap-4">
              <Skeleton className="h-6 w-6" />
              <h1 className="text-[20px] font-extrabold tracking-tight"><Skeleton className="h-5 w-12" /></h1>
            </div>
            <div className="w-full max-w-[640px] mx-auto md:border-x md:border-[var(--card-edge)] min-h-[70dvh]">
              <PostArticleSkeleton />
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
          <div className="max-w-3xl mx-auto p-4 mt-2">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="rounded-2xl bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 overflow-hidden">
                  <div className="aspect-square bg-gray-100 dark:bg-gray-800" />
                  <div className="p-3"><Skeleton className="h-4 w-[85%]" /><Skeleton className="h-4 w-16 mt-1" /></div>
                  <div className="w-full h-10 border-t border-gray-100 dark:border-gray-800 flex items-center justify-center"><Skeleton className="h-3.5 w-16" /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

export function SinglePostSkeleton() {
  return (
    <SkeletonRoot label="Loading post">
      <PostArticleSkeleton />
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

export function ProductGridSkeleton({ count = 6, className = "" }: { count?: number; className?: string }) {
  return (
    <ProductGrid className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="@container/card md:h-full rounded-[24px] overflow-hidden border border-gray-200/70 dark:border-white/[0.06] bg-[var(--product-card-bg)]">
          <div className="relative aspect-square">
            <Skeleton className="absolute inset-0 rounded-none" />
            <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5"><Skeleton className="h-1.5 w-5 rounded-full" /><Skeleton className="h-1.5 w-1.5 rounded-full" /><Skeleton className="h-1.5 w-1.5 rounded-full" /></div>
          </div>
          <div className="px-2.5 pt-2.5 pb-3 md:px-6 md:pt-5 md:pb-6 space-y-2 md:space-y-4">
            <Skeleton className={`h-8 md:h-14 ${i % 3 === 0 ? "w-[62%]" : "w-[85%]"}`} />
            <div className="flex gap-2"><Skeleton className="h-7 md:h-10 w-24 md:w-36 rounded-full" /><Skeleton className="h-7 md:h-10 w-16 md:w-24 rounded-full" /></div>
            <div className="flex items-center gap-1.5"><Skeleton className="h-7 md:h-12 w-[45%]" /><Skeleton className="h-7 md:h-12 w-10 md:w-20 rounded-full" /></div>
            <div className="flex items-center gap-1.5 pt-1"><Skeleton className="h-7 w-7 md:h-[clamp(2rem,6cqi,3.5rem)] md:w-[clamp(2rem,6cqi,3.5rem)] rounded-full" /><Skeleton className="h-7 w-7 md:h-[clamp(2rem,6cqi,3.5rem)] md:w-[clamp(2rem,6cqi,3.5rem)] rounded-full" /><Skeleton className="h-7 w-7 md:h-[clamp(2rem,6cqi,3.5rem)] md:w-[clamp(2rem,6cqi,3.5rem)] rounded-full" /><Skeleton className="h-5 w-12 rounded-md" /></div>
          </div>
        </div>
      ))}
    </ProductGrid>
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
          <main className="flex-1 min-w-0 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-10 overflow-x-clip">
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

                  {/* Variations */}
                  <div className="mt-4 flex gap-2 overflow-hidden">
                    {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-11 w-16 rounded-full shrink-0" />)}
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

                  {/* Phones and tablets, portrait touch views: sticky price with Add to cart and Buy now */}
                  <div className="portrait-action-mobile mb-4">
                    <div className="portrait-action-bar portrait-action-bleed">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
                        <div className="min-w-[6rem] flex-1 space-y-1">
                          <Skeleton className="h-3 w-10" />
                          <Skeleton className="h-6 w-24" />
                        </div>
                        <Skeleton className="h-12 w-28 rounded-full shrink-0" />
                        <Skeleton className="h-12 w-24 rounded-full shrink-0" />
                      </div>
                    </div>
                  </div>

                  {/* Desktop: Add to cart and Buy now buttons */}
                  <div className="portrait-action-inline grid grid-cols-2 gap-3 mt-6">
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

              {/* Description tabs and related products */}
              <div className="px-4 md:px-0 mt-6 md:mt-10 space-y-6">
                <div className="rounded-3xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0A084B] overflow-hidden">
                  <div className="flex items-center gap-5 px-4 h-12 border-b border-gray-200 dark:border-gray-800">
                    {[0, 1, 2].map((i) => <Skeleton key={i} className="h-4 w-16" />)}
                  </div>
                  <div className="p-4 md:p-6">
                    <SkeletonLines lines={4} />
                    <div className="grid grid-cols-2 gap-3 pt-3">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i}><Skeleton className="h-3 w-20" /><Skeleton className="h-4 w-28 mt-1.5" /></div>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-3"><Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-16" /></div>
                  <ProductGridSkeleton count={4} className="-mx-2.5 md:mx-0 md:grid-cols-4 md:gap-4" />
                </div>
              </div>
            </div>
          </main>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// Store page: banner with logo and follow pill, fact chips, four tabs, then the three product rails
export function StorePageSkeleton() {
  return (
    <AppShellSkeleton topBar={false}>
      <SkeletonRoot label="Loading store">
        <div className="h-full overflow-hidden">
          <div className="relative">
            <Skeleton className="w-full h-[calc(11.5rem+env(safe-area-inset-top,0px))] md:h-60 rounded-none" />
            <SkeletonCircle size={44} className="absolute top-3 left-3 !bg-white/20" />
            <SkeletonCircle size={44} className="absolute top-3 right-3 !bg-white/20 md:top-4 md:right-4" />
            <div className="relative z-10 max-w-4xl mx-auto px-4 md:px-8 -mt-[50px] flex items-start gap-3">
              <div className="relative shrink-0 rounded-[24px] bg-[var(--app-bg)] p-[2px]">
                <Skeleton className="w-24 h-24 !rounded-[22px]" />
              </div>
              <div className="min-w-0 flex-1 pt-[56px] space-y-2">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-3.5 w-24" />
              </div>
            </div>
          </div>
          <div className="max-w-4xl mx-auto px-4 md:px-8 pt-3">
            <Skeleton className="h-8 w-32 rounded-full" />
            <div className="mt-3 mb-4 max-w-lg space-y-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></div>
            <div className="flex items-center justify-between py-2">
              <Skeleton className="h-4 w-20" />
              <div className="flex items-center gap-2"><Skeleton className="h-9 w-24 rounded-full" /><SkeletonCircle size={36} /></div>
            </div>
            <div className="flex gap-2 mt-3 overflow-hidden">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="w-[140px] h-[172px] shrink-0 rounded-[22px] border border-[var(--card-edge)] p-3 flex flex-col items-center justify-center gap-2">
                  <SkeletonCircle size={80} />
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              ))}
            </div>
          </div>
          <div className="sticky top-0 z-30 mt-2 border-y border-[var(--card-edge)] bg-[var(--card-bg)]/85 backdrop-blur-xl">
            <div className="max-w-5xl mx-auto px-3 md:px-8 flex">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex-1 md:flex-none md:px-8 h-11 flex items-center justify-center"><Skeleton className="h-4 w-12" /></div>
              ))}
            </div>
          </div>
          <div className="max-w-5xl mx-auto px-4 md:px-8 pt-3 pb-24 space-y-6">
            <section>
              <div className="flex items-center justify-between mb-3"><Skeleton className="h-5 w-20" /><Skeleton className="h-4 w-12" /></div>
              <div className="flex gap-2.5 overflow-hidden">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="w-[132px] md:w-[170px] shrink-0">
                    <Skeleton className="aspect-square w-full rounded-2xl" />
                    <Skeleton className="h-3.5 w-16 mt-2" />
                  </div>
                ))}
              </div>
            </section>
            <section>
              <div className="flex items-center justify-between mb-3"><Skeleton className="h-5 w-28" /><Skeleton className="h-4 w-12" /></div>
              <div className="flex gap-2.5 overflow-hidden">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="w-[132px] md:w-[170px] shrink-0">
                    <Skeleton className="aspect-square w-full rounded-2xl" />
                    <Skeleton className="h-3.5 w-16 mt-2" />
                  </div>
                ))}
              </div>
            </section>
            <section>
              <Skeleton className="h-5 w-40 mb-3" />
              <ProductGridSkeleton count={4} className="-mx-2.5 md:mx-0" />
            </section>
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// One order card: number, store, total, status and a thumbnail. The buyer's list decides how many, so no count is drawn.
export function OrderCardsSkeleton() {
  return (
    <SkeletonRoot label="Loading orders">
      <div className="space-y-3">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="p-4 ui-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-40 max-w-full" />
              </div>
              <div className="shrink-0 flex flex-col items-end gap-2">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            </div>
            <Skeleton className="mt-3 w-14 h-14 rounded-2xl" />
          </div>
        ))}
      </div>
    </SkeletonRoot>
  );
}
// Orders list: back button, title, sentence, filter pills, then the cards
export function OrdersSkeleton() {
  return (
    <AppShellSkeleton topBar={false}>
      <div className="flex-1 min-w-0 px-4 md:px-8 pt-[calc(env(safe-area-inset-top,0px)+16px)] md:pt-8 pb-28 md:pb-8">
        <div className="w-full max-w-3xl mx-auto">
          <SkeletonCircle size={40} className="mb-3 md:hidden" />
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-4 w-72 max-w-full mt-2 mb-5" />
          <div className="flex gap-2 overflow-x-auto no-scrollbar mb-5">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[38px] w-20 rounded-full shrink-0" />)}
          </div>
          <OrderCardsSkeleton />
        </div>
      </div>
    </AppShellSkeleton>
  );
}

// One order on its own: breadcrumb, summary with timeline and actions, items, delivery address, history.
// The list skeleton above is the wrong shape for this page, so the detail route gets its own.
export function OrderDetailSkeleton() {
  return (
    <AppShellSkeleton topBar={false}>
      <SkeletonRoot label="Loading order">
        <div className="flex-1 min-w-0 px-4 md:p-8 pt-[calc(env(safe-area-inset-top,0px)+16px)] md:pt-8 pb-28 md:pb-8">
          <div className="w-full max-w-3xl mx-auto space-y-4">
            <Skeleton className="h-3 w-44 max-w-full" />
            <div className="ui-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-6 w-56 max-w-full" />
                  <Skeleton className="h-4 w-44 max-w-full" />
                </div>
                <Skeleton className="h-6 w-24 rounded-full shrink-0" />
              </div>
              <div className="flex justify-between mt-6">
                {Array.from({ length: 5 }).map((_, i) => <SkeletonCircle key={i} size={28} />)}
              </div>
              <div className="flex flex-wrap gap-2 mt-5">
                <Skeleton className="h-11 w-28 rounded-full" />
                <Skeleton className="h-11 w-40 rounded-full" />
              </div>
            </div>
            <div className="ui-card overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800"><Skeleton className="h-4 w-16" /></div>
              <div className="p-4 flex gap-3">
                <Skeleton className="w-16 h-16 rounded-2xl shrink-0" />
                <div className="flex-1 min-w-0 space-y-2"><Skeleton className="h-4 w-[70%]" /><Skeleton className="h-3 w-24" /></div>
                <Skeleton className="h-4 w-16 shrink-0" />
              </div>
              <div className="p-5 bg-gray-50 dark:bg-black/20 space-y-2">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-4 w-full mt-1" />
              </div>
            </div>
            <div className="ui-card p-5 space-y-3">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-4 w-[80%]" />
              <Skeleton className="h-4 w-32" />
            </div>
            <div className="ui-card p-5">
              <Skeleton className="h-5 w-20 mb-4" />
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="flex gap-3 mb-3 last:mb-0">
                  <SkeletonCircle size={8} className="mt-1.5" />
                  <div className="flex-1 space-y-1.5"><Skeleton className="h-4 w-24" /><Skeleton className="h-3 w-20" /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </SkeletonRoot>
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

// Edit profile page: no phone top bar (Navbar hideTopBar), banner/photo section, form fields, privacy toggles, submit button
export function FormPageSkeleton() {
  return (
    <AppShellSkeleton topBar={false}>
      <SkeletonRoot label="Loading">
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
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}


// Cart page: store groups with items (checkbox, image, title, variant, qty, price), summary sidebar
export function CartPageSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading cart">
        <div className="h-full overflow-hidden max-w-5xl mx-auto p-4 md:p-8 pb-24 md:pb-8">
        {/* Header: title, Deselect all / Clear cart. No item count while loading */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
          <Skeleton className="h-8 md:h-9 w-48" />
          <div className="flex gap-2">
            <Skeleton className="h-10 w-[104px] rounded-full" />
            <Skeleton className="h-10 w-[88px] rounded-full" />
          </div>
        </div>
        {/* Cart content grid: items + summary sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
          {/* Items column: one store group with one item. The real number of items is unknown while loading */}
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800">
                <Skeleton className="w-5 h-5 rounded" />
                <Skeleton className="h-4 w-32" />
              </div>
              <div className="p-4 flex gap-3 md:gap-4">
                <Skeleton className="w-5 h-5 rounded shrink-0 mt-1" />
                <Skeleton className="w-20 h-20 md:w-24 md:h-24 rounded-2xl shrink-0" />
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  <Skeleton className="h-4 w-[70%]" />
                  <Skeleton className="h-4 w-24" />
                  <div className="flex items-center justify-between mt-auto pt-2">
                    <Skeleton className="h-10 w-28 rounded-full" />
                    <Skeleton className="h-10 w-20 rounded-full shrink-0 -mr-3" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Summary sidebar on desktop */}
          <div className="hidden lg:block sticky top-6">
            <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-5">
              <Skeleton className="h-5 w-24 mb-4" />
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-full" />
              </div>
              <div className="flex justify-between items-end mt-4 pt-4 border-t border-gray-100 dark:border-gray-800"><Skeleton className="h-5 w-16" /><Skeleton className="h-8 w-24" /></div>
              <Skeleton className="h-12 w-full rounded-full mt-5" />
            </div>
          </div>
        </div>

        {/* Phones and tablets: subtotal + Checkout below the items */}
        <div className="portrait-action-bar portrait-action-bleed lg:hidden mt-4">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-24" />
            </div>
            <Skeleton className="h-12 w-28 rounded-full shrink-0" />
          </div>
        </div>

        {/* You might also like section */}
        <section className="mt-8" aria-label="You might also like">
          <Skeleton className="h-5 md:h-6 w-40 md:w-48 mb-3" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="flex flex-col bg-white dark:bg-[#0A084B] rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <Skeleton className="w-full aspect-[6/7] rounded-none" />
                <div className="p-2.5"><Skeleton className="h-4 w-[85%]" /></div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </SkeletonRoot>
  </AppShellSkeleton>
  );
}

// Checkout page: contact and delivery, one store's items with delivery and code fields, order summary.
// One store and one item: the number in the cart is unknown while loading.
export function CheckoutPageSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading checkout">
        <div className="flex-1 min-w-0 p-4 md:p-8 pb-24 md:pb-8">
          <div className="w-full max-w-5xl mx-auto">
            <Skeleton className="h-3 w-24 mb-3" />
            <Skeleton className="h-8 w-32 mb-6" />
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
              <div className="space-y-5 min-w-0">
                <section className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-5 md:p-6">
                  <Skeleton className="h-5 w-48 mb-4" />
                  <div className="grid sm:grid-cols-2 gap-4"><Skeleton className="h-12 w-full rounded-full" /><Skeleton className="h-12 w-full rounded-full" /></div>
                  <Skeleton className="h-12 w-full rounded-full mt-5" />
                  <Skeleton className="h-12 w-full rounded-full mt-5" />
                </section>
                <section className="space-y-4">
                  <Skeleton className="h-5 w-56 max-w-full" />
                  <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl">
                    <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800"><Skeleton className="h-4 w-32" /></div>
                    <div className="p-4 flex gap-3">
                      <Skeleton className="w-16 h-16 rounded-2xl shrink-0" />
                      <div className="flex-1 min-w-0 space-y-2"><Skeleton className="h-4 w-[70%]" /><Skeleton className="h-3 w-24" /></div>
                      <Skeleton className="h-4 w-16 shrink-0" />
                    </div>
                    <div className="p-5 bg-gray-50 dark:bg-black/20 space-y-3 rounded-b-3xl">
                      <Skeleton className="h-12 w-full rounded-full" />
                      <div className="flex gap-2"><Skeleton className="h-12 flex-1 rounded-full" /><Skeleton className="h-12 w-24 rounded-full shrink-0" /></div>
                      <Skeleton className="h-3.5 w-full" />
                      <Skeleton className="h-3.5 w-full" />
                      <Skeleton className="h-4 w-full" />
                    </div>
                  </div>
                </section>
              </div>
              <aside className="lg:sticky lg:top-6">
                <div className="bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-5">
                  <Skeleton className="h-5 w-32 mb-4" />
                  <div className="space-y-2"><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-full" /></div>
                  <div className="flex justify-between items-end mt-4 pt-4 border-t border-gray-100 dark:border-gray-800"><Skeleton className="h-5 w-16" /><Skeleton className="h-8 w-24" /></div>
                  <Skeleton className="hidden lg:block h-12 w-full rounded-full mt-5" />
                </div>
              </aside>
            </div>
            {/* Phones and tablets: total + Place order below the order summary */}
            <div className="portrait-action-bar portrait-action-bleed lg:hidden mt-6">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-6 w-24" />
                </div>
                <Skeleton className="h-12 w-28 rounded-full shrink-0" />
              </div>
            </div>
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// Checkout success: one centered confirmation card, not the orders list
export function SuccessPageSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading order confirmation">
        <div className="flex-1 p-4 md:p-8 flex items-center justify-center">
          <div className="w-full max-w-lg bg-white dark:bg-[#0A084B] border border-gray-200 dark:border-gray-800 rounded-3xl p-8 md:p-12 flex flex-col items-center gap-4">
            <SkeletonCircle size={96} />
            <Skeleton className="h-8 w-56 max-w-full" />
            <Skeleton className="h-4 w-72 max-w-full" />
            <Skeleton className="h-20 w-full rounded-3xl mt-4" />
            <Skeleton className="h-12 w-full rounded-full" />
            <Skeleton className="h-12 w-full rounded-full" />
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
        <div className="h-full flex flex-col lg:flex-row">
          {/* Desktop: the same glass sidebar the page shows, with room for every section */}
          <aside className="hidden lg:flex flex-col w-64 shrink-0 p-4 sticky top-0 h-screen">
            <div className="ui-card flex flex-col h-full p-3">
              <div className="flex items-center gap-3 mb-4 px-2 pt-1">
                <Skeleton className="h-11 w-11 rounded-[14px] shrink-0" />
                <div className="min-w-0"><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-20 mt-1" /></div>
              </div>
              <div className="flex flex-col gap-0.5 flex-1 overflow-y-auto no-scrollbar">{Array.from({ length: 15 }).map((_, i) => <Skeleton key={i} className="h-10 w-full rounded-2xl shrink-0" />)}</div>
            </div>
          </aside>
          <div className="flex-1 min-w-0">
            <div className="lg:hidden sticky top-[var(--topbar-h,53px)] md:top-0 z-40 ui-header !px-0 !pb-2.5">
              <div className="flex items-center gap-3 px-4 md:px-7 mb-2.5">
                <Skeleton className="h-11 w-11 rounded-[14px] shrink-0" />
                <div className="min-w-0"><Skeleton className="h-5 w-36" /><Skeleton className="h-3 w-24 mt-1" /></div>
              </div>
              <div className="ui-seg mx-4 md:mx-7">
                {Array.from({ length: 15 }).map((_, i) => <Skeleton key={i} className="h-[38px] w-24 rounded-full shrink-0" />)}
              </div>
            </div>
            <div className="p-4 md:p-7 lg:p-8 max-w-5xl mx-auto lg:mx-0">
              <Skeleton className="hidden lg:block h-8 w-32 mb-5" />
              <div className="space-y-4">
                {/* Needs attention tiles */}
                <div className="ui-panel">
                  <Skeleton className="h-5 w-24 mb-3.5" />
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {Array.from({ length: 4 }).map((_, i) => <div key={i} className="ui-tilecard space-y-3"><Skeleton className="h-3 w-16" /><Skeleton className="h-7 w-24" /></div>)}
                  </div>
                </div>
                {/* Platform tiles */}
                <div className="ui-panel">
                  <Skeleton className="h-5 w-24 mb-3.5" />
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {Array.from({ length: 4 }).map((_, i) => <div key={i} className="ui-tilecard space-y-3"><Skeleton className="h-3 w-16" /><Skeleton className="h-7 w-24" /></div>)}
                  </div>
                </div>
                {/* Money tiles */}
                <div className="ui-panel">
                  <div className="flex justify-between mb-3.5"><Skeleton className="h-5 w-24" /><Skeleton className="h-3 w-20" /></div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {Array.from({ length: 4 }).map((_, i) => <div key={i} className="ui-tilecard space-y-3"><Skeleton className="h-3 w-16" /><Skeleton className="h-7 w-24" /></div>)}
                  </div>
                </div>
                {/* Money check */}
                <div className="ui-card p-4">
                  <Skeleton className="h-5 w-24 mb-2" />
                  <Skeleton className="h-3 w-64 mb-3" />
                  <div className="grid sm:grid-cols-3 gap-3">
                    {Array.from({ length: 3 }).map((_, i) => <div key={i}><Skeleton className="h-3 w-20" /><Skeleton className="h-5 w-16 mt-1" /></div>)}
                  </div>
                </div>
                {/* Free plan usage - two gauges */}
                <div className="ui-card p-4">
                  <Skeleton className="h-5 w-24 mb-1" />
                  <Skeleton className="h-3 w-64 mb-3" />
                  <div className="space-y-3">
                    {Array.from({ length: 2 }).map((_, i) => <div key={i}><div className="flex justify-between mb-1"><Skeleton className="h-3.5 w-16" /><Skeleton className="h-3.5 w-24" /></div><Skeleton className="h-2 w-full rounded-full" /></div>)}
                  </div>
                </div>
                {/* Weekly numbers table */}
                <div className="ui-card p-4">
                  <Skeleton className="h-5 w-24 mb-1" />
                  <Skeleton className="h-3 w-64 mb-3" />
                  <Skeleton className="h-40 w-full rounded-2xl" />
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
      <ProductGridSkeleton count={6} className="-mx-2.5 md:mx-0" />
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

// ---- Remaining route screens, each shaped like its real page ----

// The shop home: glass search, category pills, hero, deals rail, tabs, then the product grid
export function HomeSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading shop">
        <div className="h-full overflow-hidden">
          <div className="max-w-6xl mx-auto w-full px-3 md:px-6 pt-2 pb-10">
            <div className="flex items-center gap-2">
              <Skeleton className="h-11 flex-1 rounded-full" />
              <SkeletonCircle size={36} />
            </div>
            <div className="flex gap-1.5 mt-2 overflow-hidden">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8 w-[64px] rounded-full shrink-0" />)}
            </div>
            <div className="mt-5 space-y-5">
              <Skeleton className="h-[150px] md:h-[220px] w-full rounded-3xl -mx-1.5 md:mx-0" />
              <section>
                <div className="flex items-center justify-between mb-2"><Skeleton className="h-5 w-20" /><Skeleton className="h-4 w-12" /></div>
                <div className="flex gap-2.5 overflow-hidden">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="w-[132px] md:w-[170px] shrink-0">
                      <Skeleton className="aspect-square w-full rounded-2xl" />
                      <Skeleton className="h-3.5 w-16 mt-2" />
                    </div>
                  ))}
                </div>
              </section>
              <div className="flex items-center gap-5 h-9">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-4 w-14" />)}</div>
              <ProductGridSkeleton count={10} />
            </div>
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// Help centre: plain page with three accordion groups and a contact card
export function HelpSkeleton() {
  return (
    <SkeletonRoot label="Loading help centre">
      <main className="min-h-screen bg-white dark:bg-black">
        <div className="max-w-2xl mx-auto px-5 py-10">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-9 w-48 mt-4" />
          <Skeleton className="h-4 w-full max-w-md mt-3" />
          {[7, 7, 4].map((rows, s) => (
            <div key={s} className="mt-8">
              <Skeleton className="h-3 w-24 mb-2" />
              <div className="rounded-2xl border border-gray-200 dark:border-gray-800 divide-y divide-gray-200 dark:divide-gray-800 overflow-hidden">
                {Array.from({ length: rows }).map((_, i) => (
                  <div key={i} className="px-4 py-3 flex items-center justify-between gap-4">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-4 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="mt-10 rounded-2xl bg-gray-50 dark:bg-[#0A084B] p-5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-64 max-w-full mt-2" />
            <Skeleton className="h-11 w-36 rounded-full mt-4" />
          </div>
          <div className="mt-8 flex gap-4"><Skeleton className="h-3 w-16" /><Skeleton className="h-3 w-16" /></div>
        </div>
      </main>
    </SkeletonRoot>
  );
}

// Settings: sticky header with search, profile hero, then the grouped setting rows
export function SettingsSkeleton() {
  return (
    <AppShellSkeleton topBar={false}>
      <SkeletonRoot label="Loading settings">
        <div className="h-full overflow-hidden">
          <div className="sticky top-0 z-40 ui-header ui-header-safe">
            <div className="ui-wrap !px-0 md:!max-w-[680px]">
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-10 w-full rounded-full mt-2.5" />
            </div>
          </div>
          <div className="ui-wrap !px-0 md:!px-7 md:!max-w-[680px] pt-4 pb-28">
            <div className="ui-hero p-4 md:p-5 flex items-center gap-3">
              <SkeletonCircle size={64} />
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-20" /></div>
              <Skeleton className="h-8 w-[104px] rounded-full shrink-0" />
            </div>
            {[3, 2, 3, 3, 1, 3, 2].map((rows, s) => (
              <div key={s} className="mt-5">
                <Skeleton className="h-3 w-20 ml-1 mb-2" />
                <div className="rounded-2xl border border-[var(--card-edge)] overflow-hidden divide-y divide-[var(--card-edge)]">
                  {Array.from({ length: rows }).map((_, i) => (
                    <div key={i} className="flex items-center gap-3 px-4 min-h-[60px]">
                      <SkeletonCircle size={20} />
                      <div className="flex-1 space-y-1.5"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-48 max-w-full" /></div>
                      <Skeleton className="h-4 w-4 shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// Review composer: title bar, product chip, textarea, photo row, share button
export function ReviewPostSkeleton() {
  return (
    <AppShellSkeleton>
      <SkeletonRoot label="Loading review">
        <div className="h-full overflow-hidden">
          <div className="bg-[var(--card-bg)] border-b border-[var(--card-edge)] p-4 md:p-6 flex items-center gap-4">
            <Skeleton className="h-6 w-6" />
            <Skeleton className="h-6 w-40" />
          </div>
          <div className="max-w-xl mx-auto p-4 mt-4 space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-[var(--card-edge)] p-3">
              <Skeleton className="w-14 h-14 rounded-lg shrink-0" />
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-40 max-w-full" /><Skeleton className="h-3 w-24" /></div>
            </div>
            <Skeleton className="h-[132px] w-full rounded-2xl" />
            <div className="flex gap-3">
              <Skeleton className="w-20 h-20 rounded-xl" />
              <Skeleton className="w-20 h-20 rounded-xl border-2 border-dashed" />
            </div>
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// New post composer: header, author, caption card, options list and the action bar
export function CreateSkeleton() {
  return (
    <AppShellSkeleton topBar={false} bottomNav={false}>
      <SkeletonRoot label="Loading composer">
        <div className="h-full overflow-hidden flex md:items-start md:justify-center md:py-10 md:px-6">
          <div className="w-full flex flex-col md:max-w-[640px] lg:max-w-[700px] md:min-h-[560px] md:bg-[var(--card-bg)] md:rounded-[32px] md:border md:border-[var(--card-edge)] md:shadow-xl">
            <div className="sticky top-0 grid grid-cols-[1fr_auto_1fr] items-center px-4 h-[53px] border-b border-[var(--card-edge)] bg-[var(--card-bg)] md:rounded-t-[32px]">
              <Skeleton className="h-10 w-10 rounded-full" />
              <Skeleton className="h-4 w-20" />
            </div>
            <div className="px-4 pt-4">
              <div className="flex items-center gap-3"><SkeletonCircle size={40} /><div className="space-y-1.5"><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-20" /></div></div>
              <div className="mt-3 mx-4 ui-card-sm p-4 space-y-4">
                <SkeletonLines lines={3} />
                <div className="flex gap-2">
                  <Skeleton className="w-[108px] aspect-[3/4] rounded-[18px]" />
                  <Skeleton className="w-[108px] aspect-[3/4] rounded-[18px]" />
                </div>
                <div className="flex items-center gap-2"><SkeletonCircle size={36} /><Skeleton className="h-9 w-24 rounded-full" /><Skeleton className="h-9 w-24 rounded-full" /></div>
              </div>
              <div className="mt-4 mx-4 ui-card-sm divide-y divide-[var(--card-edge)]">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3 px-4 min-h-[58px]"><SkeletonCircle size={22} /><Skeleton className="h-4 w-28 flex-1" /><Skeleton className="h-4 w-4 shrink-0" /></div>
                ))}
              </div>
            </div>
            <div className="mt-auto px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] md:pb-4 flex gap-3">
              <Skeleton className="h-12 flex-1 rounded-full" />
              <Skeleton className="h-12 flex-1 rounded-full" />
            </div>
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// Store settings: banner with logo, six fields, info cards, save button
export function StoreSettingsSkeleton() {
  return (
    <AppShellSkeleton topBar={false}>
      <SkeletonRoot label="Loading store settings">
        <div className="h-full overflow-hidden">
          <PageHeader title="Store settings" />
          <div className="ui-wrap !max-w-[620px] pt-4 pb-28 space-y-3 md:space-y-4">
            <div className="ui-card p-3 md:p-4">
              <div className="relative">
                <Skeleton className="h-32 md:h-44 w-full rounded-[28px]" />
                <Skeleton className="absolute top-3 right-3 h-9 w-24 rounded-full !bg-white/30" />
                <Skeleton className="absolute -bottom-11 left-5 w-[92px] h-[92px] rounded-[26px]" />
              </div>
              <div className="h-12 md:h-14" />
            </div>
            <div className="ui-card p-4 md:p-5 space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-1.5"><Skeleton className="h-3 w-20" /><Skeleton className="h-11 w-full rounded-full" /></div>
              ))}
              <div className="space-y-1.5"><Skeleton className="h-3 w-24" /><Skeleton className="h-24 md:h-[96px] w-full rounded-3xl" /></div>
              <div className="space-y-1.5"><Skeleton className="h-3 w-24" /><Skeleton className="h-11 w-full rounded-full" /></div>
              <div className="space-y-1.5"><Skeleton className="h-3 w-24" /><Skeleton className="h-11 w-full rounded-full" /></div>
            </div>
            <div className="ui-card p-4 md:p-5 space-y-2">
              <Skeleton className="h-5 w-48" />
              <SkeletonLines lines={2} />
            </div>
            <div className="ui-card p-4 md:p-5 flex items-center gap-3">
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-56 max-w-full" /></div>
              <Skeleton className="h-5 w-5 shrink-0" />
            </div>
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        </div>
      </SkeletonRoot>
    </AppShellSkeleton>
  );
}

// Dashboard overview: header, setup checklist, summary tiles and chart, top products, tools
export function DashboardHomeSkeleton() {
  return (
    <SkeletonRoot label="Loading dashboard">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5"><Skeleton className="h-6 w-40" /><Skeleton className="h-3.5 w-56 max-w-full" /></div>
          <div className="flex gap-2 shrink-0"><Skeleton className="h-10 w-28 rounded-full" /><Skeleton className="h-10 w-28 rounded-full" /></div>
        </div>
        <div className="ui-card p-4 md:p-5">
          <div className="flex items-center justify-between mb-3"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-16" /></div>
          <Skeleton className="h-2 w-full rounded-full mb-3" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-2.5"><SkeletonCircle size={24} /><Skeleton className="h-4 w-40 max-w-full" /></div>
          ))}
        </div>
        <div className="ui-card p-4 md:p-5">
          <div className="flex items-center justify-between mb-3"><Skeleton className="h-4 w-24" /><Skeleton className="h-8 w-24 rounded-full" /></div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="rounded-2xl border border-[var(--card-edge)] p-3 space-y-2"><Skeleton className="h-3 w-14" /><Skeleton className="h-6 w-20" /></div>)}
          </div>
          <Skeleton className="h-[150px] w-full rounded-2xl mt-5" />
        </div>
        <div className="ui-card p-4 md:p-5 space-y-3">
          <div className="flex items-center justify-between mb-1"><Skeleton className="h-4 w-36" /><Skeleton className="h-3 w-12" /></div>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i}><div className="flex justify-between mb-1"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-3.5 w-12" /></div><Skeleton className="h-2 w-full rounded-full" /></div>
          ))}
        </div>
        <div>
          <Skeleton className="h-4 w-16 mb-3" />
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {Array.from({ length: 9 }).map((_, i) => <div key={i} className="ui-card p-4 min-h-[96px] space-y-3"><SkeletonCircle size={28} /><Skeleton className="h-4 w-24" /></div>)}
          </div>
        </div>
      </div>
    </SkeletonRoot>
  );
}


/** Compact in-page loading state for the private measurement profile card. */
export function MeasurementProfileSkeleton() {
  return (
    <div className="ui-card p-4 md:p-6 space-y-4" role="status" aria-label="Loading measurement profile">
      <div className="flex items-center gap-3">
        <Skeleton className="h-11 w-11 rounded-2xl" />
        <div className="flex-1 space-y-2"><Skeleton className="h-4 w-36" /><Skeleton className="h-3 w-56 max-w-full" /></div>
      </div>
      <Skeleton className="h-3 w-full rounded-full" />
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="rounded-2xl border border-[var(--card-edge)] p-3 space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-12 w-full rounded-xl" /><Skeleton className="h-3 w-full" /></div>)}
      </div>
      <Skeleton className="h-12 w-full rounded-full" />
    </div>
  );
}
