import "server-only";
import { db } from "./db";
import { PLATFORMS, PLATFORM_KEYS, type PlatformKey } from "./platforms";
import { seal, unseal } from "./seal";

/* Access to outside services. What is saved in Administrace → Propojení wins over the server environment;
   the values are encrypted in the database and never travel back to the browser. */

const OWNER: Record<string, PlatformKey> = Object.fromEntries(PLATFORM_KEYS.flatMap((p) => PLATFORMS[p].fields.map((f) => [f.name, p])));

type Row = { key: string; value: string; updated_at: string; user_name: string | null };
const row = (key: string) => db().prepare("SELECT * FROM settings WHERE key = ?").get(key) as Row | undefined;
const put = (key: string, value: string, who: string) =>
  db()
    .prepare(
      `INSERT INTO settings (key, value, user_name, updated_at) VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, user_name = excluded.user_name, updated_at = excluded.updated_at`,
    )
    .run(key, value, who);
const drop = (key: string) => db().prepare("DELETE FROM settings WHERE key = ?").run(key);

export const paused = (p: PlatformKey) => row(`off:${p}`)?.value === "1";
export function setPaused(p: PlatformKey, off: boolean, who: string) {
  if (off) put(`off:${p}`, "1", who);
  else drop(`off:${p}`);
}

function stored(name: string): string | null {
  const r = row(`conf:${name}`);
  return r ? unseal("settings", r.value) : null;
}
/** The value whether or not the platform is paused. */
export const rawConf = (name: string): string | undefined => stored(name) || process.env[name]?.trim() || undefined;

/** The value to work with; nothing while the platform is paused. */
export function conf(name: string): string | undefined {
  const p = OWNER[name];
  return p && paused(p) ? undefined : rawConf(name);
}

export function setConf(name: string, value: string | null, who: string) {
  if (value) put(`conf:${name}`, seal("settings", value), who);
  else drop(`conf:${name}`);
}

/** Where a value comes from; "broken" = saved, but ADMIN_SECRET has changed and it cannot be read. */
export function confSource(name: string): "saved" | "server" | "broken" | null {
  const r = row(`conf:${name}`);
  if (r && unseal("settings", r.value) !== null) return "saved";
  if (process.env[name]?.trim()) return "server";
  return r ? "broken" : null;
}

export type TestResult = { ok: boolean; message: string; at: string; who: string };
export function lastTest(p: PlatformKey): TestResult | null {
  const r = row(`test:${p}`);
  return r ? { ...(JSON.parse(r.value) as { ok: boolean; message: string }), at: r.updated_at, who: r.user_name ?? "" } : null;
}
export const saveTest = (p: PlatformKey, ok: boolean, message: string, who: string) => put(`test:${p}`, JSON.stringify({ ok, message: message.slice(0, 400) }), who);
/** A result belongs to the access it was made with. */
export const forgetTest = (p: PlatformKey) => drop(`test:${p}`);

/** Everything needed to work is filled in (Poski: at least one direction). */
export function platformReady(p: PlatformKey): boolean {
  if (p === "poski") return !!rawConf("POSKI_FEED_URL") || ["POSKI_IMPORT_URL", "POSKI_CLIENT_ID", "POSKI_PASSWORD", "POSKI_SOFTWARE_KEY"].every((n) => rawConf(n));
  return PLATFORMS[p].fields.every((f) => f.optional || rawConf(f.name));
}
export type PlatformState = "on" | "paused" | "missing";
export const platformState = (p: PlatformKey): PlatformState => (!platformReady(p) ? "missing" : paused(p) ? "paused" : "on");
