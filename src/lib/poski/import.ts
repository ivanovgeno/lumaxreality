import "server-only";
import { db } from "../db";
import { DISPOSITIONS, ENERGY, type Category, type Country, type Feature, type Offer, type Status } from "../codebook";
import { getListing, saveListing, setImages, imagesOf, type Listing, type ListingInput } from "../listings";
import { syncListing } from "../portals";
import { eurRate } from "../rates";
import { followStatus } from "../realise";
import { child, children, key, num, parseXml, text, type XNode } from "./xml";

/*
  Poski REAL, direction Poski → website: the XML export ("Export na vlastní web", https://export.poskireal.cz/api/export/xml/).
  Poski support (podpora@poski.com) issues a feed link like …/export/xml/GetAll.php?id=…&pwdhash=…; put it in POSKI_FEED_URL.
  The feed always holds every listing marked for export. A listing kept in Poski (source = poski) gets its public data
  — texts, price, address, parameters, photos, broker, status — from the feed on every import. Everything that exists
  only in this admin stays: deals, commission, costs, documents, labels, featured, chosen portals, uploaded video and plans.
*/

export const poskiFeedConfigured = () => Boolean(process.env.POSKI_FEED_URL);

const OFFER: Record<number, Offer> = { 1: "sale", 3: "rent" };
const CATEGORY: Record<number, Category> = {
  1: "house", 2: "recreation", 3: "flat", 4: "land", 5: "commercial", 6: "other",
  8: "commercial", 9: "other", 10: "commercial", 11: "commercial", 12: "commercial",
};
const STATUS: Record<number, Status> = { 10: "draft", 20: "active", 30: "reserved", 40: "sold", 50: "archived" };
const CONDITION: Record<number, string> = { 1: "very_good", 2: "good", 4: "in_construction", 6: "new", 8: "before_renovation", 9: "after_renovation" };
const CONSTRUCTION: Record<number, string> = { 1: "wood", 2: "brick", 3: "stone", 4: "other", 5: "panel", 6: "other", 7: "mixed" };
const OWNERSHIP: Record<number, string> = { 1: "personal", 2: "cooperative", 3: "state" };
const FURNISHED: Record<number, string> = { 1: "yes", 2: "no", 3: "partly" };
const NOT_PUBLIC_PRICE = 9_999_999_999;

type Broker = { email: string | null; name: string | null; phone: string | null };

function disposition(raw: string | null): string | null {
  if (!raw) return null;
  const s = raw.replace(/\s+/g, "").toLowerCase();
  if (s.startsWith("garson")) return "1+kk";
  if ((DISPOSITIONS as readonly string[]).includes(s)) return s;
  const rooms = Number(s.split("+")[0]);
  if (rooms >= 6) return "6 a více";
  return "atypický";
}

const positive = (n: XNode, ...names: string[]) => names.some((x) => (num(n, x) ?? 0) > 0);
const yes = (n: XNode, name: string) => /^(ano|1|true)$/i.test(text(n, name) ?? "");

function features(n: XNode, category: Category): Feature[] {
  const f: Feature[] = [];
  if (positive(n, "balcony_area", "balcony_count") || yes(n, "balcony")) f.push("balcony");
  if (positive(n, "terrace_area", "terrace_count") || yes(n, "terrace")) f.push("terrace");
  if (positive(n, "garden_area") && category !== "land") f.push("garden");
  if (positive(n, "pool_area", "pool_count") || yes(n, "basin")) f.push("pool");
  if (positive(n, "garage_area", "garage_count") || yes(n, "garage")) f.push("garage");
  if (positive(n, "parking_area", "parking_count", "parking") || yes(n, "parking_lots")) f.push("parking");
  if (positive(n, "cellar_area", "cellar_count") || yes(n, "cellar")) f.push("cellar");
  if (key(n, "elevator") === 1 || yes(n, "elevator")) f.push("lift");
  return f;
}

function videoUrl(n: XNode): string | null {
  const yt = text(n, "video_youtube");
  if (yt) return /^https?:/i.test(yt) ? yt : `https://www.youtube.com/watch?v=${yt}`;
  const v = text(n, "video_url");
  return v && /^https?:/i.test(v) ? v : null;
}

/** One <nabidka> as the public part of a listing. Pure: no database access. */
export function mapListing(n: XNode, brokers: Map<string, Broker>) {
  const poskiId = text(n, "id_nabidka");
  const title = text(n, "nadpis_nemovitosti");
  const adr = child(n, "adresa");
  const full = child(n, "adresa-uplna");
  const city = text(adr, "obec_nazev") ?? text(full, "obec_nazev");
  if (!poskiId || !title || !city) return { error: `Nabídka ${poskiId ?? "?"}: chybí ${!title ? "nadpis" : "obec"}.` } as const;

  const category = CATEGORY[key(n, "typ_nemovitosti") ?? 0] ?? "other";
  const country = (text(adr, "stat_kod") ?? "CZ").toUpperCase();
  const cena = child(n, "cena");
  const amount = num(cena, "castka");
  const mena = (text(cena, "mena") ?? "CZK").toUpperCase();
  const hidden = !amount || amount >= NOT_PUBLIC_PRICE || (mena !== "CZK" && mena !== "EUR");
  const street = text(adr, "ulice_nazev");
  const cobce = text(adr, "cobce_nazev");
  const mcast = text(adr, "mcast_nazev");
  const district = [mcast, cobce].find((d) => d && d !== city) ?? null;
  let status: Status = STATUS[Number(text(n, "stav") ?? 20)] ?? "active";
  if (status === "active" && yes(n, "rezervovano")) status = "reserved";
  const total = num(n, "total_area");
  const usable = num(n, "usable_area") ?? num(n, "floor_area") ?? (category === "land" ? null : total);
  const plot = num(n, "plot_area") ?? num(n, "estate_area") ?? (category === "land" ? total : null);
  const energy = key(n, "energy_efficiency_rating");
  const broker = brokers.get(text(n, "id_makler") ?? "") ?? null;
  const photos = children(child(n, "fotky"), "fotka")
    .map((f) => ({ url: text(f, "url"), main: yes(f, "hlavni"), order: num(f, "poradi") ?? 0, alt: text(f, "popis") }))
    .filter((f): f is { url: string; main: boolean; order: number; alt: string | null } => Boolean(f.url))
    .sort((a, b) => Number(b.main) - Number(a.main) || a.order - b.order);

  const input: ListingInput = {
    status,
    offer: OFFER[key(n, "typ_nabidky") ?? 1] ?? "sale",
    category,
    country: (country === "EG" ? "EG" : "CZ") as Country,
    region: text(adr, "kraj_nazev"),
    city,
    district,
    street,
    hide_street: street ? 0 : 1,
    // exact position only where the address is public down to the street
    lat: street ? num(full, "gps_lat") : null,
    lng: street ? num(full, "gps_lng") : null,
    price: hidden ? null : Math.round(amount!),
    currency: mena === "EUR" ? "EUR" : "CZK",
    price_unit: /měsíc|mesic/i.test(text(cena, "jednotka") ?? "") ? "month" : "total",
    price_note: text(cena, "poznamka"),
    price_hidden: hidden ? 1 : 0,
    title,
    description: text(n, "popis_nemovitosti") ?? "",
    title_en: text(n, "nadpis_nemovitosti_en"),
    description_en: text(n, "popis_nemovitosti_en"),
    area_usable: usable,
    area_plot: plot,
    area_built: num(n, "building_area"),
    disposition: category === "flat" ? disposition(child(n, "flat_kind")?.text.trim() ?? null) : null,
    floor: num(n, "floor_number"),
    floors_total: num(n, "floors"),
    condition: CONDITION[key(n, "building_condition") ?? 0] ?? null,
    construction: CONSTRUCTION[key(n, "building_type") ?? 0] ?? null,
    ownership: OWNERSHIP[key(n, "ownership") ?? 0] ?? null,
    energy_class: energy && energy >= 1 && energy <= 7 ? ENERGY[energy - 1] : null,
    furnished: FURNISHED[key(n, "furnished") ?? 0] ?? null,
    features: features(n, category),
    year_built: num(n, "acceptance_year"),
    video_url: videoUrl(n),
    tour_url: text(n, "matterport_url"),
  };
  return { poskiId, input, photos, broker, created: text(n, "created") } as const;
}

export function parseFeed(xml: string) {
  const root = child(parseXml(xml), "export");
  if (!root) throw new Error("Soubor není export Poski REAL (chybí <export>).");
  const errors = children(root, "chyba").map((c) => c.text.trim()).filter(Boolean);
  const brokers = new Map<string, Broker>();
  for (const m of children(child(root, "makleri"), "makler")) {
    const id = text(m, "id");
    if (id) brokers.set(id, { email: text(m, "email")?.toLowerCase() ?? null, name: text(m, "jmeno"), phone: text(m, "mobil") ?? text(m, "telefon") });
  }
  const listings = children(child(root, "nabidky"), "nabidka").map((n) => mapListing(n, brokers));
  return { listings, errors };
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 24);

/** The listing a feed entry belongs to: by Poski id, else an older copy of the same listing under the same number. */
function findExisting(poskiId: string, title: string): Listing | null {
  const d = db();
  const byId = d.prepare("SELECT id FROM listings WHERE poski_id = ?").get(poskiId) as { id: number } | undefined;
  if (byId) return getListing(byId.id);
  const byNumber = d.prepare("SELECT id, title FROM listings WHERE number = ? AND poski_id IS NULL").get(poskiId) as { id: number; title: string } | undefined;
  // the listings captured from the old Poski website carry Poski's numbers; a different title means a different listing
  if (byNumber && norm(byNumber.title) === norm(title)) return getListing(byNumber.id);
  return null;
}

function brokerFields(b: Broker | null, existing: Listing | null): Partial<ListingInput> {
  const user = b?.email
    ? (db().prepare("SELECT id, name, phone, email FROM users WHERE lower(email) = ? AND active = 1").get(b.email) as
        | { id: number; name: string; phone: string; email: string }
        | undefined)
    : undefined;
  if (user) return { broker_id: user.id, broker_name: user.name, broker_phone: user.phone, broker_email: user.email };
  if (existing?.broker_id) return {}; // keep who the office assigned here
  return b ? { broker_id: null, broker_name: b.name ?? "", broker_phone: b.phone ?? "", broker_email: b.email ?? "" } : {};
}

export type ImportReport = { created: number; updated: number; unchanged: number; archived: number; skipped: string[]; errors: string[] };

/** Bring the listings kept in Poski REAL in line with the feed. `xml` is for tests; normally it is downloaded. */
export async function importFromPoski(xml?: string): Promise<ImportReport> {
  const report: ImportReport = { created: 0, updated: 0, unchanged: 0, archived: 0, skipped: [], errors: [] };
  try {
    if (xml === undefined) {
      if (!process.env.POSKI_FEED_URL) throw new Error("Chybí odkaz na export z Poski REAL (POSKI_FEED_URL).");
      const res = await fetch(process.env.POSKI_FEED_URL, { cache: "no-store", signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`Export Poski REAL: HTTP ${res.status}`);
      xml = await res.text();
    }
    const feed = parseFeed(xml);
    report.errors.push(...feed.errors.map((e) => `Poski: ${e}`));
    const seen = new Set<string>();
    const touched: number[] = [];
    const rate = await eurRate();

    for (const entry of feed.listings) {
      if ("error" in entry) {
        report.errors.push(entry.error!);
        continue;
      }
      const { poskiId, input, photos, broker, created } = entry;
      seen.add(poskiId);
      const existing = findExisting(poskiId, input.title);
      if (existing && existing.source === "lumax" && existing.poski_id) {
        report.skipped.push(existing.number); // taken over into this admin on purpose
        continue;
      }
      const free = !(db().prepare("SELECT 1 FROM listings WHERE number = ?").get(poskiId));
      const data: ListingInput & { id?: number } = {
        ...input,
        ...brokerFields(broker, existing),
        source: "poski",
        poski_id: poskiId,
        ...(existing
          ? { id: existing.id, number: existing.number }
          : {
              number: free ? poskiId : undefined,
              portals: input.country === "EG" ? ["feed", "propertyfinder"] : ["feed"],
              published_at: created ? new Date(created.replace(" ", "T") + "Z").toISOString() : null,
            }),
      };
      if (existing && input.status === "sold" && existing.status === "sold") delete data.status;
      if (!existing && input.status === "sold") data.closed_at = null; // the date of the deal is not in the export
      const before = existing ? JSON.stringify(pick(existing, data)) + imagesOf(existing.id).map((i) => i.url).join("|") : "";
      const saved = saveListing(data);
      if (existing) followStatus(saved.id, existing.status, rate); // sold in Poski: the commission kept here goes to Výkon
      const urls = photos.map((p) => p.url);
      if (!existing || imagesOf(saved.id).map((i) => i.url).join("|") !== urls.join("|")) {
        setImages(saved.id, photos.map((p) => ({ url: p.url, alt: p.alt ?? saved.title })));
      }
      const after = JSON.stringify(pick(getListing(saved.id)!, data)) + urls.join("|");
      if (!existing) report.created++;
      else if (before !== after || existing.source !== "poski") report.updated++;
      else report.unchanged++;
      if (!existing || before !== after) touched.push(saved.id);
    }

    // gone from the export: off the web (sold ones stay as references). Never on an empty or failed feed.
    if (feed.listings.length > 0) {
      const kept = db().prepare("SELECT id, poski_id FROM listings WHERE source = 'poski' AND status IN ('active', 'reserved', 'draft')").all() as { id: number; poski_id: string | null }[];
      for (const r of kept) {
        if (r.poski_id && !seen.has(r.poski_id)) {
          const l = getListing(r.id)!;
          saveListing({ ...l, id: l.id, status: "archived" });
          report.archived++;
          touched.push(l.id);
        }
      }
    }
    for (const id of touched) await syncListing(id);
  } catch (e) {
    report.errors.push(e instanceof Error ? e.message : String(e));
  }
  logRun(report);
  return report;
}

function pick(l: Listing, keys: object) {
  return Object.fromEntries(Object.keys(keys).filter((k) => k !== "id" && k !== "published_at" && k !== "portals").map((k) => [k, (l as Record<string, unknown>)[k]]));
}

function logRun(r: ImportReport) {
  const ok = r.errors.length === 0 || r.created + r.updated + r.unchanged > 0 ? 1 : 0;
  const msg = [...r.errors.slice(0, 5), r.skipped.length ? `Převzato do správy na webu, nepřepsáno: ${r.skipped.join(", ")}` : ""].filter(Boolean).join(" · ");
  db().prepare("INSERT INTO poski_runs (ok, created, updated, archived, message) VALUES (?, ?, ?, ?, ?)").run(ok, r.created, r.updated, r.archived, msg || null);
}

export type PoskiRun = { id: number; at: string; ok: number; created: number; updated: number; archived: number; message: string | null };
export function lastPoskiRuns(limit = 5): PoskiRun[] {
  return db().prepare("SELECT * FROM poski_runs ORDER BY id DESC LIMIT ?").all(limit).map((r) => ({ ...r })) as unknown as PoskiRun[];
}
