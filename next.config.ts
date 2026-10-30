import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.ngrok-free.dev", "*.ngrok-free.app"],
  devIndicators: false, // This turns off the buggy dev bubble
};

export default nextConfig;