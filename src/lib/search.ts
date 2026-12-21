import type { ListingFilter } from "./listings";
import { CATEGORIES, type Category, type Country } from "./codebook";

export type RawParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

/** URL → listing filter. place = "CZ" | "EG" | "CZ:Jaroměř"; price = "CZK:4000000". */
export function parseSearch(sp: RawParams) {
  const offer = one(sp.offer) === "rent" ? "rent" : one(sp.offer) === "sale" ? "sale" : undefined;
  const category = one(sp.category) && one(sp.category)! in CATEGORIES ? (one(sp.category) as Category) : undefined;
  let country = one(sp.country) === "CZ" || one(sp.country) === "EG" ? (one(sp.country) as Country) : undefined;
  let city: string | undefined;
  const place = one(sp.place);
  if (place) {
    const [c, ...rest] = place.split(":");
    if (c === "CZ" || c === "EG") country = c;
    if (rest.length) city = rest.join(":");
  }
  let priceMax: number | undefined;
  const price = one(sp.price);
  if (price) {
    const [cur, n] = price.split(":");
    const v = Number(n);
    if (Number.isFinite(v) && v > 0) {
      priceMax = v;
      if (!country) country = cur === "EUR" ? "EG" : "CZ";
    }
  }
  const sortRaw = one(sp.sort);
  const sort = sortRaw === "price_asc" || sortRaw === "price_desc" ? sortRaw : "new";
  const q = one(sp.q)?.slice(0, 80);
  // availability: everything on offer, only free, or only reserved
  const dostupnost = one(sp.dostupnost) === "volne" || one(sp.dostupnost) === "rezervovane" ? one(sp.dostupnost) : undefined;
  const statuses: ListingFilter["statuses"] = dostupnost === "volne" ? ["active"] : dostupnost === "rezervovane" ? ["reserved"] : undefined;
  const filter: ListingFilter = { offer, category, country, city, priceMax, sort, q, statuses };
  return { filter, values: { offer, category, place, price, sort, country, q, dostupnost } };
}

export function withParams(base: Record<string, string | undefined>, patch: Record<string, string | undefined>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...patch })) if (v) u.set(k, v);
  const s = u.toString();
  return s ? `?${s}` : "";
}
