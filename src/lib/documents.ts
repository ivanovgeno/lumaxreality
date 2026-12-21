import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { db } from "./db";

/* Private papers. Stored outside the public /media folder and served only through
   /admin/doklady/[id], which checks who is asking. */

export const DOC_KINDS = {
  brokerage: "Zprostředkovatelská smlouva",
  reservation: "Rezervační smlouva",
  purchase: "Kupní smlouva",
  lease: "Nájemní smlouva",
  escrow: "Smlouva o úschově",
  ownership: "List vlastnictví, katastr",
  energy: "PENB",
  handover: "Předávací protokol",
  poa: "Plná moc",
  id: "Doklady klienta",
  invoice: "Faktura, účtenka",
  other: "Ostatní",
} as const;
export type DocKind = keyof typeof DOC_KINDS;

export type Doc = {
  id: number;
  listing_id: number | null;
  cost_id: number | null;
  kind: DocKind;
  title: string;
  file: string;
  mime: string;
  size: number;
  uploaded_by: number;
  uploader_name: string;
  created_at: string;
};

export const PRIVATE_DIR = path.join(process.cwd(), "data", "private");
export const MAX_DOC = 25 * 1024 * 1024;

const TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};
const BY_EXT: Record<string, string> = Object.fromEntries(Object.entries(TYPES).map(([m, e]) => [e, m]));
export const DOC_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx,.xls,.xlsx";

/** Browsers send empty or generic types for Office files on some systems: fall back to the extension. */
export function docMime(f: File): string | null {
  if (TYPES[f.type]) return f.type;
  const ext = f.name.toLowerCase().split(".").pop() ?? "";
  return BY_EXT[ext === "jpeg" ? "jpg" : ext] ?? null;
}

const plain = <T,>(rows: unknown[]) => rows.map((r) => ({ ...(r as object) }) as T);
const SELECT = "SELECT d.*, u.name AS uploader_name FROM documents d JOIN users u ON u.id = d.uploaded_by";

export const docsForListing = (listingId: number) =>
  plain<Doc>(db().prepare(`${SELECT} WHERE d.listing_id = ? AND d.cost_id IS NULL ORDER BY d.created_at DESC, d.id DESC`).all(listingId));

/** Receipts per cost. Items billed on one invoice (same batch) all point at the shared receipt; batchSize says how many items it covers. */
export function receiptsByCost(costIds: number[]): Record<number, Doc[]> {
  if (!costIds.length) return {};
  const q = costIds.map(() => "?").join(",");
  const groups = plain<{ id: number; key: string }>(
    db().prepare(`SELECT c.id, COALESCE(c.batch, 'c' || c.id) AS key FROM costs c WHERE c.id IN (${q}) OR c.batch IN (SELECT batch FROM costs WHERE id IN (${q}) AND batch IS NOT NULL)`).all(...costIds, ...costIds),
  );
  const keyOf = new Map(groups.map((g) => [g.id, g.key]));
  const members = [...keyOf.keys()];
  const rows = plain<Doc>(db().prepare(`${SELECT} WHERE d.cost_id IN (${members.map(() => "?").join(",")}) ORDER BY d.id`).all(...members));
  const byKey: Record<string, Doc[]> = {};
  for (const r of rows) (byKey[keyOf.get(r.cost_id!)!] ??= []).push(r);
  const out: Record<number, Doc[]> = {};
  for (const id of costIds) out[id] = byKey[keyOf.get(id)!] ?? [];
  return out;
}

/** How many cost items each batch holds, for "1 doklad · 3 položky". */
export function batchSizes(costIds: number[]): Record<number, number> {
  if (!costIds.length) return {};
  const q = costIds.map(() => "?").join(",");
  const rows = plain<{ id: number; n: number }>(
    db().prepare(`SELECT c.id, (SELECT COUNT(*) FROM costs x WHERE x.batch = c.batch) AS n FROM costs c WHERE c.id IN (${q}) AND c.batch IS NOT NULL`).all(...costIds),
  );
  return Object.fromEntries(rows.map((r) => [r.id, r.n]));
}

/** Hand a removed item's receipts to another item of the same invoice. */
export function moveReceipts(fromCostId: number, toCostId: number) {
  db().prepare("UPDATE documents SET cost_id = ? WHERE cost_id = ?").run(toCostId, fromCostId);
}

export function getDoc(id: number): Doc | null {
  const r = db().prepare(`${SELECT} WHERE d.id = ?`).get(id);
  return r ? ({ ...r } as Doc) : null;
}

export async function storeDoc(
  f: File,
  meta: { listing_id: number | null; cost_id: number | null; kind: DocKind; title?: string | null; uploaded_by: number },
): Promise<{ error?: string }> {
  const mime = docMime(f);
  if (!mime) return { error: `${f.name}: nahrajte PDF, obrázek, Word nebo Excel.` };
  if (f.size > MAX_DOC) return { error: `${f.name}: soubor má víc než 25 MB.` };
  const month = new Date().toISOString().slice(0, 7);
  const rel = `${month}/${randomUUID()}.${TYPES[mime]}`;
  fs.mkdirSync(path.join(PRIVATE_DIR, month), { recursive: true });
  fs.writeFileSync(path.join(PRIVATE_DIR, rel), Buffer.from(await f.arrayBuffer()));
  const title = (meta.title?.trim() || f.name.replace(/\.[^.]+$/, "")).slice(0, 160);
  db()
    .prepare("INSERT INTO documents (listing_id, cost_id, kind, title, file, mime, size, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(meta.listing_id, meta.cost_id, meta.kind, title, rel, mime, f.size, meta.uploaded_by);
  return {};
}

export function removeDoc(d: Doc) {
  db().prepare("DELETE FROM documents WHERE id = ?").run(d.id);
  fs.rmSync(path.join(PRIVATE_DIR, d.file), { force: true });
}

/** Files of documents the database is about to drop through ON DELETE CASCADE. */
export function removeFilesOf(where: { listing_id?: number; cost_id?: number }) {
  const rows = where.cost_id
    ? plain<{ file: string }>(db().prepare("SELECT file FROM documents WHERE cost_id = ?").all(where.cost_id))
    : plain<{ file: string }>(db().prepare("SELECT file FROM documents WHERE listing_id = ?").all(where.listing_id!));
  for (const r of rows) fs.rmSync(path.join(PRIVATE_DIR, r.file), { force: true });
}

export const fileSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} kB`);
