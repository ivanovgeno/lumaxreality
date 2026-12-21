import { findListings } from "@/lib/listings";
import { propertyFinderFeed } from "@/lib/portals/feeds";

export const dynamic = "force-dynamic";

export function GET() {
  const listings = findListings({ country: "EG", statuses: ["active", "reserved"] }).filter((l) =>
    l.portals.includes("propertyfinder"),
  );
  return new Response(propertyFinderFeed(listings), {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=900" },
  });
}
