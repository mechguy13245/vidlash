import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/studio", destination: "/", permanent: true }];
  },
  async headers() {
    return ["/api/:path*", "/auth/:path*", "/account/:path*", "/login", "/signup", "/error"].map(source => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }));
  },
  turbopack: { root: process.cwd() },
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["@mastra/*", "@remotion/renderer", "@remotion/vercel", "@vercel/sandbox"],
  // The Inngest video job copies the Remotion bundle into the render sandbox.
  outputFileTracingIncludes: {
    "/api/*": ["./scripts/lesson-model.py"],
    "/api/inngest": ["./remotion-build/**"],
  },
  // Rendering happens in Vercel Sandbox in production; the local renderer's
  // native binaries must not be bundled into the function.
  outputFileTracingExcludes: {
    "/*": ["./.vidlash/**/*", "./.env", "./.env.*"],
    "/api/inngest": ["./node_modules/@remotion/compositor-*/**", "./node_modules/@remotion/renderer/**"],
  },
};

export default nextConfig;
