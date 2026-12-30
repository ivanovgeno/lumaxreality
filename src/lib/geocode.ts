import "server-only";
import { db } from "./db";
import type { Listing } from "./listings";

/* Map position of a listing. Coordinates the broker entered win; otherwise the place name is looked up
   once in OpenStreetMap Nominatim and cached (their policy: identify the app, at most one request a second, cache results).
   Only the public place name is sent: street, district, city, country. */

const COUNTRY = { CZ: "Česko", EG: "Egypt" } as const;
const RETRY_FAILED_AFTER_DAYS = 7;

export type MapSpot = { lat: number; lng: number; exact: boolean };

let lastCall = 0;

async function lookup(q: string): Promise<{ lat: number; lng: number } | null> {
  const cached = db().prepare("SELECT lat, lng, at FROM geocode_cache WHERE q = ?").get(q) as
    | { lat: number | null; lng: number | null; at: string }
    | undefined;
  if (cached) {
    if (cached.lat !== null && cached.lng !== null) return { lat: cached.lat, lng: cached.lng };
    if (Date.now() - Date.parse(cached.at + "Z") < RETRY_FAILED_AFTER_DAYS * 864e5) return null;
  }
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  let hit: { lat: number; lng: number } | null = null;
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`, {
      headers: { "User-Agent": "LumaxRealityWeb/1.0 (+https://www.lumaxreality.cz)", "Accept-Language": "cs" },
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const [first] = (await res.json()) as { lat: string; lon: string }[];
      if (first) hit = { lat: Number(first.lat), lng: Number(first.lon) };
    }
  } catch {
    return null; // network trouble: do not cache, try again on the next view
  }
  db()
    .prepare("INSERT INTO geocode_cache (q, lat, lng, at) VALUES (?, ?, ?, datetime('now')) ON CONFLICT(q) DO UPDATE SET lat = excluded.lat, lng = excluded.lng, at = excluded.at")
    .run(q, hit?.lat ?? null, hit?.lng ?? null);
  return hit;
}

/** Position of a full address; null when the map does not know it. */
export const addressSpot = (street: string, city: string) => lookup(`${street}, ${city}, Česko`);

export async function mapSpot(l: Listing): Promise<MapSpot | null> {
  if (l.lat && l.lng) return { lat: l.lat, lng: l.lng, exact: !l.hide_street };
  const country = COUNTRY[l.country];
  const street = l.street && !l.hide_street ? l.street : null;
  if (street) {
    const s = await lookup([street, l.city, country].join(", "));
    if (s) return { ...s, exact: true };
  }
  for (const q of [[l.district, l.city, country], [l.city, country]]) {
    if (!q[0]) continue;
    const s = await lookup(q.filter(Boolean).join(", "));
    if (s) return { ...s, exact: false };
  }
  return null;
}
