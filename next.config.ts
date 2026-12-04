import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.OUTPOST_DOCKER_BUILD === "1" ? "standalone" : undefined,
  // Clerk serves user avatars from here (shown on the workspace board cards).
  images: {
    remotePatterns: [{ protocol: "https", hostname: "img.clerk.com" }],
  },
};

export default nextConfig;
