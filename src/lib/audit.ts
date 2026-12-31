import "server-only";
import { db } from "./db";

/* Who did what in the administration. Written after the change went through; read only by the owner. */

const KEEP_DAYS = 730;

export type AuditRow = { id: number; at: string; user_id: number | null; user_name: string; action: string; target: string | null; detail: string | null };

export function audit(who: { id: number; name: string }, action: string, target?: string | null, detail?: string | null) {
  try {
    db()
      .prepare("INSERT INTO audit (user_id, user_name, action, target, detail) VALUES (?, ?, ?, ?, ?)")
      .run(who.id, who.name, action, target?.slice(0, 200) ?? null, detail?.slice(0, 600) || null);
    db().prepare("DELETE FROM audit WHERE at < datetime('now', ?)").run(`-${KEEP_DAYS} days`);
  } catch (e) {
    console.error("Záznam změn se nepodařilo zapsat:", (e as Error).message); // must never undo the work itself
  }
}

export function auditRows(f: { userId?: number; page: number; size: number }): { rows: AuditRow[]; total: number } {
  const where = f.userId ? "WHERE user_id = ?" : "";
  const args = f.userId ? [f.userId] : [];
  const total = (db().prepare(`SELECT COUNT(*) AS n FROM audit ${where}`).get(...args) as { n: number }).n;
  const rows = db()
    .prepare(`SELECT * FROM audit ${where} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .all(...args, f.size, (f.page - 1) * f.size)
    .map((r) => ({ ...r })) as AuditRow[];
  return { rows, total };
}

/** "cena: 5 000 000 → 4 900 000, popis". Long texts are only named, and so are labels with a star;
    a question mark stands for yes or no. */
export function changes(before: object, after: object, labels: Record<string, string>, names: Record<string, Record<string, string>> = {}): string {
  const a = before as Record<string, unknown>;
  const b = after as Record<string, unknown>;
  const norm = (v: unknown) => (v == null ? "" : typeof v === "boolean" ? String(Number(v)) : typeof v === "object" ? JSON.stringify(v) : String(v));
  const out = new Set<string>();
  for (const [k, raw] of Object.entries(labels)) {
    if (!(k in b)) continue;
    const x = norm(a[k]);
    const y = norm(b[k]);
    const label = raw.replace(/^[*?]/, "");
    if (raw[0] === "?") {
      if ((x === "1") !== (y === "1")) out.add(`${label}: ${y === "1" ? "ano" : "ne"}`);
      continue;
    }
    if (x === y) continue;
    const show = (v: string) => names[k]?.[v] ?? (/^\d{5,}$/.test(v) ? Number(v).toLocaleString("cs-CZ") : v || "prázdné");
    out.add(raw[0] === "*" || x.length > 40 || y.length > 40 || /^[[{]/.test(x || y) ? label : `${label}: ${show(x)} → ${show(y)}`);
  }
  return [...out].join(", ");
}
