import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.ngrok-free.dev", "*.ngrok-free.app"],
  devIndicators: false, // This turns off the buggy dev bubble
  // Keeps recently opened pages mounted (DOM, scroll and images) so going back does not show a skeleton or reload pictures
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Pages already opened are reused while moving around the app, instead of being asked for again on every tap
    staleTimes: { dynamic: 86400, static: 86400 },
  },
};

export default nextConfig;
