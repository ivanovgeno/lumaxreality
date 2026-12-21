import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic"; // SITE_NOINDEX is read when served, not frozen at build time

export default function robots(): MetadataRoute.Robots {
  // a test copy (SITE_NOINDEX=1) must never compete with the real lumaxreality.cz in search
  if (process.env.SITE_NOINDEX === "1") return { rules: { userAgent: "*", disallow: "/" } };
  const site = process.env.PUBLIC_SITE_URL ?? "https://www.lumaxreality.cz";
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin"] }, sitemap: `${site}/sitemap.xml` };
}
