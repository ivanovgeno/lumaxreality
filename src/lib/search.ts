import type { ListingFilter } from "./listings";
import { CATEGORIES, type Category, type Country } from "./codebook";
import { isRegion } from "./regions";

export type RawParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

/** URL → listing filter. place = "CZ" | "EG" | "CZ:Královéhradecký kraj" | "CZ:Jaroměř" | "EG:Sahl Hasheesh"; price = "CZK:4000000". */
export function parseSearch(sp: RawParams) {
  const offer = one(sp.offer) === "rent" ? "rent" : one(sp.offer) === "sale" ? "sale" : undefined;
  const category = one(sp.category) && one(sp.category)! in CATEGORIES ? (one(sp.category) as Category) : undefined;
  let country = one(sp.country) === "CZ" || one(sp.country) === "EG" ? (one(sp.country) as Country) : undefined;
  let city: string | undefined;
  let region: string | undefined;
  const place = one(sp.place);
  if (place) {
    const [c, ...rest] = place.split(":");
    if (c === "CZ" || c === "EG") country = c;
    const name = rest.join(":");
    if (c === "CZ" && isRegion(name)) region = name;
    else if (name) city = name;
  }
  let priceMax: number | undefined;
  let priceMin: number | undefined;
  let priceCurrency: "CZK" | "EUR" | undefined;
  const price = one(sp.price);
  if (price) {
    const [cur, n = ""] = price.split(":");
    const over = n.endsWith("+"); // "EUR:400000+" = above 400 000 €
    const v = Number(over ? n.slice(0, -1) : n);
    if (Number.isFinite(v) && v > 0) {
      if (over) priceMin = v;
      else priceMax = v;
      priceCurrency = cur === "EUR" ? "EUR" : "CZK";
      if (!country) country = cur === "EUR" ? "EG" : "CZ";
    }
  }
  const sortRaw = one(sp.sort);
  const sort = sortRaw === "price_asc" || sortRaw === "price_desc" ? sortRaw : "new";
  const q = one(sp.q)?.slice(0, 80);
  // availability: everything on offer, only free, or only reserved
  const dostupnost = one(sp.dostupnost) === "volne" || one(sp.dostupnost) === "rezervovane" ? one(sp.dostupnost) : undefined;
  const statuses: ListingFilter["statuses"] = dostupnost === "volne" ? ["active"] : dostupnost === "rezervovane" ? ["reserved"] : undefined;
  const filter: ListingFilter = { offer, category, country, city, region, priceMax, priceMin, priceCurrency, sort, q, statuses };
  return { filter, values: { offer, category, place, price, sort, country, q, dostupnost } };
}

/** The search in words for the statistics ("prodej, house, Jaroměř, CZK:4000000"); null when nothing was chosen. */
export function searchTerm(v: { offer?: string; category?: string; place?: string; price?: string; q?: string }): string | null {
  return [v.offer === "rent" ? "pronájem" : v.offer ? "prodej" : null, v.category, v.place?.split(":").pop(), v.price, v.q].filter(Boolean).join(", ") || null;
}

export function withParams(base: Record<string, string | undefined>, patch: Record<string, string | undefined>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...patch })) if (v) u.set(k, v);
  const s = u.toString();
  return s ? `?${s}` : "";
}
