import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Export the app as a static site (replaces `next export` in newer Next.js)
  // Only use this if your app is fully static / client-side. If you rely on
  // Server Components, API routes or other server-only features, prefer the
  // Cloud Run deployment path.
  output: "export",
};

export default nextConfig;
