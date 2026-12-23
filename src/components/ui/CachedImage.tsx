"use client";

import { useState } from "react";
import { useLocalSrc } from "@/lib/mediaCache";

type Props = React.ImgHTMLAttributes<HTMLImageElement> & { src?: string | null; priority?: boolean };

// The upload host may not send CORS headers yet. The first picture that fails for that reason switches the rest of this
// visit to plain requests: they still draw, they just cannot be read and saved by the service worker.
let corsBlocked = false;

/** An <img> for a public upload: the service worker keeps a copy on the device, so a second look is drawn at once. */
export default function CachedImage({ src, priority = false, onLoad, onError, alt = "", loading, ...rest }: Props) {
  const { src: local } = useLocalSrc(src);
  const [plain, setPlain] = useState(corsBlocked);
  if (!local) return null;
  const remote = /^https?:\/\//i.test(local);
  const cors = remote && !plain;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      // A changed key remounts the element, which makes the browser retry the same link without CORS
      key={cors ? "cors" : "plain"}
      src={local}
      alt={alt}
      // Remote pictures are asked for with CORS, so the service worker may read and keep the bytes; local links stay plain.
      crossOrigin={cors ? "anonymous" : undefined}
      loading={priority ? "eager" : loading ?? "lazy"}
      decoding="async"
      {...(priority ? { fetchPriority: "high" as const } : {})}
      onLoad={onLoad}
      onError={(e) => {
        if (cors) { corsBlocked = true; setPlain(true); }
        onError?.(e);
      }}
    />
  );
}
