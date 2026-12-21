import type { Listing } from "./listings";
import { CATEGORIES, OFFERS } from "./codebook";

const nf = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });

export function formatPrice(l: Pick<Listing, "price" | "currency" | "price_unit" | "price_hidden">): string {
  if (l.price_hidden || !l.price) return "Cena na vyžádání";
  const amount = l.currency === "EUR" ? `${nf.format(l.price)} €` : `${nf.format(l.price)} Kč`;
  return l.price_unit === "month" ? `${amount} / měsíc` : amount;
}

/**
 * A euro price told in crowns, only as a guide: "≈ 6,1 mil. Kč" (compact, for cards) or "≈ 6 080 000 Kč".
 * null when the price is not in euros, is hidden, or there is no rate today.
 */
export function approxCzk(
  l: Pick<Listing, "price" | "currency" | "price_unit" | "price_hidden">,
  rate: number | null,
  compact = false,
): string | null {
  if (l.currency !== "EUR" || l.price_hidden || !l.price || !rate) return null;
  const czk = l.price * rate;
  let s: string;
  if (compact && czk >= 1_000_000) s = `${new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 }).format(czk / 1_000_000)} mil. Kč`;
  else if (compact && czk >= 10_000 && l.price_unit !== "month") s = `${nf.format(Math.round(czk / 1000))} tis. Kč`;
  else s = `${nf.format(Math.round(czk / (czk >= 100_000 ? 10_000 : 100)) * (czk >= 100_000 ? 10_000 : 100))} Kč`;
  return `≈ ${s}${l.price_unit === "month" ? " / měsíc" : ""}`;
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
