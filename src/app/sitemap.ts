import type { MetadataRoute } from "next";
import { findListings } from "@/lib/listings";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const site = process.env.PUBLIC_SITE_URL ?? "https://www.lumaxreality.cz";
  const pages = ["", "/nabidka", "/egypt", "/chci-prodat", "/jak-prodavame", "/sluzby", "/realizovano", "/kontakt"].map((p) => ({ url: site + p }));
  const listings = findListings().map((l) => ({ url: `${site}/nemovitost/${l.slug}`, lastModified: l.updated_at }));
  return [...pages, ...listings];
}
