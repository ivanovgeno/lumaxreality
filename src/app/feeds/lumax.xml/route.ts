import { findListings } from "@/lib/listings";
import { universalFeed } from "@/lib/portals/feeds";

export const dynamic = "force-dynamic";

export function GET() {
  const listings = findListings({ statuses: ["active", "reserved"] }).filter((l) => l.portals.includes("feed"));
  return new Response(universalFeed(listings), {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=900" },
  });
}
