import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["@mastra/*", "@remotion/renderer", "@remotion/vercel", "@vercel/sandbox"],
  // The Inngest video job copies the Remotion bundle into the render sandbox.
  outputFileTracingIncludes: {
    "/api/inngest": ["./remotion-build/**"],
  },
  // Rendering happens in Vercel Sandbox in production; the local renderer's
  // native binaries must not be bundled into the function.
  outputFileTracingExcludes: {
    "/api/inngest": ["./node_modules/@remotion/compositor-*/**", "./node_modules/@remotion/renderer/**"],
  },
};

export default nextConfig;
