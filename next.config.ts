import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: [
    "**.monkeycode-ai.live",
    "**.run.app",
    "**.google.com",
    "localhost",
  ],
  images: {
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
