import type { Listing } from "./listings";

/** Coordinates that may leave the office. With the street hidden they are rounded to about half a kilometre,
    in the map, its link and every export alike. */
export function openCoords(l: Pick<Listing, "lat" | "lng" | "hide_street">): { lat: number; lng: number } | null {
  if (!l.lat || !l.lng) return null;
  return l.hide_street ? { lat: Number(l.lat.toFixed(2)), lng: Number(l.lng.toFixed(2)) } : { lat: l.lat, lng: l.lng };
}
