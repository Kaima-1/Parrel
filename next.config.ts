import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.ngrok-free.dev", "*.ngrok-free.app"],
  devIndicators: false, // This turns off the buggy dev bubble
  experimental: {
    // Pages already opened are reused for 5 minutes while moving around the app, instead of being asked for again on every tap
    staleTimes: { dynamic: 300, static: 300 },
  },
};

export default nextConfig;
