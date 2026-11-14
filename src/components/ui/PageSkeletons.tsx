import { Skeleton, SkeletonCircle, SkeletonLines, SkeletonRoot } from "@/components/ui/Skeleton";

// The same frame the real pages use: a narrow rail on desktop and a bottom bar on phones.
// It is drawn here too because the app bar is part of each page, so it is not on screen while a page loads.
export function AppShellSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row h-[100dvh] bg-white dark:bg-black overflow-hidden">
      <aside className="hidden md:flex w-20 shrink-0 flex-col items-center gap-6 py-6 border-r border-gray-200 dark:border-gray-800">
        <Skeleton className="h-9 w-9 rounded-xl" />
        {Array.from({ length: 6 }).map((_, i) => <SkeletonCircle key={i} size={28} />)}
      </aside>
      <div className="flex-1 min-h-0 min-w-0 overflow-hidden">{children}</div>
      <nav className="md:hidden shrink-0 h-14 border-t border-gray-200 dark:border-gray-800 flex items-center justify-around px-4 pb-[env(safe-area-inset-bottom)]">
        {Array.from({ length: 5 }).map((_, i) => <SkeletonCircle key={i} size={26} />)}
      </nav>
    </div>
  );
}

export function PostCardSkeleton() {
  return (
    <div className="bg-white dark:bg-black md:rounded-2xl md:border border-gray-200 dark:border-gray-800 overflow-hidden">
      <div className="flex items-center gap-3 p-3">
        <SkeletonCircle size={40} />
        <div className="flex-1 space-y-2"><Skeleton className="h-3 w-32" /><Skeleton className="h-2.5 w-20" /></div>
      </div>
      <Skeleton className="w-full aspect-[4/5] max-h-[60dvh] rounded-none" />
      <div className="p-3 space-y-3">
        <div className="flex gap-4"><SkeletonCircle size={24} /><SkeletonCircle size={24} /><SkeletonCircle size={24} /></div>
        <SkeletonLines lines={2} />
      </div>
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
        <div className="max-w-[470px] mx-auto space-y-4">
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

export function ProfileSkeleton() {
  return (
    <SkeletonRoot label="Loading profile">
      <div className="max-w-[935px] mx-auto p-4 md:p-8">
        <div className="flex items-center gap-5 md:gap-12">
          <SkeletonCircle size={96} className="md:!w-[150px] md:!h-[150px]" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-5 w-40" />
            <div className="flex gap-6"><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-16" /></div>
            <SkeletonLines lines={2} className="max-w-sm" />
          </div>
        </div>
        <div className="mt-6 flex gap-2"><Skeleton className="h-9 flex-1 rounded-lg" /><Skeleton className="h-9 flex-1 rounded-lg" /></div>
        <div className="mt-8 grid grid-cols-3 gap-0.5 md:gap-4">
          {Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="aspect-square rounded-none md:rounded-lg" />)}
        </div>
      </div>
    </SkeletonRoot>
  );
}

export function SinglePostSkeleton() {
  return (
    <SkeletonRoot label="Loading post">
      <div className="max-w-[470px] mx-auto md:py-4"><PostCardSkeleton /></div>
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

// Generic fallback for any page
export function PageSkeleton() {
  return <AppShellSkeleton><div className="h-full overflow-hidden"><FeedSkeleton /></div></AppShellSkeleton>;
}
