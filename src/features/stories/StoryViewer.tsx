"use client";

import { useEffect, useState } from "react";
import { confirmAsk } from "@/lib/confirm";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import Avatar from "@/components/ui/Avatar";
import { isVideoUrl } from "@/lib/social";
import { timeAgo } from "@/lib/time";

import CachedImage from "@/components/ui/CachedImage";
export interface StoryGroup {
  user: { id: string; username: string; display_name?: string; avatar_url: string | null };
  stories: { id: string; user_id: string; media_url: string; created_at: string }[];
}

interface Props {
  groups: StoryGroup[];
  startGroup: number;
  currentUserId: string | null;
  onClose: () => void;
  onChanged?: () => void;
}

const DURATION_MS = 5000;

export default function StoryViewer({ groups, startGroup, currentUserId, onClose, onChanged }: Props) {
  const supabase = createClient();
  const [g, setG] = useState(startGroup);
  const [i, setI] = useState(0);
  const group = groups[g];
  const story = group?.stories[i];

  const next = () => {
    if (!group) return onClose();
    if (i < group.stories.length - 1) setI(i + 1);
    else if (g < groups.length - 1) { setG(g + 1); setI(0); }
    else onClose();
  };
  const prev = () => {
    if (i > 0) setI(i - 1);
    else if (g > 0) { setG(g - 1); setI(0); }
  };

  useEffect(() => {
    if (!story || isVideoUrl(story.media_url)) return;
    const t = setTimeout(next, DURATION_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g, i, story?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g, i]);

  const deleteStory = async () => {
    if (!story || !currentUserId) return;
    if (!(await confirmAsk({ title: "Delete this story?", body: "This cannot be undone.", confirmLabel: "Delete", danger: true }))) return;
    const { error } = await supabase.from("stories").delete().eq("id", story.id).eq("user_id", currentUserId);
    if (error) { console.error(error); return; }
    onChanged?.();
    onClose();
  };

  if (!group || !story) return null;
  const isMine = group.user.id === currentUserId;

  return (
    <div className="fixed inset-0 z-[200] bg-black flex items-center justify-center anim-fade">
      <div className="relative w-full h-full md:h-[92vh] md:max-w-[420px] md:rounded-xl overflow-hidden bg-black">
        <div className="absolute top-0 inset-x-0 z-20 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] bg-gradient-to-b from-black/70 to-transparent">
          <div className="flex gap-1 mb-3">
            {group.stories.map((s, idx) => (
              <div key={s.id} className="h-[3px] flex-1 bg-white/30 rounded-full overflow-hidden">
                {idx < i && <div className="h-full w-full bg-white" />}
                {idx === i && !isVideoUrl(s.media_url) && <div key={s.id + i} className="h-full bg-white story-progress" />}
                {idx === i && isVideoUrl(s.media_url) && <div className="h-full w-full bg-white/80" />}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Link href={isMine ? "/profile" : `/user/${group.user.username}`} onClick={onClose} className="flex items-center gap-2 min-w-0">
              <Avatar url={group.user.avatar_url} name={group.user.username} size={32} />
              <span className="text-white text-sm font-semibold truncate">{group.user.username}</span>
              <span className="text-white/70 text-xs">{timeAgo(story.created_at)}</span>
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <Link href={isMine ? "/profile" : `/user/${group.user.username}`} onClick={onClose} className="text-white/90 text-xs font-semibold px-3 py-1 rounded-full bg-white/15 hover:bg-white/25">View profile</Link>
              {isMine && (
                <button onClick={deleteStory} className="text-white/90 text-xs font-semibold px-2 py-1 rounded-full bg-white/15 hover:bg-white/25">Delete</button>
              )}
              <button onClick={onClose} aria-label="Close" className="text-white p-1">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          </div>
        </div>

        {isVideoUrl(story.media_url) ? (
          <video key={story.id} src={story.media_url} autoPlay playsInline controls={false} onEnded={next} className="w-full h-full object-contain" />
        ) : (
          <CachedImage key={story.id} src={story.media_url} alt="Story" className="w-full h-full object-contain" />
        )}

        <button aria-label="Previous" onClick={prev} className="absolute left-0 top-20 bottom-0 w-1/3 z-10" />
        <button aria-label="Next" onClick={next} className="absolute right-0 top-20 bottom-0 w-2/3 z-10" />
      </div>
    </div>
  );
}
