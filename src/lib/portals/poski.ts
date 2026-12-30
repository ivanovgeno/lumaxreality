import crypto from "node:crypto";
import path from "node:path";
import { createRequire } from "node:module";
import { db } from "../db";
import { okresOf } from "../geocode";
import type { Listing } from "../listings";
import { youtubeId } from "../media";
import { office } from "../office";
import { explain, poskiImportConfigured, rows, sameId, withPoski, type PoskiAdvertRow, type PoskiSeller } from "../poski/client";
import { regionOf } from "../regions";
import type { PortalAdapter, SyncResult } from "./types";
import { Base64, Double, Int, type RpcValue } from "./xmlrpc";
import { RpcError, imageBytes, srealityAdvert, type Session } from "./sreality";

/*
  Poski REAL, direction website → Poski ("Pravidelný import", import interface v1, XML-RPC).
  Documentation: https://export-test.poskireal.cz/import/v1/ — the same calls as the Sreality import
  (getHash, login, addAdvert, addPhoto …) with Poski's own field list.
  Access is issued by Poski support (podpora@poski.com): the interface URL, client ID, password and import key.
  Set POSKI_IMPORT_URL, POSKI_CLIENT_ID, POSKI_PASSWORD, POSKI_SOFTWARE_KEY; until then every sync is a dry run
  and the admin shows exactly what would be sent.
  Poski is also the office's archive, so nothing is ever deleted there: a listing taken off the web is only switched off.
*/

const MAX_PHOTOS = 30; // limits of the interface: count, size, resolution
const MAX_BYTES = 5_242_880;
const MIN_W = 480;
const MIN_H = 360;
const LIFETIME_90_DAYS = 4; // the scheduler renews it, see poski/jobs.ts

/** Sreality field names Poski does not take, or takes under another name. */
const NOT_IN_POSKI = ["advert_name", "advert_price_hidden", "locality_country", "extra_info_url", "video_url", "seller_rkid", "elevator"];

function rooms(l: Listing): number | null {
  const d = l.disposition ?? l.title.match(/\b\d\s*\+\s*(?:kk|\d)/i)?.[0] ?? null;
  if (!d) return null;
  const n = Number(d.match(/^\d/)?.[0]);
  return n ? Math.min(n, 5) : 6;
}

export function poskiAdvert(l: Listing, okres: string | null = null): Record<string, RpcValue> {
  const a = srealityAdvert(l);
  for (const k of NOT_IN_POSKI) delete a[k];
  const has = (f: Listing["features"][number]) => l.features.includes(f);
  a.title = l.title;
  a.advert_code = l.number;
  a.advert_lifetime = new Int(LIFETIME_90_DAYS);
  a.advert_price = new Double(l.price_hidden || !l.price ? 0 : l.price);
  a.user_status = l.status === "active" || l.status === "reserved";
  if (l.status === "reserved") a.extra_info = new Int(1);
  if (l.status === "sold") a.extra_info = new Int(2);
  if (l.price_hidden || !l.price) a.advert_price_text_note = l.price_note || "Cena na vyžádání";
  if (l.description_en) a.description_en = l.description_en;
  // the interface wants true/false for these, also when the answer is no
  Object.assign(a, { balcony: has("balcony"), basin: has("pool"), cellar: has("cellar"), garage: has("garage"), loggia: false, parking_lots: has("parking"), terrace: has("terrace") });
  if (has("lift")) a.elevator = new Int(1);
  const r = l.category === "flat" || l.category === "house" ? rooms(l) : null;
  if (r) a.advert_room_count = new Int(r);
  if (l.category === "house" && l.floors_total) a.object_type = new Int(l.floors_total > 1 ? 2 : 1);
  if (l.country === "CZ") {
    a.locality_region = regionOf(l) ?? "";
    a.locality_district = okres ?? "";
  } else {
    a.locality_eurostat = l.country;
    a.locality_region = l.region ?? l.city;
  }
  const street = !!l.street && !l.hide_street;
  a.locality_accuracy_level = street ? "UL" : "OB";
  if (!street) {
    // a hidden street must not be readable from the coordinates
    delete a.locality_latitude;
    delete a.locality_longitude;
  }
  if (l.year_built) a.object_age = new Int(l.year_built); // Poski: the year of construction, not the age
  const yt = l.video_url ? youtubeId(l.video_url) : null;
  if (yt) a.video_youtube = yt;
  return a;
}

/** Poski takes JPG only, at least 480×360 and at most 5 MB: convert whatever the listing holds. */
async function asJpeg(url: string): Promise<Buffer | null> {
  // loaded at runtime so the bundler does not link the native module (fails on some Windows drives)
  const sharp = createRequire(path.join(process.cwd(), "package.json"))(["sh", "arp"].join("")) as typeof import("sharp").default;
  const img = sharp(await imageBytes(url)).rotate();
  const meta = await img.metadata();
  if ((meta.width ?? 0) < MIN_W || (meta.height ?? 0) < MIN_H) return null;
  for (const [size, quality] of [[2400, 85], [2000, 75], [1600, 70]]) {
    const out = await img.clone().resize({ width: size, height: size, fit: "inside", withoutEnlargement: true }).jpeg({ quality }).toBuffer();
    if (out.length <= MAX_BYTES) return out;
  }
  return null;
}

/** The seller account in Poski: the broker by e-mail or name, else the office itself. Accounts are never created from here, Poski may charge for them. */
async function sellerOf(s: Session, l: Listing): Promise<{ id: number; note: string }> {
  const all = rows<PoskiSeller>((await s.rpc("listSeller")).output);
  const low = (x?: string | null) => (x ?? "").trim().toLowerCase();
  const by = (email: string, name?: string) => all.find((x) => low(x.client_login) === low(email)) ?? (name ? all.find((x) => low(x.client_name) === low(name)) : undefined);
  const own = by(l.broker_email, l.broker_name);
  if (own) return { id: own.seller_id, note: "" };
  const main = by(office().email) ?? (all.length === 1 ? all[0] : undefined);
  if (main) return { id: main.seller_id, note: ` Makléř ${l.broker_name} v Poski není, nabídka je tam vedená na ${main.client_name || main.client_login}.` };
  throw new Error(`V Poski není makléř s e-mailem ${l.broker_email}. Založte ho tam se stejným e-mailem.`);
}

/** Which advert in Poski this listing is; null = a new one. */
async function advertIdOf(s: Session, l: Listing, remoteId: string | null): Promise<string | null> {
  if (remoteId) return remoteId;
  if (l.poski_id) return l.poski_id; // came from Poski and was taken over
  const there = rows<PoskiAdvertRow>((await s.rpc("listAdvert")).output);
  const mine = there.find((x) => x.advert_rkid && x.advert_rkid === l.number);
  if (mine) return String(mine.advert_id);
  // the listings captured from the old website carry Poski's numbers; before the first import nobody has paired them yet
  const paired = db().prepare("SELECT 1 FROM poski_runs WHERE kind = 'import' AND ok = 1 LIMIT 1").get();
  if (!paired && there.some((x) => sameId(x.advert_id, l.number)))
    throw new Error(`V Poski už je nabídka č. ${l.number}. Nejdřív načtěte nabídky z Poski, ať se spárují a nevznikne tam podruhé.`);
  return null;
}

async function sendPhotos(s: Session, advertId: string, l: Listing): Promise<string> {
  const id = new Int(Number(advertId));
  type Row = { photo_id: number; photo_rkid?: string; order?: number };
  const there = rows<Row>((await s.rpc("listPhoto", id, l.number)).output).sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
  const rkid = (url: string) => `${l.number}-${crypto.createHash("sha1").update(url).digest("hex").slice(0, 12)}`;
  const wanted = l.images.slice(0, MAX_PHOTOS).map((im) => ({ ...im, rkid: rkid(im.url) }));
  const same = (list: { rkid: string }[]) => list.length === there.length && list.every((w, i) => w.rkid === there[i].photo_rkid);
  if (same(wanted)) return `${there.length} fotek beze změny.`;

  const ready: { rkid: string; alt: string; data: Buffer }[] = [];
  let failed = 0;
  for (const w of wanted) {
    try {
      const data = await asJpeg(w.url);
      if (data) ready.push({ rkid: w.rkid, alt: w.alt ?? l.title, data });
      else failed++;
    } catch {
      failed++;
    }
  }
  const left = failed ? ` ${failed} vynecháno (malé nebo nedostupné).` : "";
  if (same(ready)) return `${there.length} fotek beze změny.${left}`;
  // nothing could be read: keep what Poski has rather than empty the listing
  if (wanted.length && !ready.length) return `Fotky se nepodařilo načíst, v Poski zůstaly původní.`;
  for (const p of there) await s.rpc("delPhoto", new Int(p.photo_id), p.photo_rkid ?? "");
  let sent = 0;
  let refused = 0;
  for (const p of ready) {
    try {
      await s.rpc("addPhoto", id, l.number, { data: new Base64(p.data), main: new Int(sent === 0 ? 1 : 0), order: new Int(sent + 1), alt: p.alt, photo_rkid: p.rkid });
      sent++;
    } catch (e) {
      // a duplicate or refused photo must not stop the rest; a lost login must
      if (!(e instanceof RpcError) || ![410, 412, 414, 450, 451, 476].includes(e.status)) throw e;
      refused++;
    }
  }
  return `Odesláno ${sent} fotek.${refused ? ` Poski odmítla ${refused}.` : ""}${left}`;
}

export const poski: PortalAdapter = {
  key: "poski",
  kind: "push",
  configured: poskiImportConfigured,

  async upsert(l, remoteId = null): Promise<SyncResult> {
    if (l.source === "poski") return { state: "skipped", message: "Inzerát se spravuje přímo v Poski REAL." };
    const okres = l.country === "CZ" ? await okresOf(l.city, regionOf(l)) : null;
    const advert = poskiAdvert(l, okres);
    const preview = {
      advert: JSON.parse(JSON.stringify(advert, (_k, v) => (v instanceof Int || v instanceof Double ? v.value : v))),
      photos: l.images.slice(0, MAX_PHOTOS).map((i) => i.url),
    };
    if (!poskiImportConfigured()) return { state: "dry_run", payload: preview, message: "Čeká na přístup k importu Poski REAL, viz Administrace → Poski REAL." };
    if (l.country === "CZ" && !advert.locality_region) throw new Error("Poski potřebuje kraj, vyberte ho u inzerátu.");
    if (l.country === "CZ" && !okres) throw new Error(`Poski potřebuje okres a k obci ${l.city} se ho nepodařilo zjistit. Zkontrolujte název obce.`);
    return withPoski(async (s) => {
      const known = await advertIdOf(s, l, remoteId);
      const seller = await sellerOf(s, l);
      const send = (id: string | null) =>
        // extra_info null clears an earlier "rezervováno"
        s.rpc("addAdvert", { ...advert, seller_id: new Int(seller.id), ...(id ? { advert_id: new Int(Number(id)), extra_info: advert.extra_info ?? null } : {}) });
      let r;
      try {
        r = await send(known);
      } catch (e) {
        if (!(known && e instanceof RpcError && e.status === 404)) throw e;
        r = await send(null); // deleted in Poski by hand: found it again
      }
      const out = rows<{ advert_id?: number }>(r.output)[0];
      const advertId = String(out?.advert_id ?? known ?? "");
      if (!advertId) throw new Error("Poski nabídku přijala, ale nevrátila její číslo.");
      let photos: string;
      try {
        photos = await sendPhotos(s, advertId, l);
      } catch (e) {
        // the advert exists: its number must not get lost, or the next attempt would create a second one
        return { state: "error", remoteId: advertId, payload: preview, message: `Nabídka je v Poski jako ${advertId}, fotky se ale neposlaly: ${explain(e)}` };
      }
      const note = r.status === 202 || r.status === 203 ? " Adresu zkontrolujte v Poski." : "";
      return { state: "live", remoteId: advertId, payload: preview, message: `V Poski jako ${advertId}. ${photos}${seller.note}${note}` };
    });
  },

  async remove(l, remoteId): Promise<SyncResult> {
    if (l.source === "poski") return { state: "skipped", message: "Inzerát se spravuje přímo v Poski REAL." };
    if (!poskiImportConfigured()) return { state: "dry_run", message: "Zkušební režim: inzerát by se v Poski REAL vypnul." };
    const id = remoteId ?? l.poski_id;
    if (!id) return { state: "removed", message: "V Poski nikdy nebyl." };
    const okres = l.country === "CZ" ? await okresOf(l.city, regionOf(l)) : null;
    const advert = { ...poskiAdvert(l, okres), user_status: false, advert_id: new Int(Number(id)) };
    return withPoski(async (s) => {
      try {
        const seller = await sellerOf(s, l);
        await s.rpc("addAdvert", { ...advert, seller_id: new Int(seller.id) });
      } catch (e) {
        if (!(e instanceof RpcError && e.status === 404)) throw e;
        return { state: "removed", remoteId: id, message: "V Poski už není." };
      }
      return { state: "removed", remoteId: id, message: l.status === "sold" ? "V Poski označeno jako prodané a vypnuté." : "V Poski vypnuto, nabídka tam zůstala uložená." };
    });
  },
};
