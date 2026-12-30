import "server-only";
import { db } from "./db";
import { TRACKING_KEYS, type Tracking, type TrackingKey } from "./tracking";
import { CONTACT, PEOPLE } from "@/components/site";
import captured from "../../data/content.json";

/* Web content the office edits in the admin (Administrace → Web). Nothing here is invented:
   every block stays hidden on the website until the office fills it in. */

export type Review = { author: string; rating: number; text: string; date: string };
export type Reviews = { rating: number | null; count: number | null; url: string; items: Review[] };

export type Stat = { value: string; label: string };

/** url: an uploaded video under /media, or an Instagram / TikTok / YouTube link */
export type Reel = { url: string; title: string };

export type Mortgage = {
  rate: number | null; // % p.a., the calculator stays hidden until it is set
  ltv: number; // default loan-to-value, %
  years: number;
  advisor: string;
  phone: string;
  url: string;
};

export type CaseStudy = {
  listing_id: number | null; // a realised listing whose photos and video tell the story
  title: string;
  story: string;
  before: string[]; // photos before the preparation
  facts: Stat[]; // e.g. "34 dní" / "od zveřejnění po rezervaci"
  quote: string;
  quote_author: string;
};

/** The large photo on O nás and on the homepage; url is an upload under /media. */
export type TeamPhoto = { url: string | null };

/** A team member without an account; hidden = kept in the admin, not shown on the web. */
export type Person = { key: string; name: string; title: string; phone: string; email: string; photo_url: string | null; hidden: boolean };

/** Contacts of the office. The company name, its IČO and the register entry stay in the code, they belong to the legal texts. */
export type Office = { phone: string; email: string; street: string; city: string; lat: number; lng: number; facebook: string; instagram: string; tiktok: string };

type Shape = { office: Office; people: Person[];  team: TeamPhoto; reviews: Reviews; stats: Stat[]; reels: Reel[]; mortgage: Mortgage; case: CaseStudy; tracking: Tracking };

/** Until the office saves its own values, the IDs may come from the environment (TRACKING_GA4, TRACKING_META …);
    that survives a server whose database resets, like the free test copy. */
const trackingEnv = () =>
  Object.fromEntries(TRACKING_KEYS.map((k) => [k, process.env[`TRACKING_${k.toUpperCase()}`]?.trim() ?? ""])) as Record<TrackingKey, string>;

const DEFAULTS: Shape = {
  office: {
    phone: CONTACT.phone,
    email: CONTACT.email,
    street: CONTACT.street,
    city: CONTACT.city,
    lat: CONTACT.spot.lat,
    lng: CONTACT.spot.lng,
    facebook: CONTACT.facebook,
    instagram: CONTACT.instagram,
    tiktok: CONTACT.tiktok,
  },
  people: PEOPLE.map((p) => ({ key: p.key, name: p.name, title: p.title, phone: p.phone ?? "", email: p.email ?? "", photo_url: p.photo_url ?? null, hidden: false })),
  team: { url: null },
  reviews: captured.reviews, // the real Google reviews; what the office saves in the admin replaces them
  stats: [],
  reels: [],
  mortgage: { rate: null, ltv: 80, years: 30, advisor: "", phone: "", url: "" },
  case: { listing_id: null, title: "", story: "", before: [], facts: [], quote: "", quote_author: "" },
  tracking: trackingEnv(),
};

export type ContentKey = keyof Shape;

export function getContent<K extends ContentKey>(key: K): Shape[K] {
  const row = db().prepare("SELECT value FROM site_content WHERE key = ?").get(key) as { value: string } | undefined;
  if (!row) return structuredClone(DEFAULTS[key]);
  try {
    const v = JSON.parse(row.value);
    const d = DEFAULTS[key];
    return (Array.isArray(d) ? (Array.isArray(v) ? v : d) : { ...d, ...v }) as Shape[K];
  } catch {
    return structuredClone(DEFAULTS[key]);
  }
}

/** Has the office saved this part, or is it still the starting content? */
export const hasContent = (key: ContentKey) => !!db().prepare("SELECT 1 FROM site_content WHERE key = ?").get(key);

export function setContent<K extends ContentKey>(key: K, value: Shape[K]) {
  db()
    .prepare(
      "INSERT INTO site_content (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    )
    .run(key, JSON.stringify(value));
}

/** Monthly annuity payment. */
export function monthlyPayment(loan: number, ratePct: number, years: number): number {
  const n = years * 12;
  const r = ratePct / 100 / 12;
  if (!r) return loan / n;
  return (loan * r) / (1 - Math.pow(1 + r, -n));
}

/* ---------- reels: what a pasted link points to ---------- */

export type ReelSource =
  | { kind: "file"; src: string }
  | { kind: "instagram"; embed: string; href: string }
  | { kind: "tiktok"; embed: string; href: string }
  | { kind: "youtube"; embed: string; href: string };

export function reelSource(url: string): ReelSource | null {
  const u = url.trim();
  if (u.startsWith("/media/")) return { kind: "file", src: u };
  const ig = u.match(/instagram\.com\/(?:[\w.]+\/)?(?:reel|reels|p)\/([\w-]+)/i);
  if (ig) return { kind: "instagram", embed: `https://www.instagram.com/reel/${ig[1]}/embed`, href: `https://www.instagram.com/reel/${ig[1]}/` };
  const tt = u.match(/tiktok\.com\/@[\w.]+\/video\/(\d+)/i);
  if (tt) return { kind: "tiktok", embed: `https://www.tiktok.com/embed/v2/${tt[1]}`, href: u };
  const yt = u.match(/(?:youtube\.com\/(?:shorts\/|watch\?(?:.*&)?v=|embed\/)|youtu\.be\/)([\w-]{11})/i);
  if (yt) return { kind: "youtube", embed: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0&modestbranding=1&autoplay=1`, href: `https://www.youtube.com/shorts/${yt[1]}` };
  return null;
}
