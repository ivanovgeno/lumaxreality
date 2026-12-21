import type { MapSpot } from "@/lib/geocode";
import { IconExternal } from "./icons";

/* OpenStreetMap without a key or cookies, toned to the dark site. The map is centred on the spot,
   so our own pin (exact address) or area ring (street hidden or unknown) sits in the middle. */

/** Just the map picture with our pin; also used for the office on the contact page. */
export function MapFrame({ spot, place, close = false }: { spot: MapSpot; place: string; close?: boolean }) {
  const dx = close ? 0.0035 : spot.exact ? 0.012 : 0.045; // close: street names stay readable at any width
  const dy = close ? 0.0025 : dx * 0.55;
  const bbox = [spot.lng - dx, spot.lat - dy, spot.lng + dx, spot.lat + dy].map((n) => n.toFixed(5)).join(",");
  return (
    <div className="loc-map" data-exact={spot.exact ? "true" : "false"}>
      <iframe
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik`}
        title={`Mapa: ${place}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        tabIndex={-1}
      />
      <span className="loc-mark" aria-hidden="true" />
    </div>
  );
}

export function LocationMap({ spot, place, country }: { spot: MapSpot; place: string; country: "CZ" | "EG" }) {
  const open =
    country === "CZ"
      ? `https://mapy.cz/zakladni?x=${spot.lng.toFixed(5)}&y=${spot.lat.toFixed(5)}&z=${spot.exact ? 16 : 14}`
      : `https://www.google.com/maps/search/?api=1&query=${spot.lat.toFixed(5)},${spot.lng.toFixed(5)}`;
  return (
    <section id="mapa" className="media-sec" aria-labelledby="map-h">
      <h2 id="map-h">Lokalita</h2>
      <MapFrame spot={spot} place={place} />
      <p className="loc-note">
        <span>{spot.exact ? place : `${place}. Přesnou adresu sdělí makléř.`}</span>
        <a href={open} target="_blank" rel="noopener">
          {country === "CZ" ? "Otevřít na Mapy.cz" : "Otevřít v Google Maps"} <IconExternal />
        </a>
      </p>
    </section>
  );
}
