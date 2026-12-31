import "server-only";
import crypto from "node:crypto";
import { db } from "./db";

/* Two-step sign-in with an authenticator app (RFC 6238: SHA-1, 6 digits, 30 s).
   The shared secret is encrypted with a key derived from ADMIN_SECRET; recovery codes are stored only as fingerprints. */

const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP = 30;

function b32(buf: Buffer): string {
  let bits = 0, v = 0, out = "";
  for (const x of buf) {
    v = ((v << 8) | x) & 0xffff;
    bits += 8;
    while (bits >= 5) out += A[(v >>> (bits -= 5)) & 31];
  }
  return out;
}
function unb32(s: string): Buffer {
  let bits = 0, v = 0;
  const out: number[] = [];
  for (const c of s) {
    v = ((v << 5) | A.indexOf(c)) & 0xffff;
    bits += 5;
    if (bits >= 8) out.push((v >>> (bits -= 8)) & 255);
  }
  return Buffer.from(out);
}

function codeAt(secret: string, step: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", unb32(secret)).update(msg).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}

const key = () => Buffer.from(crypto.hkdfSync("sha256", process.env.ADMIN_SECRET ?? "", "lumax", "totp", 32));
function seal(s: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}
function open(s: string): string | null {
  try {
    const [iv, tag, body] = s.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = crypto.createDecipheriv("aes-256-gcm", key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(body), d.final()]).toString("utf8");
  } catch {
    return null; // ADMIN_SECRET has changed; a recovery code still works
  }
}

type Row = { totp_secret: string | null; totp_on: number; totp_last: number; totp_recovery: string | null };
const row = (id: number) => db().prepare("SELECT totp_secret, totp_on, totp_last, totp_recovery FROM users WHERE id = ?").get(id) as Row | undefined;
const print = (id: number, code: string) => crypto.createHash("sha256").update(`${id}:${code}`).digest("base64url");

export const twoFactorOn = (id: number) => !!row(id)?.totp_on;
export const recoveryLeft = (id: number) => (JSON.parse(row(id)?.totp_recovery ?? "[]") as string[]).length;

/** A fresh secret, not in force until the first code from the app is confirmed. */
export function beginTwoFactor(id: number, email: string): { secret: string; uri: string } {
  const secret = b32(crypto.randomBytes(20));
  db().prepare("UPDATE users SET totp_secret = ?, totp_on = 0, totp_last = 0, totp_recovery = NULL WHERE id = ?").run(seal(secret), id);
  return { secret, uri: `otpauth://totp/${encodeURIComponent(`LUMAX:${email}`)}?secret=${secret}&issuer=LUMAX` };
}

/** Accepts the current code or its neighbour (clocks differ), each only once. */
export function checkCode(id: number, code: string): boolean {
  const r = row(id);
  const secret = r?.totp_secret ? open(r.totp_secret) : null;
  if (!r || !secret || !/^\d{6}$/.test(code)) return false;
  const t = Math.floor(Date.now() / 1000 / STEP);
  for (const step of [t, t - 1, t + 1]) {
    if (step <= r.totp_last || !crypto.timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code))) continue;
    return db().prepare("UPDATE users SET totp_last = ? WHERE id = ? AND totp_last < ?").run(step, id, step).changes === 1;
  }
  return false;
}

/** Switches it on and returns the recovery codes, readable only now. */
export function finishTwoFactor(id: number): string[] {
  const codes = Array.from({ length: 8 }, () => b32(crypto.randomBytes(8)).slice(0, 12));
  db().prepare("UPDATE users SET totp_on = 1, totp_recovery = ? WHERE id = ?").run(JSON.stringify(codes.map((c) => print(id, c))), id);
  return codes.map((c) => c.match(/.{4}/g)!.join("-"));
}

/** Each recovery code works once. */
export function spendRecovery(id: number, typed: string): boolean {
  const c = typed.toUpperCase().replace(/[^A-Z2-7]/g, "");
  const list = JSON.parse(row(id)?.totp_recovery ?? "[]") as string[];
  const p = print(id, c);
  if (c.length !== 12 || !list.includes(p)) return false;
  db().prepare("UPDATE users SET totp_recovery = ? WHERE id = ?").run(JSON.stringify(list.filter((x) => x !== p)), id);
  return true;
}

export function stopTwoFactor(id: number) {
  db().prepare("UPDATE users SET totp_secret = NULL, totp_on = 0, totp_last = 0, totp_recovery = NULL WHERE id = ?").run(id);
}
