import path from "node:path";
import { createRequire } from "node:module";
import type { Listing } from "../listings";
import { youtubeId } from "../media";
import type { PortalAdapter, SyncResult } from "./types";
import { Base64, Int, type RpcValue } from "./xmlrpc";
import { Session, imageBytes, srealityAdvert } from "./sreality";

/*
  Poski REAL, direction website → Poski ("Pravidelný import", import interface v1, XML-RPC).
  Documentation: https://export-test.poskireal.cz/import/v1/ — the same calls as the Sreality import
  (getHash, login, addAdvert, addPhoto, delAdvert …) with Poski's own field list.
  Access is issued by Poski support (podpora@poski.com): the interface URL, client ID, password and import key.
  Set POSKI_IMPORT_URL, POSKI_CLIENT_ID, POSKI_PASSWORD, POSKI_SOFTWARE_KEY; until then every sync is a dry run
  and the admin shows exactly what would be sent.
*/

const MAX_PHOTOS = 30; // Poski import limit
const MIN_W = 480;
const MIN_H = 360;

/** Sreality field names Poski does not take, or takes under another name. */
const NOT_IN_POSKI = ["advert_name", "advert_price_hidden", "locality_country", "extra_info_url", "object_age", "video_url"];

export function poskiAdvert(l: Listing): Record<string, RpcValue> {
  const a = srealityAdvert(l);
  for (const k of NOT_IN_POSKI) delete a[k];
  a.title = l.title;
  a.advert_code = l.number;
  a.user_status = true;
  if (l.status === "reserved") a.extra_info = new Int(1);
  // Poski requires region, district and municipality; it resolves the rest of the address itself (status 202/203)
  a.locality_region = l.region ?? "";
  a.locality_district = l.city; // our "district" is the part of town, not the okres; Poski resolves the okres from the address
  a.locality_city = l.city;
  if (l.country !== "CZ") a.locality_eurostat = l.country;
  if (l.year_built) a.acceptance_year = new Int(l.year_built);
  const yt = l.video_url ? youtubeId(l.video_url) : null;
  if (yt) a.video_youtube = yt;
  if (l.broker_email) a.seller_rkid = l.broker_email.toLowerCase();
  return a;
}

/** Poski takes JPG only, at least 480×360 and at most 5 MB: convert whatever the listing holds. */
async function asJpeg(url: string): Promise<Buffer | null> {
  // loaded at runtime so the bundler does not link the native module (fails on some Windows drives)
  const sharp = createRequire(path.join(process.cwd(), "package.json"))(["sh", "arp"].join("")) as typeof import("sharp").default;
  const img = sharp(await imageBytes(url)).rotate();
  const meta = await img.metadata();
  if ((meta.width ?? 0) < MIN_W || (meta.height ?? 0) < MIN_H) return null;
  return img.resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
}

const configured = () =>
  Boolean(process.env.POSKI_IMPORT_URL && process.env.POSKI_CLIENT_ID && process.env.POSKI_PASSWORD && process.env.POSKI_SOFTWARE_KEY);

function session() {
  return new Session(Number(process.env.POSKI_CLIENT_ID), process.env.POSKI_PASSWORD!, process.env.POSKI_SOFTWARE_KEY!, process.env.POSKI_IMPORT_URL!);
}

export const poski: PortalAdapter = {
  key: "poski",
  kind: "push",
  configured,

  async upsert(l): Promise<SyncResult> {
    if (l.source === "poski") return { state: "skipped", message: "Inzerát se spravuje přímo v Poski REAL." };
    const advert = poskiAdvert(l);
    const preview = {
      advert: JSON.parse(JSON.stringify(advert, (_k, v) => (v instanceof Int ? v.value : v))),
      photos: l.images.slice(0, MAX_PHOTOS).map((i) => i.url),
    };
    if (!configured()) return { state: "dry_run", payload: preview, message: "Čeká na přístup k importu Poski REAL (POSKI_IMPORT_URL / CLIENT_ID / PASSWORD / SOFTWARE_KEY)." };
    const s = session();
    await s.open();
    try {
      const r = await s.rpc("addAdvert", advert);
      const out = r.output?.[0] as { advert_id: number; advert_url?: string };
      const advertId = String(out.advert_id);
      // replace photos: remove the old set, upload the current order (first = main photo)
      const listed = await s.rpc("listPhoto", new Int(Number(advertId)), l.number);
      for (const p of (listed.output ?? []) as { photo_id: number }[]) await s.rpc("delPhoto", new Int(p.photo_id), "");
      let sent = 0;
      for (const im of l.images.slice(0, MAX_PHOTOS)) {
        const jpg = await asJpeg(im.url);
        if (!jpg) continue;
        await s.rpc("addPhoto", new Int(Number(advertId)), l.number, {
          data: new Base64(jpg),
          main: new Int(sent === 0 ? 1 : 0),
          order: new Int(sent + 1),
          alt: im.alt ?? l.title,
          photo_rkid: `${l.number}-${sent + 1}`,
        });
        sent++;
      }
      const note = r.status === 202 || r.status === 203 ? " Adresu zkontrolujte v Poski REAL." : "";
      return { state: "live", remoteId: advertId, payload: preview, message: `V Poski REAL jako ${advertId}, ${sent} fotek.${note}` };
    } finally {
      await s.close();
    }
  },

  async remove(l, remoteId): Promise<SyncResult> {
    if (l.source === "poski") return { state: "skipped", message: "Inzerát se spravuje přímo v Poski REAL." };
    if (!configured()) return { state: "dry_run", message: "Zkušební režim: inzerát by byl stažen z Poski REAL." };
    const s = session();
    await s.open();
    try {
      await s.rpc("delAdvert", new Int(Number(remoteId ?? 0)), l.number);
      return { state: "removed", remoteId };
    } finally {
      await s.close();
    }
  },
};
