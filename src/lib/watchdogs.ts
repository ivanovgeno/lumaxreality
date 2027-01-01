import "server-only";
import { siteUrl } from "./seo";
import crypto from "node:crypto";
import { db } from "./db";
import { findListings, type Listing } from "./listings";
import { parseSearch } from "./search";
import { eurRate } from "./rates";
import { mailConfigured, sendMail } from "./mail";
import { CATEGORIES, OFFERS, COUNTRIES } from "./codebook";

/* "Hlídací pes": a buyer leaves an e-mail with a search and hears about new listings that match it.
   The list doubles as the office's buyer database ("40 people want a flat in Jaroměř"). */

export type Watchdog = {
  id: number;
  email: string;
  name: string | null;
  query: string;
  label: string;
  source: "search" | "reserved";
  listing_id: number | null;
  token: string;
  active: number;
  /** the owner of the address pressed the button in our e-mail; nothing is sent before that */
  confirmed_at: string | null;
  last_sent_at: string | null;
  created_at: string;
};

const KEYS = ["country", "offer", "category", "place", "price"] as const;

/** Keeps only the parts of a search that describe what the buyer wants (no sorting, paging, availability). */
export function cleanQuery(raw: Record<string, string | undefined>): string {
  const u = new URLSearchParams();
  for (const k of KEYS) if (raw[k]) u.set(k, String(raw[k]).slice(0, 120));
  return u.toString();
}

export function describeQuery(query: string): string {
  const { filter } = parseSearch(Object.fromEntries(new URLSearchParams(query)));
  const parts: string[] = [];
  parts.push(filter.category ? CATEGORIES[filter.category] : "Všechny nemovitosti");
  if (filter.offer) parts.push(OFFERS[filter.offer].toLowerCase());
  if (filter.region ?? filter.city) parts.push((filter.region ?? filter.city)!);
  else if (filter.country) parts.push(COUNTRIES[filter.country]);
  const cur = filter.priceCurrency === "EUR" ? "€" : "Kč";
  if (filter.priceMax) parts.push(`do ${filter.priceMax.toLocaleString("cs-CZ")} ${cur}`);
  if (filter.priceMin) parts.push(`nad ${filter.priceMin.toLocaleString("cs-CZ")} ${cur}`);
  return parts.join(" · ");
}

export function addWatchdog(w: { email: string; name?: string | null; query: string; source: Watchdog["source"]; listing_id?: number | null }) {
  const existing = db()
    .prepare("SELECT id FROM watchdogs WHERE email = ? AND query = ? AND active = 1")
    .get(w.email, w.query) as { id: number } | undefined;
  if (existing) return existing.id;
  const r = db()
    .prepare("INSERT INTO watchdogs (email, name, query, label, source, listing_id, token) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(w.email, w.name ?? null, w.query, describeQuery(w.query), w.source, w.listing_id ?? null, crypto.randomBytes(18).toString("base64url"));
  return Number(r.lastInsertRowid);
}

export function watchdogByToken(token: string): Watchdog | null {
  const w = db().prepare("SELECT * FROM watchdogs WHERE token = ?").get(token) as Watchdog | undefined;
  return w ? { ...w } : null;
}

export function unsubscribe(token: string): Watchdog | null {
  const w = db().prepare("SELECT * FROM watchdogs WHERE token = ?").get(token) as Watchdog | undefined;
  if (!w) return null;
  db().prepare("UPDATE watchdogs SET active = 0 WHERE id = ?").run(w.id);
  return { ...w };
}

/** True only when the address is confirmed by whoever reads its mail. */
export function confirmWatchdog(token: string): boolean {
  return db().prepare("UPDATE watchdogs SET confirmed_at = COALESCE(confirmed_at, datetime('now')) WHERE token = ? AND active = 1").run(token).changes > 0;
}

export function getWatchdog(id: number): Watchdog | null {
  const w = db().prepare("SELECT * FROM watchdogs WHERE id = ?").get(id) as Watchdog | undefined;
  return w ? { ...w } : null;
}

/** The letter that asks the owner of the address whether they really want our listings. */
export function confirmMail(w: Watchdog) {
  return {
    subject: "Potvrďte, že chcete nové nabídky od LUMAX Reality",
    text: [
      "Dobrý den,",
      "",
      `na našem webu někdo s touto adresou požádal o nové nabídky podle hledání: ${w.label}.`,
      "",
      "Jste to vy? Potvrďte to prosím tady:",
      `${siteUrl()}/hlidaci-pes/potvrdit?t=${w.token}`,
      "",
      "Pokud ne, nemusíte dělat nic. Bez potvrzení vám nabídky posílat nebudeme.",
      "",
      "LUMAX Reality",
    ].join("\n"),
  };
}

export function setWatchdogActive(id: number, active: boolean) {
  db().prepare("UPDATE watchdogs SET active = ? WHERE id = ?").run(active ? 1 : 0, id);
}

export function markSent(id: number) {
  db().prepare("UPDATE watchdogs SET last_sent_at = datetime('now') WHERE id = ?").run(id);
}

export function allWatchdogs(): Watchdog[] {
  return db()
    .prepare("SELECT * FROM watchdogs ORDER BY active DESC, created_at DESC, id DESC")
    .all()
    .map((r) => ({ ...r })) as Watchdog[];
}

/** Listings published since the buyer last heard from us that match the search. */
const stamp = (s: string) => s.replace("T", " ").slice(0, 19);

/** rate: CZK per EUR, so a listing priced in the other currency still counts against the price limit. */
export function newMatches(w: Watchdog, rate?: number | null): Listing[] {
  const { filter } = parseSearch(Object.fromEntries(new URLSearchParams(w.query)));
  const since = stamp(w.last_sent_at ?? w.created_at);
  return findListings({ ...filter, eurRate: rate ?? undefined, statuses: ["active"] }).filter((l) => stamp(l.published_at ?? l.created_at) > since);
}

/* ---------- sending ---------- */

const site = siteUrl;

export function digest(w: Watchdog, items: Listing[]) {
  const n = items.length;
  const subject = n === 1 ? `Nová nabídka: ${items[0].title}` : `${n} ${n <= 4 ? "nové nabídky" : "nových nabídek"} podle vašeho hledání`;
  const lines = items.map((l) => `• ${l.title}\n  ${site()}/nemovitost/${l.slug}`);
  const text = [
    "Dobrý den,",
    "",
    `podle vašeho hledání (${w.label}) máme ${items.length === 1 ? "novou nabídku" : "nové nabídky"}:`,
    "",
    ...lines,
    "",
    "Rádi vám je ukážeme. Stačí odpovědět na tento e-mail.",
    "",
    "LUMAX Reality",
    "",
    `Nechcete už tyto zprávy dostávat? Odhlásit se můžete zde: ${site()}/hlidaci-pes/odhlasit?t=${w.token}`,
  ].join("\n");
  return { subject, text };
}

export async function sendDigests(): Promise<{ sent: number; skipped: number; errors: string[]; dryRun: boolean }> {
  const dryRun = !mailConfigured();
  let sent = 0;
  let skipped = 0;
  const errors: string[] = [];
  const rate = await eurRate();
  for (const w of allWatchdogs().filter((x) => x.active && x.confirmed_at)) {
    const items = newMatches(w, rate);
    if (!items.length) {
      skipped++;
      continue;
    }
    if (dryRun) {
      skipped++;
      continue;
    }
    const { subject, text } = digest(w, items);
    try {
      await sendMail(w.email, subject, text);
      markSent(w.id);
      sent++;
    } catch (e) {
      errors.push(`${w.id}: ${(e as Error).message}`);
    }
  }
  return { sent, skipped, errors, dryRun };
}

/** For good, when a person asks to be erased. */
export const deleteWatchdog = (id: number) => db().prepare("DELETE FROM watchdogs WHERE id = ?").run(id);
