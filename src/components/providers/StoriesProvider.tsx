"use client";
import { getAuthUser } from "@/lib/auth";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getActiveStories, groupStories } from "@/lib/social";
import StoryViewer, { StoryGroup } from "@/features/stories/StoryViewer";

interface StoriesContextValue {
  stories: any[];
  hasStory: (userId?: string | null) => boolean;
  /** Opens the story viewer for one user. Returns false when they have no active story. */
  openStory: (userId: string) => boolean;
  openGroups: (groups: StoryGroup[], start: number) => void;
  refresh: () => Promise<void>;
}

const noop = async () => {};
const StoriesContext = createContext<StoriesContextValue>({
  stories: [],
  hasStory: () => false,
  openStory: () => false,
  openGroups: () => {},
  refresh: noop,
});

export const useStories = () => useContext(StoriesContext);

export function StoriesProvider({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const [stories, setStories] = useState<any[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ groups: StoryGroup[]; start: number } | null>(null);

  const refresh = useCallback(async () => {
    try {
      setStories(await getActiveStories(supabase));
    } catch (err) {
      console.error("Could not load stories", err);
    }
  }, [supabase]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await getAuthUser(supabase);
      setMeId(user?.id ?? null);
      if (user) await refresh();
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setMeId(session?.user?.id ?? null);
      if (session?.user) refresh();
      else setStories([]);
    });
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 60000);
    return () => {
      sub.subscription.unsubscribe();
      clearInterval(timer);
    };
  }, [supabase, refresh]);

  const withStory = useMemo(() => new Set<string>(stories.map((s) => s.user_id)), [stories]);

  const value = useMemo<StoriesContextValue>(() => ({
    stories,
    hasStory: (userId) => !!userId && withStory.has(userId),
    openStory: (userId) => {
      const groups = groupStories(stories.filter((s) => s.user_id === userId));
      if (groups.length === 0) return false;
      setViewer({ groups, start: 0 });
      return true;
    },
    openGroups: (groups, start) => setViewer({ groups, start }),
    refresh,
  }), [stories, withStory, refresh]);

  return (
    <StoriesContext.Provider value={value}>
      {children}
      {viewer && (
        <StoryViewer groups={viewer.groups} startGroup={viewer.start} currentUserId={meId} onClose={() => setViewer(null)} onChanged={refresh} />
      )}
    </StoriesContext.Provider>
  );
}
