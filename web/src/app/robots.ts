import type { MetadataRoute } from "next";

// The app is behind a login, and interview, programme and share links carry their own key in
// the URL. None of it belongs in a search engine; the landing page is the public face.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
