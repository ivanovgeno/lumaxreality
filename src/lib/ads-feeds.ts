import "server-only";
import { findListings, type Listing } from "./listings";
import { mainArea } from "./format";
import { mapSpot } from "./geocode";
import { regionOf } from "./regions";
import type { ListingInfo } from "./tracking";

/* Ad catalogues for dynamic retargeting: the visitor sees in the ad the very properties they looked at.
   /feeds/meta-nemovitosti.xml     — Meta "home listings" catalogue
   /feeds/google-remarketing.csv   — Google Ads business data, real estate template
   The ID is the listing number, the same one the pages send with every view (src/lib/track.ts). */

const site = () => (process.env.PUBLIC_SITE_URL ?? "https://www.lumaxreality.cz").replace(/\/$/, "");
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const link = (l: Listing) => `${site()}/nemovitost/${l.slug}`;
/** Neither service takes WebP, so the photos go out as JPG. */
const photo = (id: number) => `${site()}/feeds/foto/${id}`;
const region = (l: Listing) => (l.country === "EG" ? "Red Sea" : (regionOf(l) ?? ""));

export function listingInfo(l: Listing): ListingInfo {
  return {
    id: l.number,
    name: l.title,
    price: l.price_hidden ? null : l.price,
    currency: l.currency,
    offer: l.offer,
    category: l.category,
    city: l.city,
    region: region(l),
    country: l.country,
  };
}

/** Free listings with a public price and a photo; the services refuse the rest. */
export const advertised = () => findListings({ statuses: ["active"] }).filter((l) => l.price && !l.price_hidden && l.images.length);

const META_TYPE = { flat: "apartment", house: "house", land: "land", commercial: "other", recreation: "house", other: "other" } as const;

export async function metaFeed(): Promise<string> {
  const items: string[] = [];
  const until = Date.now() + 25_000; // places not looked up yet take a second each; the rest comes with the next download
  for (const l of advertised()) {
    const spot = l.lat && l.lng ? { lat: l.lat, lng: l.lng } : Date.now() < until ? await mapSpot(l) : null;
    if (!spot) continue; // Meta requires a position
    const street = l.street && !l.hide_street ? l.street : l.district || l.city;
    items.push(`  <listing>
    <home_listing_id>${esc(l.number)}</home_listing_id>
    <name>${esc(l.title)}</name>
    <availability>${l.offer === "rent" ? "for_rent" : "for_sale"}</availability>
    <description>${esc(l.description.slice(0, 4900))}</description>
    <address format="simple">
      <component name="addr1">${esc(street)}</component>
      <component name="city">${esc(l.city)}</component>
      <component name="region">${esc(region(l) || l.city)}</component>
      <component name="country">${l.country === "EG" ? "Egypt" : "Czech Republic"}</component>
    </address>
    <latitude>${spot.lat.toFixed(l.hide_street ? 3 : 5)}</latitude>
    <longitude>${spot.lng.toFixed(l.hide_street ? 3 : 5)}</longitude>
    <neighborhood>${esc(l.district || l.city)}</neighborhood>
${l.images
  .slice(0, 8)
  .map((i) => `    <image><url>${esc(photo(i.id))}</url></image>`)
  .join("\n")}
    <listing_type>${l.offer === "rent" ? "for_rent_by_agent" : "for_sale_by_agent"}</listing_type>
    <price>${l.price} ${l.currency}</price>
    <property_type>${META_TYPE[l.category]}</property_type>
    <url>${esc(link(l))}</url>${l.year_built ? `\n    <year_built>${l.year_built}</year_built>` : ""}
  </listing>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<listings>
  <title>LUMAX Reality</title>
  <link rel="self" href="${esc(site())}"/>
${items.join("\n")}
</listings>
`;
}

/** Google allows 25 characters in the texts: cut at a word, never in the middle. */
function short(s: string, n = 25): string {
  if (s.length <= n) return s;
  const c = s.slice(0, n + 1);
  return (c.includes(" ") ? c.slice(0, c.lastIndexOf(" ")) : c.slice(0, n)).replace(/(\s(nad|pod|u|v|ve|na|a|s|z))?[\s,–-]*$/, "");
}

const G_TYPE = { flat: "Byt", house: "Dům", land: "Pozemek", commercial: "Komerční", recreation: "Rekreace", other: "Ostatní" } as const;

/** "Byt 3+kk, Jaroměř"; without the layout when both would not fit. */
function adName(l: Listing): string {
  const type = l.country === "EG" && l.category === "flat" ? "Apartmán" : G_TYPE[l.category];
  const where = l.country === "EG" ? l.district || l.city : l.city;
  const full = /^\d\+/.test(l.disposition ?? "") ? `${type} ${l.disposition}, ${where}` : "";
  return full && full.length <= 25 ? full : short(`${type}, ${where}`);
}

export function googleFeed(): string {
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const head = ["Listing ID", "Listing name", "Final URL", "Image URL", "City name", "Description", "Price", "Property type", "Listing type"];
  const rows = advertised().map((l) => [
    l.number,
    adName(l),
    link(l),
    photo(l.images[0].id),
    short(l.city),
    short([l.offer === "rent" ? "Pronájem" : "Prodej", mainArea(l)].filter(Boolean).join(", ")),
    `${l.price} ${l.currency}`,
    G_TYPE[l.category],
    l.offer === "rent" ? "Pronájem" : "Prodej",
  ]);
  return [head, ...rows].map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
}
