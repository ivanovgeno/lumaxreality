import "server-only";
import { db } from "./db";
import type { CommissionMode, PriceCurrency } from "./commission";

/* ---------- codebooks ---------- */

export const DEAL_STATUSES = {
  reserved: "Rezervace",
  signed: "Smlouva podepsána",
  paid: "Provize uhrazena",
  payout: "Vyplaceno makléři",
  cancelled: "Zrušeno",
} as const;
export type DealStatus = keyof typeof DEAL_STATUSES;

export const DEAL_KINDS = { sale: "Prodej", rent: "Pronájem" } as const;
export type DealKind = keyof typeof DEAL_KINDS;

export { COST_CATEGORIES, type CostCategory } from "./cost-categories";
import { COST_CATEGORIES, type CostCategory } from "./cost-categories";

export const VIEWING_STATUSES = { planned: "Naplánováno", done: "Proběhla", cancelled: "Zrušena", noshow: "Klient nepřišel" } as const;
export type ViewingStatus = keyof typeof VIEWING_STATUSES;
export const OUTCOMES = { interest: "Má zájem", offer: "Podal nabídku", no: "Nemá zájem" } as const;
export type Outcome = keyof typeof OUTCOMES;

/* ---------- types ---------- */

export type Deal = {
  id: number;
  broker_id: number;
  listing_id: number | null;
  title: string;
  kind: DealKind;
  status: DealStatus;
  price: number | null;
  commission_seller: number; // CZK, computed from seller_mode + seller_value
  commission_buyer: number; // CZK
  seller_mode: CommissionMode;
  seller_value: number | null;
  buyer_mode: CommissionMode;
  buyer_value: number | null;
  price_currency: PriceCurrency;
  eur_rate: number | null;
  share_pct: number;
  client: string | null;
  signed_at: string;
  paid_at: string | null;
  payout_at: string | null;
  note: string | null;
  auto: number; // 1 = founded automatically when the listing was realised (see realise.ts)
  created_at: string;
};

/** A deal with the money worked out and the names needed to show it. */
export type DealRow = Deal & {
  broker_name: string;
  listing_number: string | null;
  listing_slug: string | null;
  gross: number;
  costs: number;
  net: number;
  broker_amount: number;
  office_amount: number;
};

export type Cost = {
  id: number;
  broker_id: number;
  listing_id: number | null;
  spent_at: string;
  category: CostCategory;
  amount: number;
  deductible: number;
  note: string | null;
  batch?: string | null;
  vat_rate?: number;
  vat?: number;
  supplier?: string | null;
  invoice_no?: string | null;
};
export type CostRow = Cost & { broker_name: string; listing_number: string | null; listing_title: string | null };

export type Viewing = {
  id: number;
  broker_id: number;
  listing_id: number;
  at: string;
  client_name: string;
  client_phone: string | null;
  status: ViewingStatus;
  outcome: Outcome | null;
  note: string | null;
};
export type ViewingRow = Viewing & { broker_name: string; listing_number: string; listing_title: string };

const plain = <T,>(rows: unknown[]) => rows.map((r) => ({ ...(r as object) })) as T[];

/* ---------- the split ----------
   gross   = commission from seller + commission from buyer
   costs   = deductible costs booked on the deal's listing (counted once, on its first live deal)
   net     = gross − costs
   broker  = net × broker share %, office = the rest
   A cancelled deal earns nothing. */

export function split(d: Pick<Deal, "commission_seller" | "commission_buyer" | "share_pct" | "status">, costs: number) {
  if (d.status === "cancelled") return { gross: 0, costs: 0, net: 0, broker_amount: 0, office_amount: 0 };
  const gross = d.commission_seller + d.commission_buyer;
  const net = gross - costs;
  const broker_amount = Math.round((net * d.share_pct) / 100);
  return { gross, costs, net, broker_amount, office_amount: net - broker_amount };
}

/** Deductible costs that belong to each deal: those on its listing, only for the listing's first non-cancelled deal. */
const DEAL_COSTS = `COALESCE((
  SELECT SUM(c.amount) FROM costs c
  WHERE c.deductible = 1 AND d.listing_id IS NOT NULL AND c.listing_id = d.listing_id
    AND d.id = (SELECT MIN(d2.id) FROM deals d2 WHERE d2.listing_id = d.listing_id AND d2.status <> 'cancelled')
), 0)`;

export type Filter = { brokerId?: number; listingId?: number; from?: string; to?: string };

function where(f: Filter, alias: string, dateCol: string) {
  const w: string[] = [];
  const a: (string | number)[] = [];
  if (f.brokerId) (w.push(`${alias}.broker_id = ?`), a.push(f.brokerId));
  if (f.listingId) (w.push(`${alias}.listing_id = ?`), a.push(f.listingId));
  if (f.from) (w.push(`substr(${alias}.${dateCol}, 1, 10) >= ?`), a.push(f.from));
  if (f.to) (w.push(`substr(${alias}.${dateCol}, 1, 10) <= ?`), a.push(f.to));
  return { sql: w.length ? `WHERE ${w.join(" AND ")}` : "", args: a };
}

/* ---------- deals ---------- */

export function dealsFor(f: Filter): DealRow[] {
  const { sql, args } = where(f, "d", "signed_at");
  const rows = plain<Deal & { broker_name: string; listing_number: string | null; listing_slug: string | null; c: number }>(
    db()
      .prepare(
        `SELECT d.*, u.name AS broker_name, l.number AS listing_number, l.slug AS listing_slug, ${DEAL_COSTS} AS c
         FROM deals d JOIN users u ON u.id = d.broker_id LEFT JOIN listings l ON l.id = d.listing_id
         ${sql} ORDER BY d.signed_at DESC, d.id DESC`,
      )
      .all(...args),
  );
  return rows.map(({ c, ...d }) => ({ ...d, ...split(d, c) }));
}

export function getDeal(id: number): DealRow | null {
  const r = db()
    .prepare(
      `SELECT d.*, u.name AS broker_name, l.number AS listing_number, l.slug AS listing_slug, ${DEAL_COSTS} AS c
       FROM deals d JOIN users u ON u.id = d.broker_id LEFT JOIN listings l ON l.id = d.listing_id WHERE d.id = ?`,
    )
    .get(id) as (DealRow & { c: number }) | undefined;
  if (!r) return null;
  const { c, ...d } = { ...r };
  return { ...d, ...split(d, c) };
}

export type DealInput = Omit<Deal, "id" | "created_at">;

export function saveDeal(input: DealInput & { id?: number }): number {
  const cols = Object.keys(input).filter((k) => k !== "id") as (keyof DealInput)[];
  const vals = cols.map((k) => input[k] ?? null) as never[];
  if (input.id) {
    db().prepare(`UPDATE deals SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`).run(...vals, input.id);
    return input.id;
  }
  const r = db().prepare(`INSERT INTO deals (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`).run(...vals);
  return Number(r.lastInsertRowid);
}

export const deleteDeal = (id: number) => db().prepare("DELETE FROM deals WHERE id = ?").run(id);

/* ---------- costs ---------- */

export function costsFor(f: Filter): CostRow[] {
  const { sql, args } = where(f, "c", "spent_at");
  return plain<CostRow>(
    db()
      .prepare(
        `SELECT c.*, u.name AS broker_name, l.number AS listing_number, l.title AS listing_title
         FROM costs c JOIN users u ON u.id = c.broker_id LEFT JOIN listings l ON l.id = c.listing_id
         ${sql} ORDER BY c.spent_at DESC, c.id DESC`,
      )
      .all(...args),
  );
}

export function getCost(id: number): Cost | null {
  const r = db().prepare("SELECT * FROM costs WHERE id = ?").get(id);
  return r ? ({ ...r } as Cost) : null;
}

export function addCost(c: Omit<Cost, "id">): number {
  return Number(db()
    .prepare("INSERT INTO costs (broker_id, listing_id, spent_at, category, amount, deductible, note, batch, vat_rate, vat, supplier, invoice_no) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(c.broker_id, c.listing_id, c.spent_at, c.category, c.amount, c.deductible, c.note, c.batch ?? null, c.vat_rate ?? 0, c.vat ?? 0, c.supplier ?? null, c.invoice_no ?? null).lastInsertRowid);
}

/** Other items billed on the same invoice. */
export function batchMates(c: Pick<Cost, "id" | "batch">): number[] {
  if (!c.batch) return [];
  return (db().prepare("SELECT id FROM costs WHERE batch = ? AND id <> ? ORDER BY id").all(c.batch, c.id) as { id: number }[]).map((r) => r.id);
}

export function updateCost(id: number, c: Pick<Cost, "broker_id" | "listing_id" | "spent_at" | "category" | "amount" | "vat" | "vat_rate" | "supplier" | "invoice_no" | "deductible" | "note">) {
  db()
    .prepare("UPDATE costs SET broker_id = ?, listing_id = ?, spent_at = ?, category = ?, amount = ?, vat = ?, vat_rate = ?, supplier = ?, invoice_no = ?, deductible = ?, note = ? WHERE id = ?")
    .run(c.broker_id, c.listing_id, c.spent_at, c.category, c.amount, c.vat ?? 0, c.vat_rate ?? 0, c.supplier ?? null, c.invoice_no ?? null, c.deductible, c.note, id);
  db().prepare("UPDATE documents SET listing_id = ? WHERE cost_id = ?").run(c.listing_id, id); // the receipt goes with it
}

export const deleteCost = (id: number) => db().prepare("DELETE FROM costs WHERE id = ?").run(id);

/* ---------- viewings ---------- */

export function viewingsFor(f: Filter & { upcoming?: boolean }): ViewingRow[] {
  const { sql, args } = where(f, "v", "at");
  const extra = f.upcoming ? `${sql ? " AND" : "WHERE"} v.status = 'planned'` : "";
  return plain<ViewingRow>(
    db()
      .prepare(
        `SELECT v.*, u.name AS broker_name, l.number AS listing_number, l.title AS listing_title
         FROM viewings v JOIN users u ON u.id = v.broker_id JOIN listings l ON l.id = v.listing_id
         ${sql}${extra} ORDER BY v.at ${f.upcoming ? "ASC" : "DESC"}, v.id DESC`,
      )
      .all(...args),
  );
}

export function getViewing(id: number): Viewing | null {
  const r = db().prepare("SELECT * FROM viewings WHERE id = ?").get(id);
  return r ? ({ ...r } as Viewing) : null;
}

export function addViewing(v: Omit<Viewing, "id">) {
  db()
    .prepare("INSERT INTO viewings (broker_id, listing_id, at, client_name, client_phone, status, outcome, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(v.broker_id, v.listing_id, v.at, v.client_name, v.client_phone, v.status, v.outcome, v.note);
}

export function updateViewing(id: number, v: Pick<Viewing, "status" | "outcome" | "note">) {
  db().prepare("UPDATE viewings SET status = ?, outcome = ?, note = ? WHERE id = ?").run(v.status, v.outcome, v.note, id);
}

export function editViewing(id: number, v: Pick<Viewing, "at" | "client_name" | "client_phone" | "status" | "outcome" | "note">) {
  db()
    .prepare("UPDATE viewings SET at = ?, client_name = ?, client_phone = ?, status = ?, outcome = ?, note = ? WHERE id = ?")
    .run(v.at, v.client_name, v.client_phone, v.status, v.outcome, v.note, id);
}

export const deleteViewing = (id: number) => db().prepare("DELETE FROM viewings WHERE id = ?").run(id);

/** Deductible costs per listing that a new or edited deal would carry (none if another live deal already carries them). */
export function deductibleByListing(exceptDealId?: number): Record<number, number> {
  const rows = plain<{ listing_id: number; s: number }>(
    db()
      .prepare(
        `SELECT c.listing_id, SUM(c.amount) AS s FROM costs c
         WHERE c.deductible = 1 AND c.listing_id IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM deals d WHERE d.listing_id = c.listing_id AND d.status <> 'cancelled' AND d.id < COALESCE(?, 1e18))
         GROUP BY c.listing_id`,
      )
      .all(exceptDealId ?? null),
  );
  return Object.fromEntries(rows.map((r) => [r.listing_id, r.s]));
}

/* ---------- per-broker scorecard ---------- */

export type Scorecard = {
  broker_id: number;
  broker_name: string;
  share_pct: number;
  active_listings: number;
  viewings_done: number;
  viewings_planned: number;
  deals: number;
  gross: number;
  deal_costs: number;
  net: number;
  broker_amount: number;
  office_amount: number;
  paid_out: number;
  to_pay: number;
  costs_total: number;
  overhead: number;
};

export function scorecards(f: { from?: string; to?: string; brokerId?: number }): Scorecard[] {
  const users = plain<{ id: number; name: string; commission_share: number; active: number }>(
    db().prepare("SELECT id, name, commission_share, active FROM users ORDER BY role = 'owner' DESC, name").all(),
  ).filter((u) => !f.brokerId || u.id === f.brokerId);
  return users
    .map((u) => {
      const range = { brokerId: u.id, from: f.from, to: f.to };
      const deals = dealsFor(range).filter((d) => d.status !== "cancelled");
      const costs = costsFor(range);
      const views = viewingsFor(range);
      const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
      const active = (
        db().prepare("SELECT COUNT(*) AS n FROM listings WHERE broker_id = ? AND status IN ('active','reserved')").get(u.id) as { n: number }
      ).n;
      const costs_total = sum(costs.map((c) => c.amount));
      const deductibleInPeriod = sum(costs.filter((c) => c.deductible && c.listing_id).map((c) => c.amount));
      const card: Scorecard & { _active: number } = {
        broker_id: u.id,
        broker_name: u.name,
        share_pct: u.commission_share,
        active_listings: active,
        viewings_done: views.filter((v) => v.status === "done").length,
        viewings_planned: views.filter((v) => v.status === "planned").length,
        deals: deals.length,
        gross: sum(deals.map((d) => d.gross)),
        deal_costs: sum(deals.map((d) => d.costs)),
        net: sum(deals.map((d) => d.net)),
        broker_amount: sum(deals.map((d) => d.broker_amount)),
        office_amount: sum(deals.map((d) => d.office_amount)),
        paid_out: sum(deals.filter((d) => d.status === "payout").map((d) => d.broker_amount)),
        to_pay: sum(deals.filter((d) => d.status === "paid").map((d) => d.broker_amount)),
        costs_total,
        overhead: costs_total - deductibleInPeriod,
        _active: u.active,
      };
      return card;
    })
    .filter((c) => c._active || c.deals || c.costs_total || c.viewings_done)
    .map(({ _active, ...c }) => c);
}

/* ---------- periods ---------- */

export const PERIODS = {
  mesic: "Tento měsíc",
  minuly: "Minulý měsíc",
  ctvrtleti: "Toto čtvrtletí",
  rok: "Letos",
  loni: "Loni",
  vse: "Celkem",
} as const;
export type Period = keyof typeof PERIODS;

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function periodRange(p: Period, now = new Date()): { from?: string; to?: string } {
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (p) {
    case "mesic":
      return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
    case "minuly":
      return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
    case "ctvrtleti": {
      const q = Math.floor(m / 3) * 3;
      return { from: iso(new Date(y, q, 1)), to: iso(new Date(y, q + 3, 0)) };
    }
    case "rok":
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    case "loni":
      return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
    default:
      return {};
  }
}

export const today = () => iso(new Date());

const czk = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
export const money = (n: number | null | undefined) => `${czk.format(Math.round(n ?? 0))} Kč`;

/* ---------- chart series ---------- */

export type MonthPoint = { month: string; label: string; broker: number; office: number; costs: number; deals: number };
const MONTHS_SHORT = ["led", "úno", "bře", "dub", "kvě", "čvn", "čvc", "srp", "zář", "říj", "lis", "pro"];

/** The last `n` calendar months: commission split by deal date, costs by spend date. */
export function monthlySeries(brokerId?: number, n = 12, now = new Date()): MonthPoint[] {
  const months: MonthPoint[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = `${MONTHS_SHORT[d.getMonth()]}${d.getMonth() === 0 || i === n - 1 ? ` ${String(d.getFullYear()).slice(2)}` : ""}`;
    months.push({ month: key, label, broker: 0, office: 0, costs: 0, deals: 0 });
  }
  const from = `${months[0].month}-01`;
  const at = Object.fromEntries(months.map((m) => [m.month, m]));
  for (const d of dealsFor({ brokerId, from })) {
    const m = at[d.signed_at.slice(0, 7)];
    if (!m || d.status === "cancelled") continue;
    m.broker += d.broker_amount;
    m.office += d.office_amount;
    m.deals += 1;
  }
  for (const c of costsFor({ brokerId, from })) {
    const m = at[c.spent_at.slice(0, 7)];
    if (m) m.costs += c.amount;
  }
  return months;
}

export function costsByCategory(f: Filter): { key: CostCategory; label: string; amount: number; count: number }[] {
  const by = new Map<CostCategory, { amount: number; count: number }>();
  for (const c of costsFor(f)) {
    const e = by.get(c.category) ?? { amount: 0, count: 0 };
    e.amount += c.amount;
    e.count += 1;
    by.set(c.category, e);
  }
  return [...by.entries()]
    .map(([key, e]) => ({ key, label: COST_CATEGORIES[key] ?? key, ...e }))
    .sort((a, b) => b.amount - a.amount);
}
