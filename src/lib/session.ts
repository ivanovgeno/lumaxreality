/* Signed session cookie (Web Crypto, so it also runs inside proxy.ts).
   Token: <userId>.<sessionEpoch>.<expiry>.<hmac>. The server re-checks the user and epoch on every admin request. */

export const SESSION_COOKIE = "lumax_admin";
const MAX_AGE_S = 60 * 60 * 12;

const enc = new TextEncoder();

async function key() {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) throw new Error("ADMIN_SECRET is not set");
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

const b64 = (buf: ArrayBuffer) => Buffer.from(buf).toString("base64url");

export async function signSession(userId: number, epoch: number): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_S;
  const body = `${userId}.${epoch}.${exp}`;
  const sig = await crypto.subtle.sign("HMAC", await key(), enc.encode(body));
  return `${body}.${b64(sig)}`;
}

export type SessionClaims = { userId: number; epoch: number };

export async function readSession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [uid, epoch, exp, sig] = parts;
  if (!/^\d+$/.test(uid) || !/^\d+$/.test(epoch) || Number(exp) < Date.now() / 1000) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await key(), Buffer.from(sig, "base64url"), enc.encode(`${uid}.${epoch}.${exp}`));
    return ok ? { userId: Number(uid), epoch: Number(epoch) } : null;
  } catch {
    return null;
  }
}

export const sessionMaxAge = MAX_AGE_S;
