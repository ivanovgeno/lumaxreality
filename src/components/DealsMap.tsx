"use client";

import { useEffect, useRef } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";

export type DealPin = { id: number; lat: number; lng: number; title: string; rent: boolean; img: string | null };

const JOIN_PX = 38; // pins closer than this on the screen share one with a number

/* Realised deals on a map. Pins come from the listings marked as realised, so a new deal shows up by itself. */
export function DealsMap({ pins }: { pins: DealPin[] }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: LeafletMap | null = null;
    let gone = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (gone || !box.current) return;
      map = L.map(box.current, { scrollWheelZoom: false, zoomControl: false, maxZoom: 15, minZoom: 4 });
      L.control.zoom({ zoomInTitle: "Přiblížit", zoomOutTitle: "Oddálit" }).addTo(map);
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      }).addTo(map);
      const layer: LayerGroup = L.layerGroup().addTo(map);
      const m = map;

      const card = (p: DealPin) => {
        const el = document.createElement("div");
        el.className = "deal-pop";
        if (p.img) {
          const img = document.createElement("img");
          img.src = p.img;
          img.alt = "";
          el.append(img);
        }
        const text = document.createElement("div");
        const kind = document.createElement("strong");
        kind.textContent = p.rent ? "Pronajato" : "Prodáno";
        text.append(kind, p.title);
        el.append(text);
        return el;
      };

      const draw = () => {
        layer.clearLayers();
        const groups: { at: { x: number; y: number }; pins: DealPin[] }[] = [];
        for (const p of pins) {
          const at = m.latLngToLayerPoint([p.lat, p.lng]);
          const g = groups.find((o) => Math.hypot(o.at.x - at.x, o.at.y - at.y) < JOIN_PX);
          if (g) g.pins.push(p);
          else groups.push({ at, pins: [p] });
        }
        for (const g of groups) {
          const n = g.pins.length;
          const rent = g.pins.every((p) => p.rent);
          const label = n > 1 ? `${n} ${n < 5 ? "obchody" : "obchodů"} v okolí` : `${rent ? "Pronajato" : "Prodáno"}: ${g.pins[0].title}`;
          const marker = L.marker([g.pins[0].lat, g.pins[0].lng], {
            title: label,
            alt: label,
            icon: L.divIcon({
              className: "deal-pin",
              html: `<svg viewBox="0 0 30 40" aria-hidden="true" data-rent="${n === 1 && rent}"><path d="M15 1C7.3 1 1 7.2 1 14.9 1 25.4 15 39 15 39s14-13.6 14-24.1C29 7.2 22.7 1 15 1z"/>${n > 1 ? "" : '<circle cx="15" cy="15" r="5"/>'}</svg>${n > 1 ? `<b>${n}</b>` : ""}`,
              iconSize: [30, 40],
              iconAnchor: [15, 39],
              popupAnchor: [0, -36],
            }),
          });
          const list = document.createElement("div");
          list.className = "deal-list";
          list.append(...g.pins.map(card));
          marker.bindPopup(list, { maxWidth: 280, minWidth: 220, maxHeight: 260 }).addTo(layer);
        }
      };
      m.on("zoomend", draw);
      m.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [48, 48], maxZoom: 12 });
      draw();
    })();
    return () => {
      gone = true;
      map?.remove();
    };
  }, [pins]);
  const sold = pins.filter((p) => !p.rent).length;
  return (
    <div className="deals">
      <div className="deals-map" ref={box} role="region" aria-label="Mapa realizovaných obchodů" />
      <p className="loc-note">
        <span className="deals-key tnum">
          <span data-kind="sold">Prodáno {sold}</span>
          <span data-kind="rent">Pronajato {pins.length - sold}</span>
        </span>
        <span>Poloha je přibližná, adresy klientů nezveřejňujeme.</span>
      </p>
    </div>
  );
}
