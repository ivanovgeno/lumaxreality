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

/** A crown price told in euros, only as a guide: "≈ 81 000 €" / compact "≈ 81 tis. €". */
export function approxEur(
  l: Pick<Listing, "price" | "currency" | "price_unit" | "price_hidden">,
  rate: number | null,
  compact = false,
): string | null {
  if (l.currency !== "CZK" || l.price_hidden || !l.price || !rate) return null;
  const eur = l.price / rate;
  let s: string;
  if (compact && eur >= 1_000_000) s = `${new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 }).format(eur / 1_000_000)} mil. €`;
  else if (compact && eur >= 10_000 && l.price_unit !== "month") s = `${nf.format(Math.round(eur / 1000))} tis. €`;
  else s = `${nf.format(Math.round(eur / (eur >= 10_000 ? 100 : 10)) * (eur >= 10_000 ? 100 : 10))} €`;
  return `≈ ${s}${l.price_unit === "month" ? " / měsíc" : ""}`;
}

/**
 * The guide in the other currency, both ways, exactly as the broker entered the price:
 * euro prices get crowns everywhere; crown prices get euros on Egyptian listings (Czech buyers need no euros at home).
 */
export function priceGuide(
  l: Pick<Listing, "price" | "currency" | "price_unit" | "price_hidden" | "country">,
  rate: number | null,
  compact = false,
): { approx: string | null; pay: string } | null {
  if (l.price_hidden || !l.price) return null;
  if (l.currency === "EUR") return { approx: approxCzk(l, rate, compact), pay: "Platba v eurech" };
  if (l.country === "EG") return { approx: approxEur(l, rate, compact), pay: "Platba v korunách" };
  return null;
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

const prague = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
/** A time kept by the database (UTC) as people in the office read it. */
export const pragueTime = (at: string) => {
  const t = new Date(at.replace(" ", "T") + (/Z|[+-]\d\d:?\d\d$/.test(at) ? "" : "Z"));
  return Number.isNaN(t.getTime()) ? at : prague.format(t);
};
