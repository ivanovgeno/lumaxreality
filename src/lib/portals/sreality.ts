import crypto from "node:crypto";
import { matterportId, matterportUrl, youtubeId } from "../media";
import fs from "node:fs";
import path from "node:path";
import type { Listing } from "../listings";
import { openCoords } from "../spot";
import type { PortalAdapter, SyncResult } from "./types";
import { Base64, Int, call, type RpcValue } from "./xmlrpc";

/*
  Sreality.cz import interface (XML-RPC, https://import.sreality.cz/RPC2).
  Access is issued by Seznam to the agency: client ID, password and the software key of the import software.
  Set SREALITY_CLIENT_ID, SREALITY_PASSWORD, SREALITY_SOFTWARE_KEY; without them every sync runs as a dry run
  and the admin shows the exact payload that would be sent.

  The numeric codes below follow the Sreality import codebook (číselník). Check them against the current
  import documentation Seznam hands out with the credentials before switching off dry-run.
*/

const URL_RPC = process.env.SREALITY_RPC_URL ?? "https://import.sreality.cz/RPC2";

const md5 = (s: string) => crypto.createHash("md5").update(s).digest("hex");

const FUNCTION = { sale: 1, rent: 2 } as const;
const TYPE = { flat: 1, house: 2, land: 3, commercial: 4, recreation: 2, other: 5 } as const;
const FLAT_SUBTYPE: Record<string, number> = {
  "1+kk": 2, "1+1": 3, "2+kk": 4, "2+1": 5, "3+kk": 6, "3+1": 7, "4+kk": 8, "4+1": 9,
  "5+kk": 10, "5+1": 11, "6 a více": 12, "atypický": 16,
};
const HOUSE_SUBTYPE = { family: 37, villa: 39, cottage: 43, chalet: 33 } as const;
const LAND_SUBTYPE = { housing: 19, other: 22 } as const;
const COMMERCIAL_SUBTYPE = { shop: 28, office: 25, other: 32 } as const;
const CURRENCY = { CZK: 1, EUR: 3 } as const;
const PRICE_UNIT = { total: 1, month: 2 } as const;
const CONDITION: Record<string, number> = {
  very_good: 1, good: 2, in_construction: 4, new: 6, before_renovation: 8, after_renovation: 9,
};
const CONSTRUCTION: Record<string, number> = { wood: 1, brick: 2, stone: 3, panel: 5, mixed: 7, other: 7 };
const OWNERSHIP: Record<string, number> = { personal: 1, cooperative: 2, state: 3 };
const ENERGY: Record<string, number> = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7 };
const FURNISHED: Record<string, number> = { yes: 1, no: 2, partly: 3 };

function subtype(l: Listing): number {
  switch (l.category) {
    case "flat":
      return FLAT_SUBTYPE[l.disposition ?? ""] ?? 16;
    case "house":
      return /vila|villa/i.test(l.title) ? HOUSE_SUBTYPE.villa : HOUSE_SUBTYPE.family;
    case "recreation":
      return /chalup/i.test(l.title) ? HOUSE_SUBTYPE.cottage : HOUSE_SUBTYPE.chalet;
    case "land":
      return /stavební|bydlení/i.test(l.title) ? LAND_SUBTYPE.housing : LAND_SUBTYPE.other;
    case "commercial":
      return /obchod|prodejn/i.test(l.title + l.description) ? COMMERCIAL_SUBTYPE.shop : COMMERCIAL_SUBTYPE.other;
    default:
      return 36;
  }
}

/** The advert struct sent to addAdvert. advert_rkid is our listing number, so re-sending updates the same advert. */
export function srealityAdvert(l: Listing): Record<string, RpcValue> {
  const site = process.env.PUBLIC_SITE_URL ?? "https://www.lumaxreality.cz";
  const a: Record<string, RpcValue> = {
    advert_rkid: l.number,
    advert_function: new Int(FUNCTION[l.offer]),
    advert_type: new Int(TYPE[l.category]),
    advert_subtype: new Int(subtype(l)),
    advert_price: new Int(l.price_hidden || !l.price ? 0 : l.price),
    advert_price_currency: new Int(CURRENCY[l.currency]),
    advert_price_unit: new Int(PRICE_UNIT[l.price_unit]),
    advert_price_hidden: new Int(l.price_hidden ? 1 : 0),
    advert_price_text_note: l.price_note ?? "",
    description: l.description,
    advert_name: l.title,
    locality_city: l.city,
    locality_citypart: l.district ?? "",
    locality_street: l.hide_street ? "" : (l.street ?? ""),
    locality_inaccuracy_level: new Int(l.hide_street || !l.street ? 3 : 2),
    locality_country: l.country === "EG" ? "Egypt" : "Česká republika",
    seller_rkid: "dlabola",
    extra_info_url: `${site}/nemovitost/${l.slug}`,
  };
  const spot = openCoords(l);
  if (spot) Object.assign(a, { locality_latitude: spot.lat, locality_longitude: spot.lng });
  if (l.area_usable) a.usable_area = new Int(Math.round(l.area_usable));
  if (l.area_plot) a.estate_area = new Int(Math.round(l.area_plot));
  if (l.area_built) a.building_area = new Int(Math.round(l.area_built));
  if (l.floor !== null && l.floor !== undefined) a.floor_number = new Int(l.floor);
  if (l.floors_total) a.floors = new Int(l.floors_total);
  if (l.condition && CONDITION[l.condition]) a.building_condition = new Int(CONDITION[l.condition]);
  if (l.construction && CONSTRUCTION[l.construction]) a.building_type = new Int(CONSTRUCTION[l.construction]);
  if (l.ownership && OWNERSHIP[l.ownership]) a.ownership = new Int(OWNERSHIP[l.ownership]);
  if (l.energy_class && ENERGY[l.energy_class]) a.energy_efficiency_rating = new Int(ENERGY[l.energy_class]);
  if (l.furnished && FURNISHED[l.furnished]) a.furnished = new Int(FURNISHED[l.furnished]);
  if (l.features.includes("balcony")) a.balcony = new Int(1);
  if (l.features.includes("terrace")) a.terrace = new Int(1);
  if (l.features.includes("cellar")) a.cellar = new Int(1);
  if (l.features.includes("garage")) a.garage = new Int(1);
  if (l.features.includes("parking")) a.parking_lots = new Int(1);
  if (l.features.includes("lift")) a.elevator = new Int(1);
  if (l.features.includes("pool")) a.basin = new Int(1);
  if (l.year_built) a.object_age = new Int(new Date().getFullYear() - l.year_built);
  // Sreality plays YouTube links; an uploaded file stays on our own website
  const yt = l.video_url ? youtubeId(l.video_url) : null;
  if (yt) a.video_url = `https://www.youtube.com/watch?v=${yt}`;
  const mp = matterportId(l.tour_url);
  if (mp) a.matterport_url = matterportUrl(mp);
  return a;
}

export async function imageBytes(url: string): Promise<Buffer> {
  if (url.startsWith("/media/")) {
    const rel = decodeURIComponent(url.slice("/media/".length));
    return fs.readFileSync(path.join(process.env.LUMAX_DATA_DIR ?? path.join(process.cwd(), "data"), "uploads", rel));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`foto ${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** A refusal by the interface, with its return code. */
export class RpcError extends Error {
  constructor(method: string, public status: number, public detail: string) {
    super(`${method}: ${status} ${detail}`);
  }
}

/** Login session of the Sreality-style import interface (Sreality, Poski REAL import v1): the session id rotates on every call. */
export class Session {
  private sid = "";
  private passHash: string;
  /** acceptHash: the password may already be an MD5 hash, the way Poski hands it out */
  constructor(private clientId: number, password: string, private softwareKey: string, private url: string = URL_RPC, acceptHash = false) {
    this.passHash = acceptHash && /^[0-9a-f]{32}$/i.test(password) ? password.toLowerCase() : md5(password);
  }
  private rotate() {
    this.sid = this.sid.slice(0, 48) + md5(this.sid + this.passHash + this.softwareKey);
  }
  async rpc(method: string, ...params: RpcValue[]) {
    this.rotate();
    const r = (await call(this.url, method, [this.sid, ...params])) as { status: number; statusMessage: string; output?: unknown[] };
    if (r.status < 200 || r.status >= 300) throw new RpcError(method, r.status, r.statusMessage);
    return r;
  }
  async open() {
    const r = (await call(this.url, "getHash", [new Int(this.clientId)])) as { status: number; statusMessage: string; output: { sessionId: string }[] | { sessionId: string } };
    if (r.status !== 200) throw new RpcError("getHash", r.status, r.statusMessage);
    this.sid = (Array.isArray(r.output) ? r.output[0] : r.output).sessionId;
    await this.rpc("login");
  }
  async close() {
    if (!this.sid) return;
    try {
      await this.rpc("logout");
    } catch {
      /* session ends on its own */
    }
  }
}

export const sreality: PortalAdapter = {
  key: "sreality",
  kind: "push",
  configured: () => Boolean(process.env.SREALITY_CLIENT_ID && process.env.SREALITY_PASSWORD && process.env.SREALITY_SOFTWARE_KEY),

  async upsert(l): Promise<SyncResult> {
    const advert = srealityAdvert(l);
    const preview = { advert: JSON.parse(JSON.stringify(advert, (_k, v) => (v instanceof Int ? v.value : v))), photos: l.images.map((i) => i.url) };
    if (!this.configured()) return { state: "dry_run", payload: preview, message: "Chybí přístup k importu Sreality (SREALITY_CLIENT_ID / PASSWORD / SOFTWARE_KEY)." };
    const s = new Session(Number(process.env.SREALITY_CLIENT_ID), process.env.SREALITY_PASSWORD!, process.env.SREALITY_SOFTWARE_KEY!);
    await s.open();
    try {
      const r = await s.rpc("addAdvert", advert);
      const advertId = String((r.output?.[0] as { advert_id: number }).advert_id);
      // replace photos: remove the old set, upload the current order (first = main photo)
      const listed = await s.rpc("listPhoto", new Int(Number(advertId)), l.number);
      for (const p of (listed.output ?? []) as { photo_id: number }[]) await s.rpc("delPhoto", new Int(p.photo_id), "");
      for (const [i, im] of l.images.slice(0, 40).entries()) {
        await s.rpc("addPhoto", new Int(Number(advertId)), l.number, {
          data: new Base64(await imageBytes(im.url)),
          main: new Int(i === 0 ? 1 : 0),
          alt: im.alt ?? l.title,
          photo_rkid: `${l.number}-${i + 1}`,
        });
      }
      return { state: "live", remoteId: advertId, payload: preview, message: `Inzerát ${advertId}, ${l.images.length} fotek.` };
    } finally {
      await s.close();
    }
  },

  async remove(l, remoteId): Promise<SyncResult> {
    if (!this.configured()) return { state: "dry_run", message: "Zkušební režim: inzerát by byl stažen ze Sreality." };
    const s = new Session(Number(process.env.SREALITY_CLIENT_ID), process.env.SREALITY_PASSWORD!, process.env.SREALITY_SOFTWARE_KEY!);
    await s.open();
    try {
      await s.rpc("delAdvert", new Int(Number(remoteId ?? 0)), l.number);
      return { state: "removed", remoteId };
    } finally {
      await s.close();
    }
  },
};
