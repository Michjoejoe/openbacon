import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The design system lives outside web/, so the root is the repo.
  turbopack: { root: path.join(__dirname, "..") },
  outputFileTracingRoot: path.join(__dirname, ".."),
  // Keep the dev-only Next.js button clear of the sidebar footer.
  devIndicators: { position: "bottom-right" },
  poweredByHeader: false,
  async headers() {
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // The voice interview needs the microphone on our own pages; nothing else does.
      { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
      // Nothing in the app is for search engines (see app/robots.ts).
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      // A base policy that can't break Next's inline scripts: no plugins, no foreign <base>,
      // and no one may frame the app (clickjacking).
      { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
    ];
    // Links whose key is in the URL: never pass the URL on to other sites.
    const noReferrer = [{ key: "Referrer-Policy", value: "no-referrer" }];
    // The mascot drawings rarely change: cache them for a day, refresh quietly for a week.
    const art = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [
      { source: "/:path*", headers: security },
      { source: "/i/:path*", headers: noReferrer },
      { source: "/p/:path*", headers: noReferrer },
      { source: "/share/:path*", headers: noReferrer },
      { source: "/invite/:path*", headers: noReferrer },
      { source: "/mascot/:path*", headers: art },
      { source: "/scenes/:path*", headers: art },
    ];
  },
};

export default nextConfig;
