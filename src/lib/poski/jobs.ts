import "server-only";
import { db } from "../db";
import { getListing } from "../listings";
import { syncListing } from "../portals";
import { poskiImportConfigured, rows, sameId, withPoski, type PoskiAdvertRow, type PoskiSeller } from "./client";
import { importFromPoski, lastPoskiRuns, logJob, poskiFeedConfigured, previewImport, saveViews } from "./import";

/* Everything that runs between the website and Poski REAL. The same jobs are started by the buttons in the admin,
   by the timer inside the server (src/instrumentation.ts) and by an outside scheduler (/poski/sync). */

export type PoskiJob = "check" | "all" | "import" | "leads" | "send";

const RENEW_AFTER_DAYS = 60; // an advert is sent for 90 days
const SEND_AT_ONCE = 20;

// on globalThis: pages and the timer are bundled separately, but only one job may run
const g = globalThis as unknown as { __poskiJob?: { name: PoskiJob; done: Promise<void> } };

export const runningJob = () => g.__poskiJob?.name ?? null;

/** Start a job, or join the one that is running. */
export function startPoski(name: PoskiJob): Promise<void> {
  if (g.__poskiJob) return g.__poskiJob.done;
  const done = run(name)
    .catch((e) => logJob("check", false, e instanceof Error ? e.message : String(e)))
    .finally(() => {
      g.__poskiJob = undefined;
    });
  g.__poskiJob = { name, done };
  return done;
}

async function run(name: PoskiJob) {
  if (name === "check") return check();
  if ((name === "all" || name === "import") && poskiFeedConfigured()) await importFromPoski();
  if ((name === "all" || name === "leads") && poskiImportConfigured()) await fetchLeads();
  if ((name === "all" || name === "send") && poskiImportConfigured()) await sendWaiting();
}

/* ---------- connection check ---------- */

async function check() {
  if (!poskiFeedConfigured() && !poskiImportConfigured()) return logJob("check", false, "Přístupy k Poski ještě nejsou vyplněné.");
  if (poskiFeedConfigured()) {
    try {
      logJob("check", true, `Poski → web. ${await previewImport()}`);
    } catch (e) {
      logJob("check", false, `Poski → web. ${e instanceof Error ? e.message : e}`);
    }
  }
  if (poskiImportConfigured()) {
    try {
      const { sellers, adverts } = await withPoski(async (s) => ({
        sellers: rows<PoskiSeller>((await s.rpc("listSeller")).output),
        adverts: rows<PoskiAdvertRow>((await s.rpc("listAdvert")).output),
      }));
      const logins = new Set(sellers.map((x) => (x.client_login ?? "").toLowerCase()));
      const names = new Set(sellers.map((x) => (x.client_name ?? "").trim().toLowerCase()));
      const missing = (db().prepare("SELECT name, email FROM users WHERE active = 1").all() as { name: string; email: string }[]).filter(
        (u) => !logins.has(u.email.toLowerCase()) && !names.has(u.name.trim().toLowerCase()),
      );
      logJob(
        "check",
        true,
        `Web → Poski. Přihlášení funguje. V Poski je makléřů ${sellers.length} a nabídek ${adverts.length}.${missing.length ? ` V Poski chybí: ${missing.map((m) => m.name).join(", ")}.` : ""}`,
      );
    } catch (e) {
      logJob("check", false, `Web → Poski. ${e instanceof Error ? e.message : e}`);
    }
  }
}

/* ---------- enquiries and views ---------- */

type Inquiry = { inquiry_id: number; date?: string; email?: string; name?: string; phone?: string; message?: string; advert_id?: number; rkid?: string };
type Stat = { advert_id?: number; rkid?: string; views?: number };

const iso = (d: Date) => d.toISOString().slice(0, 10);
/** The interface's own date form: 20261230T00:00:00+0000 */
const stamp = (day: string) => `${day.replace(/-/g, "")}T00:00:00+0000`;

function readDate(s: string | undefined, fallback: string): string {
  const m = s?.match(/^(\d{4})-?(\d{2})-?(\d{2})[T ](\d{2}):?(\d{2}):?(\d{2})\s*(Z|[+-]\d{2}:?\d{2})?/);
  if (!m) return `${fallback} 00:00:00`;
  const zone = !m[7] || m[7] === "Z" ? "Z" : m[7].length === 5 ? `${m[7].slice(0, 3)}:${m[7].slice(3)}` : m[7];
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${zone}`);
  return Number.isNaN(d.getTime()) ? `${fallback} 00:00:00` : d.toISOString().slice(0, 19).replace("T", " ");
}

/** Enquiries people sent from the portals, and yesterday's views. */
async function fetchLeads() {
  try {
    // from the last successful run (that day once more, it was not over yet), at most a month back
    const last = (db().prepare("SELECT MAX(at) AS at FROM poski_runs WHERE kind = 'leads' AND ok = 1").get() as { at: string | null }).at;
    const from = Math.max(Date.now() - 30 * 864e5, last ? Date.parse(`${last.slice(0, 10)}T00:00:00Z`) - 864e5 : Date.now() - 7 * 864e5);
    const days: string[] = [];
    for (let t = from; iso(new Date(t)) <= iso(new Date()); t += 864e5) days.push(iso(new Date(t)));

    const listings = db()
      .prepare("SELECT l.id, l.number, l.poski_id, e.remote_id FROM listings l LEFT JOIN portal_exports e ON e.listing_id = l.id AND e.portal = 'poski'")
      .all() as { id: number; number: string; poski_id: string | null; remote_id: string | null }[];
    const find = (x: { rkid?: string; advert_id?: number }) =>
      listings.find((l) => (x.rkid && l.number === x.rkid) || sameId(l.remote_id, x.advert_id) || sameId(l.poski_id, x.advert_id))?.id ?? null;

    const { inquiries, stats } = await withPoski(async (s) => {
      const inquiries: (Inquiry & { day: string })[] = [];
      const stats: (Stat & { day: string })[] = [];
      for (const day of days) {
        inquiries.push(...rows<Inquiry>((await s.rpc("listFullInquiry", stamp(day))).output).map((q) => ({ ...q, day })));
        if (day < iso(new Date())) stats.push(...rows<Stat>((await s.rpc("listAllDailyStat", stamp(day))).output).map((q) => ({ ...q, day })));
      }
      return { inquiries, stats };
    });

    const ins = db().prepare(
      "INSERT OR IGNORE INTO leads (kind, listing_id, name, email, phone, message, payload, created_at, ext_id) VALUES ('enquiry', ?, ?, ?, ?, ?, ?, ?, ?)",
    );
    let fresh = 0;
    const clean = (v: string | undefined, n: number) => (v ?? "").trim().slice(0, n) || null;
    for (const q of inquiries) {
      if (!q.inquiry_id) continue;
      const id = find(q);
      const payload = { source: `portál, přes Poski REAL${id ? "" : ` (nabídka ${q.rkid || q.advert_id || "neuvedena"})`}` };
      fresh += Number(
        ins.run(id, clean(q.name, 120) ?? "Zájemce z portálu", clean(q.email, 160), clean(q.phone, 40), clean(q.message, 4000), JSON.stringify(payload), readDate(q.date, q.day), `poski:${q.inquiry_id}`).changes,
      );
    }
    for (const x of stats) {
      const id = find(x);
      if (id && Number.isFinite(Number(x.views))) saveViews(id, [{ day: x.day, portal: "Portály přes Poski", views: Number(x.views) }]);
    }
    logJob("leads", true, fresh ? `Nové poptávky z portálů: ${fresh}.` : "Žádná nová poptávka.", fresh);
  } catch (e) {
    logJob("leads", false, e instanceof Error ? e.message : String(e));
  }
}

/* ---------- sending what waits ---------- */

/** Listings meant for Poski that failed, were prepared before the access came, or whose 90 days are running out. */
async function sendWaiting() {
  const waiting = db()
    .prepare(
      `SELECT l.id FROM listings l JOIN portal_exports e ON e.listing_id = l.id AND e.portal = 'poski'
       WHERE l.source = 'lumax' AND (
         e.state = 'error'
         OR (l.status IN ('active', 'reserved') AND l.portals LIKE '%"poski"%'
             AND (e.state = 'dry_run' OR (e.state = 'live' AND e.synced_at < datetime('now', ?)))))
       ORDER BY e.synced_at LIMIT ?`,
    )
    .all(`-${RENEW_AFTER_DAYS} days`, SEND_AT_ONCE) as { id: number }[];
  if (!waiting.length) return;
  let ok = 0;
  const bad: string[] = [];
  for (const { id } of waiting) {
    const row = (await syncListing(id, ["poski"])).find((e) => e.portal === "poski");
    if (row?.state === "error") bad.push(`${getListing(id)?.number}: ${row.message}`);
    else ok++;
  }
  logJob("send", !bad.length, `Odesláno do Poski: ${ok}.${bad.length ? ` Nepovedlo se ${bad.length}: ${bad.slice(0, 3).join(" · ")}` : ""}`, ok);
}

/* ---------- timer ---------- */

/** Minutes between the automatic runs; 0 = off. */
export const poskiEvery = () => {
  const n = Number(process.env.POSKI_SYNC_MINUTES?.trim() || 60);
  return Number.isFinite(n) && n > 0 ? Math.max(5, n) : 0;
};

const timer = globalThis as unknown as { __poskiTimer?: NodeJS.Timeout };
export function schedulePoski() {
  if (timer.__poskiTimer || !poskiEvery()) return;
  // the first run waits: before the office pairs the listings for the first time, it should press the button itself
  timer.__poskiTimer = setInterval(() => {
    if (!poskiFeedConfigured() && !poskiImportConfigured()) return; // the access may come, or be paused, at any time in Propojení
    if (poskiFeedConfigured() && !lastPoskiRuns(1, "import").length) return;
    void startPoski("all");
  }, poskiEvery() * 60_000);
  timer.__poskiTimer.unref();
}
