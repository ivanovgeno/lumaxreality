"use server";

import crypto from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { canEdit, isOwner, requireOwner, requireUser } from "@/lib/auth";
import { getUser, type User } from "@/lib/users";
import { getListing, setListingStatus } from "@/lib/listings";
import { db } from "@/lib/db";
import { MAX_DOC, docMime, moveReceipts, removeFilesOf, storeDoc } from "@/lib/documents";
import { audit, changes } from "@/lib/audit";
import { syncListing } from "@/lib/portals";
import { eurRate } from "@/lib/rates";
import { creditCommission } from "@/lib/realise";
import { isVatRate, splitVat, type VatRate } from "@/lib/cost-categories";
import { commissionCzk, isMode, needsRate, type CommissionMode, type PriceCurrency } from "@/lib/commission";
import {
  addCost,
  addViewing,
  COST_CATEGORIES,
  DEAL_KINDS,
  DEAL_STATUSES,
  deleteCost,
  deleteDeal,
  deleteViewing,
  getCost,
  batchMates,
  getDeal,
  getViewing,
  OUTCOMES,
  saveDeal,
  today,
  editViewing,
  updateCost,
  updateViewing,
  VIEWING_STATUSES,
  type CostCategory,
  type DealKind,
  type DealStatus,
  type Outcome,
  type ViewingStatus,
} from "@/lib/finance";

export type FinState = { error?: string; ok?: string; n?: number } | null;

const str = (v: FormDataEntryValue | null) => String(v ?? "").trim() || null;
const money = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").replace(/[\s ]/g, "").replace(/kč$/i, "").replace(",", ".");
  if (!s) return 0;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n) : NaN;
};
const isDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
const ownsRecord = (me: User, brokerId: number) => isOwner(me) || brokerId === me.id;

const viewingName = (v: { listing_id: number; at: string }) => `${getListing(v.listing_id)?.number ?? ""} ${v.at.replace("T", " ")}`.trim();

function refresh(listingId?: number | null) {
  revalidatePath("/admin/vykon");
  if (listingId) revalidatePath(`/admin/inzeraty/${listingId}`);
}

/** Listing a record may hang on: it must exist and be yours (the owner may use any). */
function listingFor(me: User, raw: FormDataEntryValue | null) {
  const id = Number(raw) || null;
  if (!id) return { listing: null };
  const listing = getListing(id);
  if (!listing) return { error: "Inzerát neexistuje." };
  if (!canEdit(me, listing)) return { error: "Tento inzerát patří jinému makléři." };
  return { listing };
}

/* ---------- deals ---------- */

export async function saveDealAction(_prev: FinState, fd: FormData): Promise<FinState> {
  const me = await requireUser();
  const owner = isOwner(me);
  const id = Number(fd.get("id")) || undefined;
  const existing = id ? getDeal(id) : null;
  if (id && !existing) return { error: "Obchod už neexistuje." };
  if (existing && !ownsRecord(me, existing.broker_id)) return { error: "Tento obchod patří jinému makléři." };
  if (existing?.status === "payout" && !owner) return { error: "Vyplacený obchod už může měnit jen majitel nebo admin." };

  const l = listingFor(me, fd.get("listing_id"));
  if (l.error) return { error: l.error };
  const listing = l.listing;

  // who earns it: a broker always himself; the owner picks, defaulting to the listing's broker
  let broker: User | null = me;
  if (owner) broker = getUser(Number(fd.get("broker_id")) || listing?.broker_id || me.id);
  if (!broker) return { error: "Vybraný makléř neexistuje." };

  const status = String(fd.get("status")) as DealStatus;
  if (!(status in DEAL_STATUSES)) return { error: "Vyberte stav obchodu." };
  if (status === "payout" && !owner) return { error: "Vyplacení potvrzuje majitel nebo admin." };
  const kind = (String(fd.get("kind")) in DEAL_KINDS ? String(fd.get("kind")) : "sale") as DealKind;

  const title = str(fd.get("title")) ?? listing?.title ?? null;
  if (!title) return { error: "Napište, o jaký obchod jde (nebo vyberte inzerát)." };
  const signed_at = str(fd.get("signed_at"));
  if (!isDate(signed_at)) return { error: "Vyplňte datum rezervace nebo smlouvy." };
  const price = money(fd.get("price"));
  const priceCurrency: PriceCurrency = fd.get("price_currency") === "EUR" ? "EUR" : "CZK";
  const sellerMode = isMode(fd.get("seller_mode")) ? (fd.get("seller_mode") as CommissionMode) : "czk";
  const buyerMode = isMode(fd.get("buyer_mode")) ? (fd.get("buyer_mode") as CommissionMode) : "czk";
  const num = (v: FormDataEntryValue | null) => {
    const s = String(v ?? "").replace(/[\s\u00a0%€]/g, "").replace(/kč$/i, "").replace(",", ".");
    return s ? Number(s) : 0;
  };
  const sellerValue = num(fd.get("seller_value"));
  const buyerValue = num(fd.get("buyer_value"));
  const rateRaw = num(fd.get("eur_rate"));
  if ([sellerValue, buyerValue, price, rateRaw].some((n) => Number.isNaN(n) || n < 0)) return { error: "Částky, procenta a kurz pište jako čísla." };
  if ((sellerMode === "pct" && sellerValue > 100) || (buyerMode === "pct" && buyerValue > 100)) return { error: "Procento z ceny musí být do 100 %." };
  const usesRate = (sellerValue && needsRate(sellerMode, priceCurrency)) || (buyerValue && needsRate(buyerMode, priceCurrency));
  const eurRate = rateRaw || null;
  if (usesRate && !eurRate) return { error: "Provize je v eurech: vyplňte kurz eura (Kč za 1 €)." };
  if (((sellerMode === "pct" && sellerValue) || (buyerMode === "pct" && buyerValue)) && !price)
    return { error: "Provize je v procentech: vyplňte sjednanou cenu." };
  const seller = commissionCzk(sellerMode, sellerValue, price || null, priceCurrency, eurRate) ?? 0;
  const buyer = commissionCzk(buyerMode, buyerValue, price || null, priceCurrency, eurRate) ?? 0;
  if (!seller && !buyer && status !== "cancelled") return { error: "Zadejte provizi od prodávajícího, od kupujícího, nebo obojí." };

  let share = existing?.share_pct ?? broker.commission_share;
  if (owner) {
    const s = Number(String(fd.get("share_pct") ?? "").replace(",", "."));
    if (!Number.isFinite(s) || s < 0 || s > 100) return { error: "Podíl makléře musí být 0 až 100 %." };
    share = s;
  } else if (!existing) {
    share = me.commission_share;
  }

  const paid_at = str(fd.get("paid_at")) ?? existing?.paid_at ?? (status === "paid" || status === "payout" ? today() : null);
  const payout_at = str(fd.get("payout_at")) ?? existing?.payout_at ?? (status === "payout" ? today() : null);

  const dealId = saveDeal({
    id,
    broker_id: broker.id,
    listing_id: listing?.id ?? null,
    title,
    kind,
    status,
    price: price || null,
    commission_seller: seller,
    commission_buyer: buyer,
    seller_mode: sellerMode,
    seller_value: sellerValue || null,
    buyer_mode: buyerMode,
    buyer_value: buyerValue || null,
    price_currency: priceCurrency,
    eur_rate: usesRate ? eurRate : null,
    share_pct: share,
    client: str(fd.get("client")),
    signed_at,
    paid_at: isDate(paid_at) ? paid_at : null,
    payout_at: isDate(payout_at) ? payout_at : null,
    note: str(fd.get("note")),
    auto: 0, // saved by hand: from now on nothing recalculates it
  });
  audit(
    me,
    existing ? "Úprava obchodu" : "Nový obchod",
    title,
    changes(existing ?? {}, { status: DEAL_STATUSES[status], price: price || null, commission_seller: seller, commission_buyer: buyer, share_pct: share }, existing ? { price: "cena", commission_seller: "provize od prodávajícího", commission_buyer: "provize od kupujícího", share_pct: "podíl makléře" } : {}) +
      (existing?.status === status ? "" : ` stav: ${DEAL_STATUSES[status]}`),
  );

  // the listing follows the deal: reservation → Rezervováno, closing → Realizováno, cancelled reservation → back on offer
  if (listing) {
    let next: "reserved" | "sold" | "active" | null = null;
    if (fd.get("close_listing") === "on" && status !== "cancelled" && listing.status !== "sold") next = "sold";
    else if (status === "reserved" && listing.status === "active") next = "reserved";
    else if (status === "cancelled" && listing.status === "reserved") {
      const otherLive = (
        db().prepare("SELECT COUNT(*) AS n FROM deals WHERE listing_id = ? AND id <> ? AND status <> 'cancelled'").get(listing.id, dealId) as { n: number }
      ).n;
      if (!otherLive) next = "active";
    }
    if (next) {
      setListingStatus(listing.id, next);
      await syncListing(listing.id);
      revalidatePath("/", "layout");
    }
  }
  refresh(listing?.id ?? existing?.listing_id);
  if (!id) redirect(`/admin/obchody/${dealId}?ulozeno=1`);
  return { ok: "Obchod uložen." };
}

/** A listing realised earlier whose expected commission never reached the earnings. */
export async function creditCommissionAction(fd: FormData) {
  const me = await requireUser();
  const l = getListing(Number(fd.get("id")));
  if (!l || l.status !== "sold" || !canEdit(me, l)) return;
  creditCommission(l.id, await eurRate(), me.id);
  audit(me, "Provize připsána do výkonu", `${l.number} ${l.title}`);
  refresh(l.id);
}

export async function payoutAction(fd: FormData) {
  const me = await requireOwner();
  const d = getDeal(Number(fd.get("id")));
  if (!d || d.status === "cancelled") return;
  db().prepare("UPDATE deals SET status = 'payout', payout_at = ?, paid_at = COALESCE(paid_at, ?) WHERE id = ?").run(today(), today(), d.id);
  audit(me, "Provize vyplacena", d.title);
  refresh(d.listing_id);
}

export async function deleteDealAction(fd: FormData) {
  const me = await requireUser();
  const d = getDeal(Number(fd.get("id")));
  if (!d || !ownsRecord(me, d.broker_id)) return;
  if (d.status === "payout" && !isOwner(me)) return;
  deleteDeal(d.id);
  audit(me, "Smazán obchod", d.title);
  // a deleted reservation frees the listing again, unless another live deal still holds it
  if (d.listing_id) {
    const l = getListing(d.listing_id);
    const live = (db().prepare("SELECT COUNT(*) AS n FROM deals WHERE listing_id = ? AND status <> 'cancelled'").get(d.listing_id) as { n: number }).n;
    if (l?.status === "reserved" && !live) {
      setListingStatus(l.id, "active");
      await syncListing(l.id);
      revalidatePath("/", "layout");
    }
  }
  refresh(d.listing_id);
  redirect("/admin/vykon");
}

/* ---------- costs ---------- */

export async function addCostAction(_prev: FinState, fd: FormData): Promise<FinState> {
  const me = await requireUser();
  const l = listingFor(me, fd.get("listing_id"));
  if (l.error) return { error: l.error };
  // one invoice can carry several services: each line is its own cost item (own category for the charts), sharing date, note and receipt
  const cats = fd.getAll("category").map(String);
  const amounts = fd.getAll("amount");
  const rates = fd.getAll("vat_rate").map(Number);
  const withVat = fd.get("vat_mode") === "gross";
  const lines: { category: CostCategory; amount: number; vat: number; vat_rate: VatRate }[] = [];
  for (let i = 0; i < cats.length; i++) {
    const raw = String(amounts[i] ?? "").trim();
    if (!raw && cats.length > 1) continue; // an empty extra line is just left out
    if (!(cats[i] in COST_CATEGORIES)) return { error: "Vyberte druh nákladu." };
    const amount = money(raw);
    if (!amount || Number.isNaN(amount) || amount < 0) return { error: `Zadejte částku v Kč${cats.length > 1 ? ` u položky ${i + 1}` : ""}.` };
    const rate = isVatRate(rates[i]) ? rates[i] : 0;
    const { base, vat } = splitVat(amount, rate as VatRate, withVat);
    lines.push({ category: cats[i] as CostCategory, amount: base, vat, vat_rate: rate as VatRate });
  }
  if (!lines.length) return { error: "Zadejte aspoň jednu položku s částkou." };
  const batch = lines.length > 1 ? crypto.randomUUID() : null;
  const spent_at = str(fd.get("spent_at")) ?? today();
  if (!isDate(spent_at)) return { error: "Datum nesedí." };
  let brokerId = l.listing?.broker_id ?? me.id;
  if (!l.listing && isOwner(me) && Number(fd.get("broker_id"))) brokerId = Number(fd.get("broker_id"));
  // receipts are checked before anything is written, so a bad file never leaves a cost without its paper
  const receipts = fd.getAll("receipt").filter((f): f is File => f instanceof File && f.size > 0);
  for (const f of receipts) {
    if (!docMime(f)) return { error: `${f.name}: doklad nahrajte jako PDF, obrázek, Word nebo Excel.` };
    if (f.size > MAX_DOC) return { error: `${f.name}: soubor má víc než 25 MB.` };
  }
  const ids = lines.map((line) =>
    addCost({
      broker_id: brokerId,
      listing_id: l.listing?.id ?? null,
      spent_at,
      category: line.category,
      amount: line.amount,
      vat: line.vat,
      vat_rate: line.vat_rate,
      supplier: str(fd.get("supplier")),
      invoice_no: str(fd.get("invoice_no")),
      deductible: l.listing && fd.get("deductible") === "on" ? 1 : 0,
      note: str(fd.get("note")),
      batch,
    }),
  );
  audit(me, "Zapsán náklad", l.listing ? `${l.listing.number} ${l.listing.title}` : "Režie", `${lines.reduce((a, x) => a + x.amount + x.vat, 0).toLocaleString("cs-CZ")} Kč`);
  const title = lines.length > 1 ? `Faktura ${spent_at} (${lines.length} položky)` : `${COST_CATEGORIES[lines[0].category].split(" (")[0]} ${spent_at}`;
  for (const f of receipts) await storeDoc(f, { listing_id: l.listing?.id ?? null, cost_id: ids[0], kind: "invoice", title, uploaded_by: me.id });
  refresh(l.listing?.id);
  const what = lines.length > 1 ? `Zapsány ${lines.length} položky` : "Náklad zapsán";
  return { ok: receipts.length ? `${what}${lines.length > 1 ? " s jedním dokladem" : " i s dokladem"}.` : `${what}.`, n: Date.now() };
}

export async function updateCostAction(_prev: FinState, fd: FormData): Promise<FinState> {
  const me = await requireUser();
  const c = getCost(Number(fd.get("id")));
  if (!c || !ownsRecord(me, c.broker_id)) return { error: "Náklad už neexistuje." };
  const l = listingFor(me, fd.get("listing_id"));
  if (l.error) return { error: l.error };
  const category = String(fd.get("category"));
  if (!(category in COST_CATEGORIES)) return { error: "Vyberte druh nákladu." };
  const base = money(fd.get("amount"));
  const rate = Number(fd.get("vat_rate"));
  if (!base || Number.isNaN(base) || base < 0) return { error: "Zadejte částku v Kč." };
  if (!isVatRate(rate)) return { error: "Vyberte sazbu DPH." };
  const spent_at = str(fd.get("spent_at"));
  if (!isDate(spent_at)) return { error: "Datum nesedí." };
  // an untouched amount keeps its VAT to the crown, a new one is counted from the base
  const vat = base === c.amount && rate === (c.vat_rate ?? 0) ? (c.vat ?? 0) : splitVat(base, rate, false).vat;
  updateCost(c.id, {
    broker_id: l.listing && l.listing.id !== c.listing_id ? (l.listing.broker_id ?? c.broker_id) : c.broker_id,
    listing_id: l.listing?.id ?? null,
    spent_at,
    category: category as CostCategory,
    amount: base,
    vat,
    vat_rate: rate,
    supplier: str(fd.get("supplier")),
    invoice_no: str(fd.get("invoice_no")),
    deductible: l.listing && fd.get("deductible") === "on" ? 1 : 0,
    note: str(fd.get("note")),
  });
  audit(me, "Úprava nákladu", `${COST_CATEGORIES[category as CostCategory]} ${spent_at}`, `${(base + vat).toLocaleString("cs-CZ")} Kč`);
  refresh(c.listing_id);
  refresh(l.listing?.id);
  redirect(l.listing ? `/admin/inzeraty/${l.listing.id}#naklady` : "/admin/vykon#naklady-h");
}

export async function editViewingAction(_prev: FinState, fd: FormData): Promise<FinState> {
  const me = await requireUser();
  const v = getViewing(Number(fd.get("id")));
  if (!v || !ownsRecord(me, v.broker_id)) return { error: "Prohlídka už neexistuje." };
  const at = str(fd.get("at"));
  if (!at || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) return { error: "Vyplňte datum a čas prohlídky." };
  const client_name = str(fd.get("client_name"));
  if (!client_name) return { error: "Vyplňte jméno klienta." };
  const status = String(fd.get("status"));
  const outcome = String(fd.get("outcome") ?? "");
  editViewing(v.id, {
    at,
    client_name,
    client_phone: str(fd.get("client_phone")),
    status: status in VIEWING_STATUSES ? (status as ViewingStatus) : v.status,
    outcome: outcome in OUTCOMES ? (outcome as Outcome) : null,
    note: str(fd.get("note")),
  });
  audit(me, "Úprava prohlídky", viewingName({ listing_id: v.listing_id, at }));
  refresh(v.listing_id);
  redirect(`/admin/inzeraty/${v.listing_id}#prohlidky`);
}

export async function deleteCostAction(fd: FormData) {
  const me = await requireUser();
  const c = getCost(Number(fd.get("id")));
  if (!c || !ownsRecord(me, c.broker_id)) return;
  // the shared receipt stays with the rest of the invoice; it goes only with the last item
  const mates = batchMates(c);
  if (mates.length) moveReceipts(c.id, mates[0]);
  else removeFilesOf({ cost_id: c.id });
  deleteCost(c.id);
  audit(me, "Smazán náklad", `${COST_CATEGORIES[c.category] ?? c.category} ${c.spent_at}`, `${(c.amount + (c.vat ?? 0)).toLocaleString("cs-CZ")} Kč`);
  refresh(c.listing_id);
}

/* ---------- viewings ---------- */

export async function addViewingAction(_prev: FinState, fd: FormData): Promise<FinState> {
  const me = await requireUser();
  const l = listingFor(me, fd.get("listing_id"));
  if (l.error) return { error: l.error };
  if (!l.listing) return { error: "Prohlídka musí patřit k inzerátu." };
  const at = str(fd.get("at"));
  if (!at || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) return { error: "Vyplňte datum a čas prohlídky." };
  const client_name = str(fd.get("client_name"));
  if (!client_name) return { error: "Vyplňte jméno klienta." };
  const status = (String(fd.get("status")) in VIEWING_STATUSES ? String(fd.get("status")) : "planned") as ViewingStatus;
  addViewing({
    broker_id: l.listing.broker_id ?? me.id,
    listing_id: l.listing.id,
    at,
    client_name,
    client_phone: str(fd.get("client_phone")),
    status,
    outcome: null,
    note: str(fd.get("note")),
  });
  audit(me, "Zapsána prohlídka", `${l.listing.number} ${l.listing.title}`, at.replace("T", " "));
  refresh(l.listing.id);
  return { ok: "Prohlídka zapsána.", n: Date.now() };
}

export async function updateViewingAction(fd: FormData) {
  const me = await requireUser();
  const v = getViewing(Number(fd.get("id")));
  if (!v || !ownsRecord(me, v.broker_id)) return;
  const status = (String(fd.get("status")) in VIEWING_STATUSES ? String(fd.get("status")) : v.status) as ViewingStatus;
  const o = String(fd.get("outcome") ?? "");
  updateViewing(v.id, { status, outcome: o in OUTCOMES ? (o as Outcome) : null, note: str(fd.get("note")) ?? v.note });
  audit(me, "Úprava prohlídky", viewingName(v));
  refresh(v.listing_id);
}

export async function deleteViewingAction(fd: FormData) {
  const me = await requireUser();
  const v = getViewing(Number(fd.get("id")));
  if (!v || !ownsRecord(me, v.broker_id)) return;
  deleteViewing(v.id);
  audit(me, "Smazána prohlídka", viewingName(v));
  refresh(v.listing_id);
}
