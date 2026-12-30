import "server-only";
import fs from "node:fs";
import path from "node:path";
import { db } from "./db";
import type { Category, Country, Feature, Offer, PortalKey, Status } from "./codebook";
import { regionOf } from "./regions";

export type Listing = {
  id: number;
  number: string;
  slug: string;
  status: Status;
  offer: Offer;
  category: Category;
  subtype: string | null;
  country: Country;
  region: string | null;
  city: string;
  district: string | null;
  street: string | null;
  hide_street: number;
  lat: number | null;
  lng: number | null;
  price: number | null;
  currency: "CZK" | "EUR";
  price_unit: "total" | "month";
  price_note: string | null;
  price_hidden: number;
  title: string;
  description: string;
  title_en: string | null;
  description_en: string | null;
  area_usable: number | null;
  area_plot: number | null;
  area_built: number | null;
  disposition: string | null;
  floor: number | null;
  floors_total: number | null;
  condition: string | null;
  construction: string | null;
  ownership: string | null;
  energy_class: string | null;
  furnished: string | null;
  features: Feature[];
  year_built: number | null;
  video_url: string | null;
  tour_url: string | null;
  featured: number;
  /** Egypt: sold directly by a Czech owner (a label on the card and the detail) */
  cz_seller: number;
  /** lumax = edited in this admin; poski = kept in Poski REAL, public fields overwritten by each import */
  source: "lumax" | "poski";
  /** id_nabidka in Poski REAL, when the listing came from there */
  poski_id: string | null;
  broker_id: number | null;
  broker_name: string;
  broker_phone: string;
  broker_email: string;
  portals: PortalKey[];
  created_at: string;
  updated_at: string;
  published_at: string | null;
  closed_at: string | null;
  images: ListingImage[]; // photos, in order; the first is the main photo
  plans: ListingImage[]; // floor plans (images or PDF)
  video_file: string | null;
  video_orientation: "landscape" | "portrait";
};

export type ListingImage = { id: number; listing_id: number; url: string; alt: string | null; position: number; kind: "photo" | "plan" };

type Row = Omit<Listing, "features" | "portals" | "images" | "plans"> & { features: string; portals: string };

function hydrate(row: Row, withImages = true): Listing {
  const l = { ...row, features: JSON.parse(row.features || "[]"), portals: JSON.parse(row.portals || "[]") } as Listing;
  l.images = withImages ? imagesOf(row.id) : [];
  l.plans = withImages ? imagesOf(row.id, "plan") : [];
  return l;
}

export function imagesOf(listingId: number, kind: "photo" | "plan" = "photo"): ListingImage[] {
  return db()
    .prepare("SELECT * FROM images WHERE listing_id = ? AND kind = ? ORDER BY position, id")
    .all(listingId, kind)
    .map((r) => ({ ...r })) as unknown as ListingImage[];
}

export type ListingFilter = {
  country?: Country;
  offer?: Offer;
  category?: Category;
  city?: string;
  /** a Czech region by its full name ("Královéhradecký kraj") */
  region?: string;
  priceMax?: number;
  priceMin?: number;
  /** the currency the price limits are in */
  priceCurrency?: "CZK" | "EUR";
  /** CZK per 1 EUR: listings priced in the other currency are converted for the limits; without it they are left out */
  eurRate?: number | null;
  q?: string;
  statuses?: Status[];
  featured?: boolean;
  brokerId?: number;
  sort?: "new" | "price_asc" | "price_desc";
  limit?: number;
};

const PUBLIC: Status[] = ["active", "reserved"];

export function findListings(f: ListingFilter = {}): Listing[] {
  ensureSeeded();
  const where: string[] = [];
  const args: (string | number)[] = [];
  const statuses = f.statuses ?? PUBLIC;
  where.push(`status IN (${statuses.map(() => "?").join(",")})`);
  args.push(...statuses);
  if (f.country) (where.push("country = ?"), args.push(f.country));
  if (f.offer) (where.push("offer = ?"), args.push(f.offer));
  if (f.category) (where.push("category = ?"), args.push(f.category));
  if (f.city) (where.push("(city = ? OR district = ?)"), args.push(f.city, f.city));
  if (f.featured) where.push("featured = 1");
  if (f.brokerId) (where.push("broker_id = ?"), args.push(f.brokerId));
  if ((f.priceMax || f.priceMin) && f.priceCurrency) {
    // the price told in the filter's currency, whichever currency the broker entered
    let expr = "price";
    const exprArgs: (string | number)[] = [];
    if (f.eurRate) {
      expr = `(CASE WHEN currency = ? THEN price ELSE price ${f.priceCurrency === "EUR" ? "/" : "*"} ? END)`;
      exprArgs.push(f.priceCurrency, f.eurRate);
    } else {
      where.push("currency = ?");
      args.push(f.priceCurrency);
    }
    if (f.priceMax) (where.push(`(price IS NULL OR ${expr} <= ?)`), args.push(...exprArgs, f.priceMax));
    if (f.priceMin) (where.push(`${expr} >= ?`), args.push(...exprArgs, f.priceMin));
  } else if (f.priceMax) (where.push("(price IS NULL OR price <= ?)"), args.push(f.priceMax));
  if (f.q) {
    where.push("(title LIKE ? OR city LIKE ? OR district LIKE ? OR number LIKE ?)");
    const q = `%${f.q}%`;
    args.push(q, q, q, q);
  }
  const onlySold = statuses.length === 1 && statuses[0] === "sold";
  const order =
    onlySold ? "COALESCE(closed_at, published_at, created_at) DESC, number DESC" :
    f.sort === "price_asc" ? "price IS NULL, price ASC" :
    f.sort === "price_desc" ? "price IS NULL, price DESC" :
    "COALESCE(published_at, created_at) DESC, number DESC";
  const sql = `SELECT * FROM listings WHERE ${where.join(" AND ")} ORDER BY ${order}${f.limit && !f.region ? ` LIMIT ${Math.floor(f.limit)}` : ""}`;
  let rows = db().prepare(sql).all(...args) as unknown as Row[];
  // the region may be told from the town, so it is compared here and not in SQL
  if (f.region) rows = rows.filter((r) => regionOf(r) === f.region).slice(0, f.limit);
  return rows.map((r) => hydrate(r));
}

/** Quick status change (reserve, mark as realised…) without touching the rest of the listing. Caller syncs the portals. */
export function setListingStatus(id: number, status: Status) {
  const d = db();
  const l = getListing(id);
  if (!l || l.status === status) return;
  d.prepare(
    `UPDATE listings SET status = ?, updated_at = datetime('now'),
       closed_at = CASE WHEN ? = 'sold' THEN COALESCE(closed_at, ?) WHEN ? IN ('active','reserved') THEN NULL ELSE closed_at END,
       published_at = CASE WHEN ? = 'active' THEN COALESCE(published_at, ?) ELSE published_at END
     WHERE id = ?`,
  ).run(status, status, new Date().toISOString(), status, status, new Date().toISOString(), id);
}

export function countListings(f: ListingFilter = {}): number {
  return findListings(f).length;
}

export function getListingBySlug(slug: string): Listing | null {
  ensureSeeded();
  const row = db().prepare("SELECT * FROM listings WHERE slug = ?").get(slug) as unknown as Row | undefined;
  return row ? hydrate(row) : null;
}

export function getListing(id: number): Listing | null {
  ensureSeeded();
  const row = db().prepare("SELECT * FROM listings WHERE id = ?").get(id) as unknown as Row | undefined;
  return row ? hydrate(row) : null;
}

export function allListings(brokerId?: number): Listing[] {
  ensureSeeded();
  return (db().prepare(`SELECT * FROM listings ${brokerId ? "WHERE broker_id = ?" : ""} ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'reserved' THEN 1 WHEN 'draft' THEN 2 WHEN 'paused' THEN 3 WHEN 'sold' THEN 4 ELSE 5 END, number DESC`).all(...(brokerId ? [brokerId] : [])) as unknown as Row[]).map((r) => hydrate(r));
}

export type PlaceCount = { name: string; count: number };

/** Where there is something on offer right now: Czech regions, or resorts in Egypt. Empty places never appear. */
export function places(country: Country): PlaceCount[] {
  ensureSeeded();
  const rows = db()
    .prepare("SELECT country, region, city, district FROM listings WHERE status IN ('active','reserved') AND country = ?")
    .all(country) as { country: Country; region: string | null; city: string; district: string | null }[];
  const n = new Map<string, number>();
  for (const r of rows) {
    const name = country === "CZ" ? regionOf(r) : r.district || r.city;
    if (name) n.set(name, (n.get(name) ?? 0) + 1);
  }
  return [...n].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "cs"));
}

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

export function nextNumber(): string {
  const r = db().prepare("SELECT MAX(CAST(number AS INTEGER)) AS n FROM listings WHERE number GLOB '[0-9]*'").get() as { n: number | null };
  return String((r.n ?? 0) + 1).padStart(4, "0");
}

export type ListingInput = Partial<Omit<Listing, "id" | "images" | "plans" | "created_at" | "updated_at">> & {
  title: string;
  city: string;
  offer: Offer;
  category: Category;
};

const COLUMNS = [
  "number", "slug", "status", "offer", "category", "subtype", "country", "region", "city", "district", "street",
  "hide_street", "lat", "lng", "price", "currency", "price_unit", "price_note", "price_hidden", "title", "description",
  "title_en", "description_en", "area_usable", "area_plot", "area_built", "disposition", "floor", "floors_total",
  "condition", "construction", "ownership", "energy_class", "furnished", "features", "year_built", "video_url",
  "tour_url", "video_file", "video_orientation", "featured", "cz_seller", "source", "poski_id", "broker_id", "broker_name", "broker_phone", "broker_email", "portals", "published_at", "closed_at",
] as const;

function toDb(input: ListingInput): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const c of COLUMNS) {
    if (!(c in input)) continue;
    const v = (input as Record<string, unknown>)[c];
    out[c] = c === "features" || c === "portals" ? JSON.stringify(v ?? []) : v === undefined ? null : v;
  }
  return out;
}

export function saveListing(input: ListingInput & { id?: number }): Listing {
  ensureSeeded();
  const d = db();
  const existing = input.id ? getListing(input.id) : null;
  const number = input.number || existing?.number || nextNumber();
  const slug = `${slugify(input.title)}-${number}`;
  const becomingPublic = input.status === "active" && existing?.status !== "active";
  const becomingClosed = input.status === "sold" && existing?.status !== "sold";
  const data = toDb({
    ...input,
    number,
    slug,
    ...(becomingPublic && !existing?.published_at ? { published_at: new Date().toISOString() } : {}),
    // a date given by the caller (the editor, the import) wins over "today"
    ...(becomingClosed && !("closed_at" in input) ? { closed_at: new Date().toISOString() } : {}),
    ...(input.status === "active" || input.status === "reserved" ? { closed_at: null } : {}),
  });
  if (existing) {
    const keys = Object.keys(data);
    d.prepare(`UPDATE listings SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = datetime('now') WHERE id = ?`).run(
      ...(keys.map((k) => data[k]) as never[]),
      existing.id,
    );
    return getListing(existing.id)!;
  }
  const keys = Object.keys(data);
  const res = d
    .prepare(`INSERT INTO listings (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`)
    .run(...(keys.map((k) => data[k]) as never[]));
  return getListing(Number(res.lastInsertRowid))!;
}

export function setImages(listingId: number, images: { url: string; alt?: string | null }[], kind: "photo" | "plan" = "photo") {
  const d = db();
  d.prepare("DELETE FROM images WHERE listing_id = ? AND kind = ?").run(listingId, kind);
  const ins = d.prepare("INSERT INTO images (listing_id, url, alt, position, kind) VALUES (?, ?, ?, ?, ?)");
  images.forEach((im, i) => ins.run(listingId, im.url, im.alt ?? null, i, kind));
}

export function deleteListing(id: number) {
  db().prepare("DELETE FROM listings WHERE id = ?").run(id);
}

/* ---------- first-run seed from data/seed.json (the listings captured from the current site) ---------- */

let seededChecked = false;
export function ensureSeeded() {
  if (seededChecked) return;
  seededChecked = true;
  const d = db();
  const n = (d.prepare("SELECT COUNT(*) AS n FROM listings").get() as { n: number }).n;
  if (n > 0) return;
  const file = path.join(process.cwd(), "data", "seed.json");
  if (!fs.existsSync(file)) return;
  const seed = JSON.parse(fs.readFileSync(file, "utf8"));
  const base: string = seed.imageBase;
  const imgUrl = (p: string) => {
    const [id, ...rest] = p.split("/");
    const tail = rest.join("/");
    return base + id + "/" + (/^(x-none|\d+x\d+)-/.test(tail) ? tail : "x-none-ke-wm-5392281a/" + tail);
  };
  type SeedRow = Record<string, unknown> & { number: string; title: string; images?: string[]; desc?: string; video?: boolean };
  const insert = (s: SeedRow, status: Status, idx: number) => {
    const published = new Date(Date.UTC(2026, 11, 15) - idx * 86400000 * 3).toISOString();
    const l = saveListing({
      number: s.number,
      status,
      offer: s.offer as Offer,
      category: s.category as Category,
      country: (s.country as Country) ?? "CZ",
      region: (s.region as string) ?? null,
      city: s.city as string,
      lat: (s.lat as number) ?? null,
      lng: (s.lng as number) ?? null,
      hide_street: (s.hide_street as number) ?? 0,
      district: (s.district as string) ?? null,
      street: (s.street as string) ?? null,
      price: (s.price as number) ?? null,
      currency: ((s.currency as string) ?? "CZK") as "CZK" | "EUR",
      price_unit: ((s.price_unit as string) ?? "total") as "total" | "month",
      price_note: (s.price_note as string) ?? null,
      price_hidden: (s.price_hidden as number) ?? 0,
      title: s.title,
      description: s.desc ?? "",
      area_usable: (s.area_usable as number) ?? null,
      area_plot: (s.area_plot as number) ?? null,
      area_built: (s.area_built as number) ?? null,
      disposition: (s.disposition as string) ?? null,
      floor: (s.floor as number) ?? null,
      floors_total: (s.floors_total as number) ?? null,
      condition: (s.condition as string) ?? null,
      construction: (s.construction as string) ?? null,
      ownership: (s.ownership as string) ?? null,
      energy_class: (s.energy_class as string) ?? null,
      furnished: (s.furnished as string) ?? null,
      features: (s.features as Feature[]) ?? [],
      year_built: (s.year_built as number) ?? null,
      video_url: (s.video_url as string) ?? null,
      video_orientation: s.video_orientation === "portrait" ? "portrait" : "landscape",
      tour_url: (s.tour_url as string) ?? null,
      featured: (s.featured as number) ?? 0,
      cz_seller: s.cz_seller ? 1 : 0,
      portals: s.country === "EG" ? ["sreality", "idnes", "feed", "propertyfinder"] : ["sreality", "idnes", "feed"],
      published_at: published,
      closed_at: null, // the real date of the deal is unknown for imported ones; the office fills it in
    });
    if (s.images?.length) setImages(l.id, s.images.map((p) => ({ url: imgUrl(p), alt: s.title })));
  };
  d.exec("BEGIN");
  try {
    (seed.listings as SeedRow[]).forEach((s, i) => insert(s, "active", i));
    (seed.realised as SeedRow[]).forEach((s, i) => insert({ ...s, country: "CZ" }, "sold", i));
    d.exec("UPDATE listings SET broker_id = (SELECT id FROM users WHERE role = 'owner' ORDER BY id LIMIT 1) WHERE broker_id IS NULL");
    d.exec("COMMIT");
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
