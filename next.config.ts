import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.ngrok-free.dev", "*.ngrok-free.app"],
  devIndicators: false, // This turns off the buggy dev bubble
  // Do not enable cacheComponents/partialPrefetching here: they hang on the Cloudflare Workers runtime.
  experimental: {
    // Pages already opened are reused while moving around the app, instead of being asked for again on every tap
    staleTimes: { dynamic: 86400, static: 86400 },
  },
};

export default nextConfig;
