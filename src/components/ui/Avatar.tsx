"use client";

import { useRouter } from "next/navigation";
import { isVideoUrl } from "@/lib/social";
import CachedImage from "@/components/ui/CachedImage";
import { useStories } from "@/components/providers/StoriesProvider";

interface AvatarProps {
  url?: string | null;
  name?: string | null;
  size?: number;
  /** Force the story ring on or off. When omitted and userId is set, the ring follows the user's active story. */
  ring?: boolean;
  className?: string;
  /** Makes the avatar clickable: opens the user's story, or their profile when they have none. */
  userId?: string | null;
  username?: string | null;
}

export default function Avatar({ url, name, size = 32, ring, className = "", userId, username }: AvatarProps) {
  const router = useRouter();
  const { hasStory, openStory } = useStories();
  const clickable = !!userId && !!username;
  const showRing = ring ?? (!!userId && hasStory(userId));

  const inner = (
    <div
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.4) }}
      className={`rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center font-bold uppercase text-gray-500 dark:text-gray-300 overflow-hidden shrink-0 ${className}`}
    >
      {url ? (
        isVideoUrl(url) ? <video src={url} muted playsInline className="w-full h-full object-cover" /> : <CachedImage src={url} alt="" priority className="w-full h-full object-cover" />
      ) : (
        name?.charAt(0) || "U"
      )}
    </div>
  );

  const body = showRing ? (
    <div className="rounded-full p-[2px] bg-gradient-to-tr from-blue-400 to-blue-600 shrink-0">
      <div className="rounded-full p-[2px] bg-[var(--app-bg)]">{inner}</div>
    </div>
  ) : inner;

  if (!clickable) return body;

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!openStory(userId!)) router.push(`/user/${username}`);
  };

  return (
    <button type="button" onClick={onClick} aria-label={`Open ${username}`} className="shrink-0 rounded-full active:scale-95 transition-transform">
      {body}
    </button>
  );
}
