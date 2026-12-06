import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["@mastra/*", "ffmpeg-static"],
  // The renderer needs the FFmpeg binary and the caption font at runtime.
  outputFileTracingIncludes: {
    "/api/inngest": ["./node_modules/ffmpeg-static/ffmpeg", "./assets/fonts/**"],
  },
};

export default nextConfig;
