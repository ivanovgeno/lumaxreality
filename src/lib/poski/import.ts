import "server-only";
import { db } from "../db";
import { conf } from "../settings";
import { DISPOSITIONS, ENERGY, type Category, type Country, type Feature, type Offer, type Status } from "../codebook";
import { getListing, saveListing, setImages, imagesOf, type Listing, type ListingInput } from "../listings";
import { syncListing } from "../portals";
import { eurRate } from "../rates";
import { followStatus } from "../realise";
import { sameId } from "./client";
import { dropUnusedPhotos, localPhotos } from "./photos";
import { child, children, key, num, parseXml, text, type XNode } from "./xml";

/*
  Poski REAL, direction Poski → website: the XML export ("Export na vlastní web", https://export.poskireal.cz/api/export/xml/).
  Poski support (podpora@poski.com) issues a feed link like …/export/xml/GetAll.php?id=…&pwdhash=…; put it in POSKI_FEED_URL.
  The feed always holds every listing marked for export. A listing kept in Poski (source = poski) gets its public data
  — texts, price, address, parameters, photos, broker, status — from the feed on every import. Everything that exists
  only in this admin stays: deals, commission, costs, documents, labels, featured, chosen portals, uploaded video and plans.
*/

export const poskiFeedConfigured = () => Boolean(conf("POSKI_FEED_URL"));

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
    year_built: num(n, "object_age") ?? num(n, "acceptance_year"), // despite its name object_age is the year of construction
    video_url: videoUrl(n),
    tour_url: text(n, "matterport_url"),
  };
  return { poskiId, code: text(n, "cislo_nabidky"), input, photos, broker, created: text(n, "created"), views: views(n) } as const;
}

const VIEWS: Record<string, string> = {
  sreality_views: "Sreality", reality_idnes_display: "iDNES Reality", ceskereality_display: "České reality",
  prazskereality2_views: "Pražské reality", ulovdomov_views: "UlovDomov", web_views: "Web v Poski",
};
/** Daily views on the portals; the export holds them only when statistics are switched on in Poski. */
function views(n: XNode): { day: string; portal: string; views: number }[] {
  const nodes = children(n, "statistiky").flatMap((s) => [s, ...children(s, "statistika")]);
  return nodes.flatMap((s) => {
    const day = s.attrs.datum?.slice(0, 10);
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
    return Object.entries(VIEWS).flatMap(([field, portal]) => {
      const v = num(s, field);
      return v === null ? [] : [{ day, portal, views: v }];
    });
  });
}

export function saveViews(listingId: number, list: { day: string; portal: string; views: number }[]) {
  const ins = db().prepare("INSERT INTO poski_stats (listing_id, day, portal, views) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET views = excluded.views");
  for (const v of list) ins.run(listingId, v.day, v.portal, v.views);
}

/** Views of a listing over the last 30 days, portal by portal. */
export function viewsOf(listingId: number): { portal: string; views: number }[] {
  return db()
    .prepare("SELECT portal, SUM(views) AS views FROM poski_stats WHERE listing_id = ? AND day >= date('now', '-30 days') GROUP BY portal ORDER BY views DESC")
    .all(listingId)
    .map((r) => ({ ...r })) as never;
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

/** The listing this website itself sent to Poski: it comes back in the export and must not be added a second time. */
function sentFromHere(poskiId: string, code: string | null, title: string): string | null {
  const sent = db()
    .prepare("SELECT l.number, l.title, e.remote_id FROM portal_exports e JOIN listings l ON l.id = e.listing_id WHERE e.portal = 'poski' AND e.remote_id IS NOT NULL AND l.source = 'lumax'")
    .all() as { number: string; title: string; remote_id: string }[];
  return sent.find((s) => sameId(s.remote_id, poskiId) || (code === s.number && norm(s.title) === norm(title)))?.number ?? null;
}

/** Fields the office may have filled in here while Poski has nothing: an empty value from Poski does not erase them. */
const KEEP_WHEN_EMPTY = ["video_url", "tour_url", "title_en", "description_en", "region"] as const;

async function download(): Promise<string> {
  const url = conf("POSKI_FEED_URL");
  if (!url) throw new Error("Chybí odkaz na export z Poski REAL. Zadává se v části Propojení.");
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(120_000) });
  } catch (e) {
    throw new Error(e instanceof Error && e.name === "TimeoutError" ? "Export Poski REAL neodpověděl včas." : "K exportu Poski REAL se nepodařilo připojit.");
  }
  if (!res.ok) throw new Error(`Export Poski REAL: HTTP ${res.status}`);
  return res.text();
}

/** What an import would do, without changing anything. */
export async function previewImport(): Promise<string> {
  const feed = parseFeed(await download());
  let fresh = 0, paired = 0, own = 0, bad = 0;
  for (const e of feed.listings) {
    if ("error" in e) bad++;
    else if (sentFromHere(e.poskiId, e.code, e.input.title)) own++;
    else if (findExisting(e.poskiId, e.input.title)) paired++;
    else fresh++;
  }
  if (feed.errors.length) throw new Error(`Poski hlásí: ${feed.errors.slice(0, 3).join(" · ")}`);
  return `Export funguje: ${feed.listings.length} nabídek. Spáruje se ${paired}, nově přibude ${fresh}${own ? `, ${own} poslal web` : ""}${bad ? `, ${bad} má chybu` : ""}.`;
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
    xml ??= await download();
    const feed = parseFeed(xml);
    report.errors.push(...feed.errors.map((e) => `Poski: ${e}`));
    const seen = new Set<string>();
    const touched: number[] = [];
    const rate = await eurRate();
    let photosFailed = 0;

    for (const entry of feed.listings) {
      if ("error" in entry) {
        report.errors.push(entry.error!);
        continue;
      }
      const { poskiId, code, input, photos, broker, created } = entry;
      seen.add(poskiId);
      const own = sentFromHere(poskiId, code, input.title);
      if (own) {
        report.skipped.push(own);
        continue;
      }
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
      if (existing) for (const k of KEEP_WHEN_EMPTY) if (!data[k] && existing[k]) delete data[k];
      const before = existing ? JSON.stringify(pick(existing, data)) + imagesOf(existing.id).map((i) => i.url).join("|") : "";
      const saved = saveListing(data);
      if (existing) followStatus(saved.id, existing.status, rate); // sold in Poski: the commission kept here goes to Výkon
      const local = await localPhotos(poskiId, photos.map((p) => p.url));
      photosFailed += local.failed;
      const urls = local.urls;
      if (!existing || imagesOf(saved.id).map((i) => i.url).join("|") !== urls.join("|")) {
        setImages(saved.id, photos.map((p, i) => ({ url: urls[i], alt: p.alt ?? saved.title })));
        await dropUnusedPhotos(poskiId, urls);
      }
      saveViews(saved.id, entry.views);
      const after = JSON.stringify(pick(getListing(saved.id)!, data)) + urls.join("|");
      if (!existing) report.created++;
      else if (before !== after || existing.source !== "poski") report.updated++;
      else report.unchanged++;
      if (!existing || before !== after) touched.push(saved.id);
    }

    // gone from the export: off the web (sold ones stay as references). Never on an empty or failed feed.
    if (photosFailed) report.errors.push(`${photosFailed} fotek se nepodařilo stáhnout, zkusí se to znovu při dalším načtení`);
    if (feed.listings.length > 0 && !feed.errors.length) {
      const kept = db().prepare("SELECT id, poski_id FROM listings WHERE source = 'poski' AND status IN ('active', 'reserved', 'draft')").all() as { id: number; poski_id: string | null }[];
      const gone = kept.filter((r) => r.poski_id && !seen.has(r.poski_id));
      if (gone.length >= 5 && gone.length > kept.length / 2) {
        // more likely a cut-off export than a real clear-out
        report.errors.push(`V exportu najednou chybí ${gone.length} z ${kept.length} nabídek, na webu proto zatím zůstaly. Zkontrolujte export v Poski`);
      } else {
        for (const r of gone) {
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
  const msg = [...r.errors.slice(0, 5), r.skipped.length ? `Spravuje se na webu, nepřepsáno: ${r.skipped.join(", ")}` : ""].filter(Boolean).join(" · ");
  db().prepare("INSERT INTO poski_runs (ok, created, updated, archived, message) VALUES (?, ?, ?, ?, ?)").run(ok, r.created, r.updated, r.archived, msg || null);
}

/** Result of the other jobs (enquiries, sending, connection check) in the same history. */
export function logJob(kind: "leads" | "send" | "check", ok: boolean, message: string, created = 0) {
  db().prepare("INSERT INTO poski_runs (kind, ok, created, message) VALUES (?, ?, ?, ?)").run(kind, ok ? 1 : 0, created, message);
  db().exec("DELETE FROM poski_runs WHERE at < datetime('now', '-90 days') AND kind != 'import'");
}

export type PoskiRun = { kind: "import" | "leads" | "send" | "check"; id: number; at: string; ok: number; created: number; updated: number; archived: number; message: string | null };
export function lastPoskiRuns(limit = 5, kind?: PoskiRun["kind"]): PoskiRun[] {
  return db().prepare(`SELECT * FROM poski_runs ${kind ? "WHERE kind = ?" : ""} ORDER BY id DESC LIMIT ?`).all(...(kind ? [kind] : []), limit).map((r) => ({ ...r })) as unknown as PoskiRun[];
}
