import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The design system lives outside web/, so the root is the repo.
  turbopack: { root: path.join(__dirname, "..") },
  outputFileTracingRoot: path.join(__dirname, ".."),
  // Keep the dev-only Next.js button clear of the sidebar footer.
  devIndicators: { position: "bottom-right" },
};

export default nextConfig;
