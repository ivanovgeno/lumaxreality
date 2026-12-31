import fs from "node:fs";
import path from "node:path";
import { currentUser, isOwner } from "@/lib/auth";
import { COST_CATEGORIES, PERIODS, costsFor, periodRange, type Period } from "@/lib/finance";
import { PRIVATE_DIR, receiptsByCost } from "@/lib/documents";
import { getUser } from "@/lib/users";
import { audit } from "@/lib/audit";
import { zip } from "@/lib/zip";

export const dynamic = "force-dynamic";

/* Costs for the accountant: a CSV that opens straight in Czech Excel (semicolons, decimal comma, UTF-8 BOM),
   or a ZIP with that CSV, a VAT summary per rate and every receipt named after date and invoice number.
   A broker gets only their own costs; the owner the whole office or one broker. */

const cell = (v: string | number | null | undefined) => {
  if (v == null) return "";
  if (typeof v === "number") return String(v).replace(".", ",");
  const s = v.replace(/\r?\n/g, " ");
  return /[;"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: (string | number | null | undefined)[][]) => Buffer.from("﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n", "utf8");
const czDate = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");
const safe = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");

export async function GET(req: Request) {
  const me = await currentUser();
  if (!me) return new Response("Přihlaste se.", { status: 401 });
  const sp = new URL(req.url).searchParams;
  const period = (sp.get("obdobi") && sp.get("obdobi")! in PERIODS ? sp.get("obdobi") : "minuly") as Period;
  const range = periodRange(period);
  const owner = isOwner(me);
  const brokerId = owner ? Number(sp.get("makler")) || undefined : me.id;
  const costs = costsFor({ ...range, brokerId }).sort((a, b) => a.spent_at.localeCompare(b.spent_at) || a.id - b.id);
  const receipts = receiptsByCost(costs.map((c) => c.id));

  const label = range.from ? (range.from.slice(0, 7) === range.to!.slice(0, 7) ? range.from.slice(0, 7) : `${range.from}_${range.to}`) : "vse";
  const who = brokerId ? `-${safe(getUser(brokerId)?.name ?? String(brokerId)).toLowerCase()}` : "";
  const base = `naklady-${label}${who}`;

  // one file per receipt, shared by every item of the same invoice
  const files = new Map<number, string>();
  const docName = (docId: number, c: (typeof costs)[number], ext: string) => {
    if (!files.has(docId)) files.set(docId, `doklady/${c.spent_at}_${safe(c.invoice_no ?? "") || "bez-cisla"}_${safe(c.supplier ?? "") || "doklad"}_${docId}.${ext}`);
    return files.get(docId)!;
  };

  audit(me, "Export nákladů", base, sp.get("format") === "zip" ? "ZIP s doklady" : "CSV");

  const header = ["Datum dokladu", "Číslo faktury", "Dodavatel", "Druh nákladu", "Poznámka", "Zakázka", "Makléř", "Základ Kč", "Sazba DPH %", "DPH Kč", "Celkem s DPH Kč", "Odečítá se z provize", "Doklad", "ID položky"];
  const rows = costs.map((c) => {
    const docs = receipts[c.id] ?? [];
    return [
      czDate(c.spent_at),
      c.invoice_no,
      c.supplier,
      COST_CATEGORIES[c.category] ?? c.category,
      c.note,
      c.listing_number ? `${c.listing_number} ${c.listing_title ?? ""}`.trim() : "režie",
      c.broker_name,
      c.amount,
      c.vat_rate ?? 0,
      c.vat ?? 0,
      c.amount + (c.vat ?? 0),
      c.listing_id && c.deductible ? "ano" : "ne",
      docs.length ? docs.map((d) => docName(d.id, c, d.file.split(".").pop()!)).join(", ") : "chybí",
      c.id,
    ];
  });
  const table = csv([header, ...rows]);

  if (sp.get("format") !== "zip")
    return new Response(table, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${base}.csv"`,
        "cache-control": "private, no-store",
      },
    });

  const byRate = new Map<number, { base: number; vat: number; n: number }>();
  for (const c of costs) {
    const r = byRate.get(c.vat_rate ?? 0) ?? { base: 0, vat: 0, n: 0 };
    r.base += c.amount;
    r.vat += c.vat ?? 0;
    r.n += 1;
    byRate.set(c.vat_rate ?? 0, r);
  }
  const rates = [...byRate.entries()].sort((a, b) => b[0] - a[0]);
  const tot = rates.reduce((a, [, r]) => ({ base: a.base + r.base, vat: a.vat + r.vat, n: a.n + r.n }), { base: 0, vat: 0, n: 0 });
  const missing = costs.filter((c) => !(receipts[c.id] ?? []).length);
  const summary = csv([
    ["Souhrn nákladů", range.from ? `${czDate(range.from)} – ${czDate(range.to!)}` : "celá evidence", brokerId ? (getUser(brokerId)?.name ?? "") : "celá kancelář"],
    [],
    ["Sazba DPH", "Položek", "Základ Kč", "DPH Kč", "Celkem s DPH Kč"],
    ...rates.map(([rate, r]) => [rate ? `${rate} %` : "bez DPH", r.n, r.base, r.vat, r.base + r.vat]),
    ["Celkem", tot.n, tot.base, tot.vat, tot.base + tot.vat],
    [],
    ["Položky bez dokladu", missing.length],
    ...missing.map((c) => [czDate(c.spent_at), COST_CATEGORIES[c.category] ?? c.category, c.supplier, c.amount + (c.vat ?? 0), `ID ${c.id}`]),
  ]);

  const entries: { name: string; data: Buffer }[] = [
    { name: `${base}.csv`, data: table },
    { name: "souhrn-dph.csv", data: summary },
  ];
  const added = new Set<number>();
  for (const c of costs)
    for (const d of receipts[c.id] ?? []) {
      if (added.has(d.id)) continue;
      const abs = path.join(PRIVATE_DIR, d.file);
      if (!abs.startsWith(PRIVATE_DIR) || !fs.existsSync(abs)) continue;
      added.add(d.id);
      entries.push({ name: docName(d.id, c, d.file.split(".").pop()!), data: fs.readFileSync(abs) });
    }

  return new Response(new Uint8Array(zip(entries)), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${base}.zip"`,
      "cache-control": "private, no-store",
    },
  });
}
