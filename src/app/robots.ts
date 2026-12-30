import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic"; // SITE_NOINDEX is read when served, not frozen at build time

// they only draw the preview of a shared link and feed no search
const PREVIEW_BOTS = ["facebookexternalhit", "WhatsApp", "Twitterbot", "LinkedInBot", "Slackbot", "TelegramBot", "Discordbot"];

export default function robots(): MetadataRoute.Robots {
  // a test copy (SITE_NOINDEX=1) must never compete with the real lumaxreality.cz in search
  if (process.env.SITE_NOINDEX === "1")
    return {
      rules: [
        { userAgent: PREVIEW_BOTS, allow: "/", disallow: "/admin" },
        { userAgent: "*", disallow: "/" },
      ],
    };
  return { rules: { userAgent: "*", allow: "/", disallow: "/admin" }, sitemap: `${siteUrl()}/sitemap.xml` };
}
