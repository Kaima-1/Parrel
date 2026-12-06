"use client";

import { useLocalSrc, localSync } from "@/lib/mediaCache";

type Props = React.ImgHTMLAttributes<HTMLImageElement> & { src?: string | null; priority?: boolean };

/** An <img> that is drawn at once from the device copy when there is one, and keeps a copy for next time. */
export default function CachedImage({ src, priority = false, onLoad, alt = "", loading, ...rest }: Props) {
  const { src: local, onLoaded } = useLocalSrc(src);
  if (!local) return null;
  // A picture already on the device is painted in the same frame as the page: no lazy start and no background decode, which is
  // what made photos and avatars blink in again on every page change. Pictures not seen yet keep the gentle lazy loading.
  const warm = !!src && localSync(src) != null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      src={local}
      alt={alt}
      loading={priority || warm ? "eager" : loading ?? "lazy"}
      decoding={warm ? "sync" : "async"}
      {...(priority ? { fetchPriority: "high" as const } : {})}
      onLoad={(e) => { onLoaded(); onLoad?.(e); }}
    />
  );
}
