"use client";

import { useLocalSrc } from "@/lib/mediaCache";

type Props = React.ImgHTMLAttributes<HTMLImageElement> & { src?: string | null; priority?: boolean };

/** An <img> that is drawn at once from the device copy when there is one, and keeps a copy for next time. */
export default function CachedImage({ src, priority = false, onLoad, alt = "", loading, ...rest }: Props) {
  const { src: local, onLoaded } = useLocalSrc(src);
  if (!local) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      src={local}
      alt={alt}
      loading={priority ? "eager" : loading ?? "lazy"}
      decoding="async"
      {...(priority ? { fetchPriority: "high" as const } : {})}
      onLoad={(e) => { onLoaded(); onLoad?.(e); }}
    />
  );
}
