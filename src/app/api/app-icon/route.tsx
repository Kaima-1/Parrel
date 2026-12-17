import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";

/**
 * The home screen icon: the full Parrel wordmark (not only the P) in white on the brand colour.
 * /api/app-icon?size=180 for iPhone, 192 and 512 for Android, and &maskable=1 for the Android shape that crops the edges (more room around the word).
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const size = Math.min(1024, Math.max(64, parseInt(url.searchParams.get("size") || "512", 10) || 512));
  const maskable = url.searchParams.get("maskable") === "1";

  let src = "";
  try {
    const res = await fetch(`${url.origin}/brand/parrel-wordmark-white.png`);
    if (res.ok) src = `data:image/png;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch { /* falls back to plain text below */ }

  // The word is wide, so it takes most of the width. Maskable icons keep it inside the central safe area.
  const wordWidth = Math.round(size * (maskable ? 0.62 : 0.76));

  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(145deg, #7a0a2e 0%, #5a001e 55%, #2a0010 100%)" }}>
        {src
          ? // eslint-disable-next-line @next/next/no-img-element
            <img src={src} width={wordWidth} alt="Parrel" style={{ objectFit: "contain" }} />
          : <div style={{ color: "#fff", fontSize: Math.round(size * 0.22), fontWeight: 800 }}>Parrel</div>}
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } },
  );
}
