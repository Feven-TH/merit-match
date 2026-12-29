import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep browser tests separate from an already-running development server.
  distDir: process.env.MERIT_TEST_DIST_DIR || ".next",
  devIndicators: process.env.MERIT_TEST_DIST_DIR ? false : undefined,
  outputFileTracingRoot: process.cwd(),
  async rewrites() {
    const backend = (process.env.BACKEND_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
    return [{ source: "/api/backend/:path*", destination: `${backend}/:path*` }];
  },
  experimental: { agentFeedback: true },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: { root: process.cwd() },
};
export default nextConfig;
