import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { ImageResponse } from "next/og";
import { findListings, type Listing } from "./listings";
import { formatPrice, mainArea, place } from "./format";
import { imageBytes } from "./portals/sreality";
import { team } from "./team";
import { OFFERS } from "./codebook";

/* The picture shown when a link is shared (WhatsApp, Facebook, Messenger, e-mail): the logo and a headline on black,
   next to a photo of what the page is about. 1200 × 630, JPG, because WhatsApp drops large files and WebP. */

export type Preview = { title: string; note?: string; price?: string; photos: string[] };

const W = 1200;
const H = 630;
const PANEL = 500;
const GAP = 4;
const GOLD = "#dbc294";

/** Up to n photos, the two markets taking turns. */
function offerPhotos(n: number): string[] {
  const of = (country: "CZ" | "EG") => findListings({ country, statuses: ["active"], limit: 12 }).flatMap((l) => (l.images[0] ? [l.images[0].url] : []));
  const [cz, eg] = [of("CZ"), of("EG")];
  return [...new Set(cz.flatMap((u, i) => [u, eg[i]]).filter(Boolean))].slice(0, n);
}

export const donePhotos = () => [...new Set(findListings({ statuses: ["sold"] }).flatMap((l) => (l.images[0] ? [l.images[0].url] : [])))].slice(0, 4);

const PAGES: Record<string, () => Preview> = {
  web: () => ({ title: "Maximum pro váš domov", note: "Nemovitosti v Česku a v Egyptě", photos: ["/photos/hero-cz.webp", "/photos/hero-eg.webp"] }),
  nabidka: () => ({ title: "Nabídka nemovitostí", note: "Česko a Egypt, prodej a pronájem", photos: offerPhotos(4) }),
  cesko: () => ({ title: "Bydlení v České republice", note: "Domy, byty a pozemky", photos: ["/photos/cesko.webp"] }),
  egypt: () => ({ title: "Bydlení u Rudého moře", note: "Apartmány a vily v Egyptě", photos: ["/photos/egypt-promenada.webp"] }),
  "chci-prodat": () => ({ title: "Prodejte s klidem. Zbytek je na nás.", note: "Odhad ceny zdarma", photos: ["/photos/chci-prodat.webp"] }),
  "jak-prodavame": () => ({ title: "Jak prodáváme nemovitosti", note: "Vlastní foto, video a dron", photos: ["/photos/jak-prodavame.webp"] }),
  sluzby: () => ({ title: "Naše služby", note: "Od odhadu ceny po předání klíčů", photos: ["prodej", "priprava", "inzerce", "pronajem"].map((s) => `/photos/sluzby/${s}.webp`) }),
  realizovano: () => ({ title: "Realizované obchody", note: "Prodané a pronajaté nemovitosti", photos: donePhotos() }),
  "o-nas": () => ({ title: "Lidé z LUMAX Reality", note: "Realitní kancelář z Jaroměře", photos: team().flatMap((m) => (m.photo_url ? [m.photo_url] : [])).slice(0, 4) }),
  "obchodni-podminky": () => ({ title: "Obchodní podmínky", photos: [] }),
  "ochrana-osobnich-udaju": () => ({ title: "Ochrana osobních údajů", photos: [] }),
  "zasady-cookies": () => ({ title: "Zásady cookies", photos: [] }),
  "pouceni-spotrebitele": () => ({ title: "Poučení spotřebitele", photos: [] }),
  "oznamovaci-system": () => ({ title: "Vnitřní oznamovací systém", photos: [] }),
};

const ofListing = (l: Listing): Preview => ({
  title: l.title,
  price: formatPrice(l),
  note: [OFFERS[l.offer], place(l), l.title.includes("m²") ? null : mainArea(l)].filter(Boolean).join(" · "),
  photos: l.images[0] ? [l.images[0].url] : [],
});

/** What the address stands for; null for an unknown page or a listing that is not on offer. */
export function previewOf(key: string[]): Preview | null {
  if (key.length === 1) return Object.hasOwn(PAGES, key[0]) ? PAGES[key[0]]() : null;
  if (key.length !== 2 || key[0] !== "nemovitost") return null;
  const l = findListings({ statuses: ["active"] }).find((x) => x.number === key[1]);
  return l ? ofListing(l) : null;
}

/** Short mark of the photos in a picture, for its address. */
export const photoMark = (photos: string[]) => {
  let h = 0;
  for (const c of photos.join("|")) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h.toString(36);
};

// loaded at runtime so the bundler does not link the native module (fails on some Windows drives)
const sharp = () => createRequire(path.join(process.cwd(), "package.json"))(["sh", "arp"].join("")) as typeof import("sharp").default;

const read = (...p: string[]) => fs.readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), ...p));
let assets: { logo: string; playfair: Buffer; montserrat: Buffer } | null = null;
const load = () =>
  (assets ??= {
    logo: `data:image/png;base64,${read("public", "brand", "logo-lumax.png").toString("base64")}`,
    playfair: read("src", "assets", "fonts", "PlayfairDisplay-SemiBold.ttf"),
    montserrat: read("src", "assets", "fonts", "Montserrat-Medium.ttf"),
  });

/** Czech line breaks: a one-letter preposition, a number and a dash stay with their neighbour. */
const tie = (t: string) =>
  t
    .replace(/(?<=^|[\s\u00a0])([aikosuvz])\s/giu, "$1\u00a0")
    .replace(/(\d)\s(?=\d{3}(?!\d)|m²)/g, "$1\u00a0")
    .replace(/\s–/g, "\u00a0–");

type Cell = { x: number; y: number; w: number; h: number };

/** One photo fills the space, two stand side by side, four make a grid. Three would leave a hole, so two are taken. */
function cells(n: number): Cell[] {
  const w = W - PANEL;
  const half = (w - GAP) / 2;
  const row = (H - GAP) / 2;
  if (n === 1) return [{ x: 0, y: 0, w, h: H }];
  if (n < 4) return [0, 1].map((i) => ({ x: i * (half + GAP), y: 0, w: half, h: H }));
  return [0, 1, 2, 3].map((i) => ({ x: (i % 2) * (half + GAP), y: Math.floor(i / 2) * (row + GAP), w: half, h: row }));
}

async function photo(url: string, w: number, h: number): Promise<string | null> {
  try {
    const bytes = url.startsWith("/photos/") ? read("public", ...url.split("/").filter(Boolean)) : await imageBytes(url);
    // portraits keep the face, which sits in the upper part
    const position = url.includes("/tym/") || url.includes("makler") ? "top" : "centre";
    const jpg = await sharp()(bytes).rotate().resize(Math.round(w), Math.round(h), { fit: "cover", position }).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  } catch (e) {
    console.error("Náhled, fotka:", (e as Error).message);
    return null;
  }
}

/** complete = false when a photo could not be read; such a picture must not be cached for long. */
export async function drawPreview(p: Preview): Promise<{ jpg: Buffer; complete: boolean }> {
  const a = load();
  const spots = p.photos.length ? cells(p.photos.length) : [];
  const loaded = await Promise.all(spots.map((c, i) => photo(p.photos[i], c.w, c.h)));
  const complete = loaded.every(Boolean);
  const withPhotos = spots.length > 0 && complete;
  const n = p.title.length;
  const size = !withPhotos ? 68 : n <= 26 ? 60 : n <= 45 ? 50 : n <= 62 ? 44 : 38;

  const text = (
    <div style={{ display: "flex", flexDirection: "column", alignItems: withPhotos ? "flex-start" : "center" }}>
      <div style={{ display: "flex", fontFamily: "Playfair", fontSize: size, lineHeight: 1.16, textAlign: withPhotos ? "left" : "center" }}>{tie(p.title)}</div>
      {p.price ? <div style={{ display: "flex", fontFamily: "Montserrat", fontSize: 38, color: GOLD, marginTop: 26 }}>{p.price}</div> : null}
      {p.note ? <div style={{ display: "flex", fontFamily: "Montserrat", fontSize: 24, lineHeight: 1.4, color: "#cfcac0", marginTop: p.price ? 12 : 22 }}>{tie(p.note)}</div> : null}
    </div>
  );
  const png = await new ImageResponse(
    withPhotos ? (
      <div style={{ display: "flex", width: W, height: H, background: "#000", color: "#fff" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: PANEL, height: H, padding: "52px 40px 52px 52px" }}>
          <img src={a.logo} width={270} height={90} alt="" />
          {text}
        </div>
        <div style={{ display: "flex", position: "relative", width: W - PANEL, height: H }}>
          {spots.map((c, i) => (
            <img key={i} src={loaded[i]!} width={c.w} height={c.h} alt="" style={{ position: "absolute", left: c.x, top: c.y }} />
          ))}
        </div>
      </div>
    ) : (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: W, height: H, padding: 80, gap: 64, background: "#000", color: "#fff" }}>
        <img src={a.logo} width={420} height={140} alt="" />
        {text}
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Playfair", data: a.playfair, weight: 600, style: "normal" },
        { name: "Montserrat", data: a.montserrat, weight: 500, style: "normal" },
      ],
    },
  ).arrayBuffer();
  return { jpg: await sharp()(Buffer.from(png)).jpeg({ quality: 84, mozjpeg: true }).toBuffer(), complete };
}
