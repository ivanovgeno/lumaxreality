import "server-only";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { db } from "./db";

import type { Role } from "./roles";
export type { Role };
export type User = {
  id: number;
  email: string;
  name: string;
  phone: string;
  role: Role;
  title: string;
  photo_url: string | null;
  active: number;
  public: number;
  session_epoch: number;
  commission_share: number;
  level_id: number | null;
  created_at: string;
} & Partial<Record<ProfileField, string | null>>;

/** Shown on the web next to the broker. */
export const PUBLIC_FIELDS = ["bio", "languages", "region", "instagram", "facebook", "linkedin", "whatsapp"] as const;
/** Office records the broker keeps up to date too: invoicing for commission payouts, legal qualification and insurance. */
export const RECORD_FIELDS = ["ico", "dic", "address", "bank_account", "qualification_no", "qualification_until", "insurance", "insurance_until"] as const;
/** Only the owner sees and edits these. */
export const OWNER_FIELDS = ["started_at", "internal_note"] as const;
export type ProfileField = (typeof PUBLIC_FIELDS)[number] | (typeof RECORD_FIELDS)[number] | (typeof OWNER_FIELDS)[number];

const BASE = "id, email, name, phone, role, title, photo_url, active, public, session_epoch, commission_share, level_id, created_at";
const COLS = [BASE, ...PUBLIC_FIELDS, ...RECORD_FIELDS, ...OWNER_FIELDS].join(", ");
const PUBLIC_COLS = [BASE, ...PUBLIC_FIELDS].join(", ");

/** Qualification or insurance that has lapsed or lapses within 30 days. */
export function paperWarnings(u: Pick<User, "qualification_until" | "insurance_until" | "role">, today = new Date()): string[] {
  const out: string[] = [];
  const soon = new Date(today.getTime() + 30 * 864e5).toISOString().slice(0, 10);
  const now = today.toISOString().slice(0, 10);
  const check = (d: string | null | undefined, what: string) => {
    if (!d) return;
    if (d < now) out.push(`${what} vypršelo ${d.split("-").reverse().join(". ")}`);
    else if (d <= soon) out.push(`${what} vyprší ${d.split("-").reverse().join(". ")}`);
  };
  check(u.qualification_until, "Osvědčení");
  check(u.insurance_until, "Pojištění");
  return out;
}
const plain = <T,>(r: unknown) => (r ? ({ ...(r as object) } as T) : null);

/* ---------- passwords (scrypt, per-user salt) ---------- */

// off the main thread, so a burst of sign-ins never holds up the website
const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const DUMMY = `scrypt$${Buffer.alloc(16, 7).toString("base64")}$${Buffer.alloc(64, 7).toString("base64")}`;

function firstPassword(pw: string): string {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${crypto.scryptSync(pw, salt, 64).toString("base64")}`;
}

async function hashPassword(pw: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

async function checkPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, salt, key] = stored.split("$");
  if (alg !== "scrypt" || !salt || !key) return false;
  const want = Buffer.from(key, "base64");
  const got = await scrypt(pw, Buffer.from(salt, "base64"), want.length);
  return crypto.timingSafeEqual(want, got);
}

export const MIN_PASSWORD = 10;

/* ---------- first run: the office owner from env, owner of every existing listing ---------- */

let ownerChecked = false;
export function ensureOwner() {
  if (ownerChecked) return;
  const d = db();
  const n = (d.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;
  if (n === 0) {
    const pw = process.env.ADMIN_PASSWORD;
    if (!pw) return; // cannot bootstrap without a password; login explains it
    d.prepare("INSERT INTO users (email, name, phone, role, title, photo_url, password_hash) VALUES (?, ?, ?, 'owner', ?, '/photos/tym/maxmilian-dlabola.webp', ?)").run(
      process.env.ADMIN_EMAIL ?? "dlabola@lumaxreality.cz",
      process.env.ADMIN_NAME ?? "Maxmilian Dlabola",
      process.env.ADMIN_PHONE ?? "+420 733 509 348",
      "jednatel a realitní makléř",
      firstPassword(pw),
    );
  }
  const owner = d.prepare("SELECT id FROM users WHERE role = 'owner' ORDER BY id LIMIT 1").get() as { id: number } | undefined;
  if (owner) d.prepare("UPDATE listings SET broker_id = ? WHERE broker_id IS NULL").run(owner.id);
  ownerChecked = true;
}

/* ---------- queries ---------- */

export function getUser(id: number): User | null {
  ensureOwner();
  return plain<User>(db().prepare(`SELECT ${COLS} FROM users WHERE id = ?`).get(id));
}

export function allUsers(): (User & { listings: number; level_name: string | null })[] {
  ensureOwner();
  return db()
    .prepare(
      `SELECT ${COLS.split(", ").map((c) => "u." + c).join(", ")},
        (SELECT COUNT(*) FROM listings l WHERE l.broker_id = u.id AND l.status IN ('active','reserved')) AS listings,
        (SELECT name FROM levels lv WHERE lv.id = u.level_id) AS level_name
       FROM users u ORDER BY u.role = 'owner' DESC, u.role = 'admin' DESC, u.active DESC, u.name`,
    )
    .all()
    .map((r) => ({ ...r })) as never;
}

export function publicBrokers(): User[] {
  ensureOwner();
  return db()
    .prepare(`SELECT ${PUBLIC_COLS} FROM users WHERE active = 1 AND public = 1 ORDER BY role = 'owner' DESC, name`)
    .all()
    .map((r) => ({ ...r })) as never;
}

export async function authenticate(email: string, password: string): Promise<User | null> {
  ensureOwner();
  const row = db().prepare("SELECT id, password_hash FROM users WHERE email = ? AND active = 1").get(email.trim()) as
    | { id: number; password_hash: string }
    | undefined;
  const ok = await checkPassword(password, row?.password_hash ?? DUMMY); // same cost whether or not the e-mail exists
  return row && ok ? getUser(row.id) : null;
}

/** The account behind an e-mail, for the record of failed sign-ins. */
export function userByEmail(email: string): User | null {
  const r = db().prepare("SELECT id FROM users WHERE email = ?").get(email.trim()) as { id: number } | undefined;
  return r ? getUser(r.id) : null;
}

export type UserInput = { name: string; email: string; phone: string; title: string; role: Role; photo_url: string | null; public: boolean; active: boolean; commission_share?: number; level_id?: number | null } & Partial<Record<ProfileField, string | null>>;

export async function createUser(u: UserInput, password: string): Promise<number> {
  const hash = await hashPassword(password);
  const r = db()
    .prepare("INSERT INTO users (email, name, phone, role, title, photo_url, public, active, commission_share, level_id, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(u.email.trim(), u.name, u.phone, u.role, u.title, u.photo_url, u.public ? 1 : 0, u.active ? 1 : 0, u.commission_share ?? 50, u.level_id ?? null, hash);
  const id = Number(r.lastInsertRowid);
  const extra = Object.fromEntries([...PUBLIC_FIELDS, ...RECORD_FIELDS, ...OWNER_FIELDS].filter((k) => k in u).map((k) => [k, u[k] ?? null]));
  if (Object.keys(extra).length)
    db().prepare(`UPDATE users SET ${Object.keys(extra).map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).run(...(Object.values(extra) as never[]), id);
  return id;
}

export function updateUser(id: number, u: Partial<UserInput>) {
  const map: Record<string, unknown> = { ...u };
  if ("public" in u) map.public = u.public ? 1 : 0;
  if ("active" in u) map.active = u.active ? 1 : 0;
  const keys = Object.keys(map);
  if (!keys.length) return;
  db().prepare(`UPDATE users SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).run(...(keys.map((k) => map[k]) as never[]), id);
  // keep the contact printed on listings and sent to portals in step with the profile
  const user = getUser(id);
  if (user) syncListingContact(user);
  if (u.active === false) bumpEpoch(id);
}

export async function setPassword(id: number, password: string) {
  const hash = await hashPassword(password);
  db().prepare("UPDATE users SET password_hash = ?, session_epoch = session_epoch + 1 WHERE id = ?").run(hash, id);
}

export function bumpEpoch(id: number) {
  db().prepare("UPDATE users SET session_epoch = session_epoch + 1 WHERE id = ?").run(id);
}

export function syncListingContact(u: User) {
  db().prepare("UPDATE listings SET broker_name = ?, broker_phone = ?, broker_email = ? WHERE broker_id = ?").run(u.name, u.phone, u.email, u.id);
}

export function countOwners(): number {
  return (db().prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'owner' AND active = 1").get() as { n: number }).n;
}

/** Move every listing of one broker to another (used when a broker leaves). */
export function reassignListings(fromId: number, toId: number) {
  db().prepare("UPDATE listings SET broker_id = ? WHERE broker_id = ?").run(toId, fromId);
  const to = getUser(toId);
  if (to) syncListingContact(to);
}

/* ---------- experience levels ---------- */

export type Level = { id: number; name: string; share_pct: number; sort: number; brokers: number };

export function allLevels(): Level[] {
  return db()
    .prepare("SELECT l.*, (SELECT COUNT(*) FROM users u WHERE u.level_id = l.id) AS brokers FROM levels l ORDER BY l.sort, l.share_pct, l.id")
    .all()
    .map((r) => ({ ...r })) as never;
}

export function getLevel(id: number): Level | null {
  const r = db().prepare("SELECT *, 0 AS brokers FROM levels WHERE id = ?").get(id);
  return r ? ({ ...r } as Level) : null;
}

/** Brokers on a level always carry its share; deals already written keep the share they were made with. */
export function applyLevelShares() {
  db().exec("UPDATE users SET commission_share = (SELECT share_pct FROM levels WHERE levels.id = users.level_id) WHERE level_id IS NOT NULL");
}

export function saveLevel(l: { id?: number; name: string; share_pct: number }) {
  if (l.id) db().prepare("UPDATE levels SET name = ?, share_pct = ? WHERE id = ?").run(l.name, l.share_pct, l.id);
  else db().prepare("INSERT INTO levels (name, share_pct, sort) VALUES (?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM levels))").run(l.name, l.share_pct);
  applyLevelShares();
}

export function deleteLevel(id: number) {
  // brokers keep their current percentage as an individual share
  db().prepare("UPDATE users SET level_id = NULL WHERE level_id = ?").run(id);
  db().prepare("DELETE FROM levels WHERE id = ?").run(id);
}
