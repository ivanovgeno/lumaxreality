import type { MetadataRoute } from "next";
import { findListings } from "@/lib/listings";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

const abs = (url: string) => new URL(url, siteUrl()).href;

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["/", "/nabidka", "/cesko", "/egypt", "/chci-prodat", "/jak-prodavame", "/sluzby", "/realizovano", "/o-nas"].map((p) => ({ url: abs(p) }));
  const listings = findListings({ statuses: ["active"] }).map((l) => ({
    url: abs(`/nemovitost/${l.slug}`),
    lastModified: l.updated_at,
    images: l.images.slice(0, 10).map((i) => abs(i.url)),
  }));
  return [...pages, ...listings];
}
