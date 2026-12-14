"use client";

import { useLocalSrc } from "@/lib/mediaCache";

type Props = React.ImgHTMLAttributes<HTMLImageElement> & { src?: string | null; priority?: boolean };

/** An <img> for a public upload: the service worker keeps a copy on the device, so a second look is drawn at once. */
export default function CachedImage({ src, priority = false, onLoad, alt = "", loading, ...rest }: Props) {
  const { src: local } = useLocalSrc(src);
  if (!local) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      src={local}
      alt={alt}
      // Remote pictures are asked for with CORS, so the service worker may read and keep the bytes; local links stay plain.
      crossOrigin={/^https?:\/\//i.test(local) ? "anonymous" : undefined}
      loading={priority ? "eager" : loading ?? "lazy"}
      decoding="async"
      {...(priority ? { fetchPriority: "high" as const } : {})}
      onLoad={onLoad}
    />
  );
}
