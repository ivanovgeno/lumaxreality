import "server-only";
import crypto from "node:crypto";

/* Encrypts what must not be readable in the database file. The key comes from ADMIN_SECRET, one per purpose. */

const key = (purpose: string) => Buffer.from(crypto.hkdfSync("sha256", process.env.ADMIN_SECRET ?? "", "lumax", purpose, 32));

export function seal(purpose: string, s: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(purpose), iv);
  const body = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

/** null when ADMIN_SECRET has changed since. */
export function unseal(purpose: string, s: string): string | null {
  try {
    const [iv, tag, body] = s.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = crypto.createDecipheriv("aes-256-gcm", key(purpose), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(body), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
