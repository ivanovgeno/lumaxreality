import "server-only";
import crypto from "node:crypto";
import { db } from "./db";
import { findListings, type Listing } from "./listings";
import { propertyFinderFeed, universalFeed } from "./portals/feeds";
import type { Country } from "./codebook";

/* Feeds for further portals: each partner gets an address of its own, so the office sees who downloads and can switch one off. */

export const FEED_FORMATS = { lumax: "Obecné XML (česky)", propertyfinder: "Property Finder (anglicky)" } as const;
export type FeedFormat = keyof typeof FEED_FORMATS;
export type PartnerFeed = { id: number; name: string; format: FeedFormat; country: "" | Country; token: string; active: number; hits: number; last_at: string | null; created_at: string };

export const partnerFeeds = (): PartnerFeed[] => db().prepare("SELECT * FROM partner_feeds ORDER BY name COLLATE NOCASE").all().map((r) => ({ ...r })) as never;
export const getPartnerFeed = (id: number) => partnerFeeds().find((f) => f.id === id) ?? null;

export function savePartnerFeed(f: { id?: number; name: string; format: FeedFormat; country: "" | Country }) {
  if (f.id) db().prepare("UPDATE partner_feeds SET name = ?, format = ?, country = ? WHERE id = ?").run(f.name, f.format, f.country, f.id);
  else db().prepare("INSERT INTO partner_feeds (name, format, country, token) VALUES (?, ?, ?, ?)").run(f.name, f.format, f.country, crypto.randomBytes(12).toString("hex"));
}
export const setPartnerFeedActive = (id: number, on: boolean) => db().prepare("UPDATE partner_feeds SET active = ? WHERE id = ?").run(on ? 1 : 0, id);
export const deletePartnerFeed = (id: number) => db().prepare("DELETE FROM partner_feeds WHERE id = ?").run(id);

/** Listings ticked for the matching XML export, both markets or one. */
const included = (f: Pick<PartnerFeed, "format" | "country">): Listing[] =>
  findListings({ country: f.country || undefined, statuses: ["active", "reserved"] }).filter((l) => l.portals.includes(f.format === "propertyfinder" ? "propertyfinder" : "feed"));
export const feedCount = (f: Pick<PartnerFeed, "format" | "country">) => included(f).length;

export function servePartnerFeed(token: string): string | null {
  const f = db().prepare("SELECT * FROM partner_feeds WHERE token = ? AND active = 1").get(token) as PartnerFeed | undefined;
  if (!f) return null;
  db().prepare("UPDATE partner_feeds SET hits = hits + 1, last_at = datetime('now') WHERE id = ?").run(f.id);
  return f.format === "propertyfinder" ? propertyFinderFeed(included(f)) : universalFeed(included(f));
}
