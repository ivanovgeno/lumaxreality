import type { Listing } from "./listings";
import { CATEGORIES, OFFERS } from "./codebook";

const nf = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });

export function formatPrice(l: Pick<Listing, "price" | "currency" | "price_unit" | "price_hidden">): string {
  if (l.price_hidden || !l.price) return "Cena na vyžádání";
  const amount = l.currency === "EUR" ? `${nf.format(l.price)} €` : `${nf.format(l.price)} Kč`;
  return l.price_unit === "month" ? `${amount} / měsíc` : amount;
}

export const formatArea = (m2: number | null | undefined) => (m2 ? `${nf.format(Math.round(m2))} m²` : null);

export function mainArea(l: Listing): string | null {
  if (l.category === "land") return formatArea(l.area_plot);
  return formatArea(l.area_usable ?? l.area_built ?? l.area_plot);
}

export function place(l: Listing): string {
  const local = l.district && l.district !== l.city ? `${l.city} – ${l.district}` : l.city;
  return l.country === "EG" ? `${local}, Egypt` : local;
}

export function shortPlace(l: Listing): string {
  return l.district && l.country === "EG" ? l.district : l.city;
}

export function kindLabel(l: Listing): string {
  return `${OFFERS[l.offer]} · ${CATEGORIES[l.category]}`;
}

export const pluralOffers = (n: number) => (n === 1 ? "nabídka" : n >= 2 && n <= 4 ? "nabídky" : "nabídek");
