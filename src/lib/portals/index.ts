import "server-only";
import { db } from "../db";
import { conf, paused } from "../settings";
import { getListing, type Listing } from "../listings";
import { POSKI_HANDLED, PORTALS, type ExportState, type PortalKey } from "../codebook";
import { sreality, srealityAdvert } from "./sreality";
import type { PortalAdapter, SyncResult } from "./types";
import { universalFeed } from "./feeds";
import { poski } from "./poski";

/* iDNES Reality: push import with credentials issued to the agency (IDNES_IMPORT_URL, IDNES_LOGIN, IDNES_PASSWORD).
   Until iDNES hands over its import specification and account, this adapter prepares the listing and reports a dry run. */
const idnes: PortalAdapter = {
  key: "idnes",
  kind: "push",
  configured: () => Boolean(conf("IDNES_IMPORT_URL") && conf("IDNES_LOGIN") && conf("IDNES_PASSWORD")),
  async upsert(l) {
    const payload = { xml: universalFeed([l]), fields: srealityAdvertPreview(l) };
    if (!this.configured()) return { state: "dry_run", payload, message: "Čeká na přístup k importu Reality.iDNES.cz. Zadává se v části Propojení." };
    const res = await fetch(conf("IDNES_IMPORT_URL")!, {
      method: "POST",
      headers: {
        "content-type": "application/xml; charset=utf-8",
        authorization: "Basic " + Buffer.from(`${conf("IDNES_LOGIN")}:${conf("IDNES_PASSWORD")}`).toString("base64"),
      },
      body: payload.xml,
    });
    if (!res.ok) throw new Error(`iDNES import: HTTP ${res.status} ${await res.text()}`);
    return { state: "live", remoteId: l.number, payload, message: "Odesláno do importu iDNES." };
  },
  async remove(l) {
    if (!this.configured()) return { state: "dry_run", message: "Zkušební režim: inzerát by byl stažen z iDNES." };
    const res = await fetch(`${conf("IDNES_IMPORT_URL")}?delete=${encodeURIComponent(l.number)}`, {
      method: "DELETE",
      headers: { authorization: "Basic " + Buffer.from(`${conf("IDNES_LOGIN")}:${conf("IDNES_PASSWORD")}`).toString("base64") },
    });
    if (!res.ok) throw new Error(`iDNES delete: HTTP ${res.status}`);
    return { state: "removed" };
  },
};

function srealityAdvertPreview(l: Listing) {
  return JSON.parse(JSON.stringify(srealityAdvert(l), (_k, v) => (v && typeof v === "object" && "value" in v && Object.keys(v).length === 1 ? v.value : v)));
}

/* Feed portals: nothing to push. Publishing means "the listing is in the feed the portal downloads". */
function feedAdapter(key: "feed" | "propertyfinder", path: string): PortalAdapter {
  return {
    key,
    kind: "feed",
    configured: () => true,
    async upsert() {
      return { state: "in_feed", message: `Ve feedu ${path}; portál si ho stahuje sám.` };
    },
    async remove() {
      return { state: "removed", message: "Odstraněno z feedu." };
    },
  };
}

export const ADAPTERS: Record<PortalKey, PortalAdapter> = {
  sreality,
  idnes,
  feed: feedAdapter("feed", "/feeds/lumax.xml"),
  propertyfinder: feedAdapter("propertyfinder", "/feeds/propertyfinder.xml"),
  poski,
};

export type ExportRow = {
  listing_id: number;
  portal: PortalKey;
  state: ExportState;
  remote_id: string | null;
  message: string | null;
  payload: string | null;
  synced_at: string;
};

export function exportsOf(listingId: number): ExportRow[] {
  return db().prepare("SELECT * FROM portal_exports WHERE listing_id = ?").all(listingId) as unknown as ExportRow[];
}

export function allExports(): ExportRow[] {
  return db().prepare("SELECT listing_id, portal, state, remote_id, message, synced_at, NULL AS payload FROM portal_exports").all() as unknown as ExportRow[];
}

function record(listingId: number, portal: PortalKey, action: string, r: SyncResult | { state: "error"; message: string; remoteId?: string | null }) {
  const d = db();
  const prev = d.prepare("SELECT remote_id FROM portal_exports WHERE listing_id = ? AND portal = ?").get(listingId, portal) as { remote_id: string | null } | undefined;
  d.prepare(
    `INSERT INTO portal_exports (listing_id, portal, state, remote_id, message, payload, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(listing_id, portal) DO UPDATE SET state = excluded.state, remote_id = excluded.remote_id,
       message = excluded.message, payload = COALESCE(excluded.payload, portal_exports.payload), synced_at = excluded.synced_at`,
  ).run(
    listingId,
    portal,
    r.state,
    ("remoteId" in r ? r.remoteId : undefined) ?? prev?.remote_id ?? null,
    r.message ?? null,
    "payload" in r && r.payload ? JSON.stringify(r.payload, null, 2) : null,
  );
  d.prepare("INSERT INTO export_log (listing_id, portal, action, ok, message) VALUES (?, ?, ?, ?, ?)").run(
    listingId,
    portal,
    action,
    r.state === "error" ? 0 : 1,
    r.message ?? null,
  );
}

/** Bring every portal in line with the listing: publish/update when active, take down otherwise. */
export async function syncListing(listingId: number, only?: PortalKey[]): Promise<ExportRow[]> {
  const l = getListing(listingId);
  if (!l) return [];
  const publicNow = l.status === "active" || l.status === "reserved";
  const current = new Map(exportsOf(l.id).map((e) => [e.portal, e]));
  for (const key of only ?? (Object.keys(PORTALS) as PortalKey[])) {
    if ((key === "sreality" || key === "idnes" || key === "poski") && paused(key)) continue; // what is on the portal stays as it is
    const adapter = ADAPTERS[key];
    const meta = PORTALS[key];
    const wanted = publicNow && l.portals.includes(key) && (meta.countries as readonly string[]).includes(l.country);
    const prev = current.get(key);
    try {
      if (l.source === "poski" && POSKI_HANDLED.includes(key)) {
        // Poski REAL publishes this one itself. Nothing is taken down from here: on a shared portal account
        // (same agency, same listing number) a delete from this website would remove Poski's own advert.
        record(l.id, key, "skip", { state: "skipped", message: key === "poski" ? "Inzerát pochází z Poski REAL." : "Na tento portál posílá Poski REAL." });
      } else if (wanted) {
        record(l.id, key, "upsert", await adapter.upsert(l, prev?.remote_id ?? null));
      } else if (prev && prev.state !== "removed" && prev.state !== "skipped") {
        record(l.id, key, "remove", await adapter.remove(l, prev.remote_id));
      } else if (!(meta.countries as readonly string[]).includes(l.country)) {
        record(l.id, key, "skip", { state: "skipped", message: "Portál pro tuto zemi neinzeruje." });
      } else if (!prev) {
        record(l.id, key, "skip", { state: "skipped", message: publicNow ? "Vypnuto u inzerátu." : "Inzerát není aktivní." });
      }
    } catch (e) {
      record(l.id, key, wanted ? "upsert" : "remove", { state: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }
  return exportsOf(l.id);
}

export async function syncAll(): Promise<number> {
  const ids = db().prepare("SELECT id FROM listings").all() as { id: number }[];
  for (const { id } of ids) await syncListing(id);
  return ids.length;
}

export function portalStatus() {
  return (Object.keys(PORTALS) as PortalKey[]).map((k) => ({
    key: k,
    label: PORTALS[k].label,
    kind: ADAPTERS[k].kind,
    configured: ADAPTERS[k].configured(),
  }));
}
