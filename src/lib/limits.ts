import "server-only";
import crypto from "node:crypto";
import { headers } from "next/headers";
import { db } from "./db";

/* How often one address may try something. Kept in the database, so a restart does not hand out new attempts.
   Addresses and e-mails are stored only as a keyed fingerprint and dropped after a day. */

const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);
const mark = (v: string) => crypto.createHmac("sha256", process.env.ADMIN_SECRET ?? "lumax").update(v.toLowerCase()).digest("base64url").slice(0, 22);

/** The visitor's address. The left end of x-forwarded-for is whatever the visitor wrote, so it is never used. */
export async function visitorIp(): Promise<string> {
  const h = await headers();
  const raw = (process.env.RENDER ? h.get("cf-connecting-ip") : null) ?? h.get("x-forwarded-for")?.split(",").pop() ?? "unknown";
  const ip = raw.trim().replace(/^::ffff:/i, "");
  if (!ip.includes(":")) return ip;
  // one household or server gets a whole IPv6 /64, so the rest of the address says nothing
  const [head, tail] = ip.split("::");
  const a = head.split(":").filter(Boolean);
  const b = tail === undefined ? [] : tail.split(":").filter(Boolean);
  return [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b].slice(0, 4).join(":");
}

/** Counts one attempt; false when this key has used up its attempts in the window. */
export function take(kind: string, who: string, max: number, windowS: number): boolean {
  const k = `${kind}:${mark(who)}`;
  const t = now();
  const d = db();
  d.prepare("DELETE FROM attempts WHERE at < ?").run(t - DAY);
  const n = (d.prepare("SELECT COUNT(*) AS n FROM attempts WHERE k = ? AND at > ?").get(k, t - windowS) as { n: number }).n;
  if (n >= max) return false;
  d.prepare("INSERT INTO attempts (k, at) VALUES (?, ?)").run(k, t);
  return true;
}

/** A successful sign-in wipes its own failures. */
export function forgive(kind: string, who: string) {
  db().prepare("DELETE FROM attempts WHERE k = ?").run(`${kind}:${mark(who)}`);
}
