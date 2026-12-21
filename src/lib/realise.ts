import "server-only";
import { db } from "./db";
import { commissionCzk, needsRate } from "./commission";
import { getDeal, saveDeal, today, type Deal } from "./finance";
import { getForecast } from "./forecast";
import { getListing, type Listing } from "./listings";
import { getUser } from "./users";

/*
  Realizováno → earnings. Výkon adds up deals, so a listing marked as realised needs one. It is founded here from the
  expected commission typed on the listing (deals.auto = 1). Once somebody saves the deal in its own form it is theirs
  (auto = 0) and nothing here touches it again; the same goes for a paid or paid-out one.
*/

export type Credit =
  | "credited" // a deal exists (new, updated, or written by hand earlier)
  | "no-commission" // no expected commission on the listing
  | "no-price" // a percentage without a price
  | "no-rate" // euros and the CNB rate could not be fetched
  | "no-broker";

const pad = (n: number) => String(n).padStart(2, "0");
const day = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const dealsOf = (listingId: number) =>
  db().prepare("SELECT id, status, auto FROM deals WHERE listing_id = ? ORDER BY id").all(listingId) as unknown as Pick<Deal, "id" | "status" | "auto">[];

/** Put the listing's expected commission into the earnings. Safe to call again: it never founds a second deal. */
export function creditCommission(listingId: number, eurRate: number | null, actorId?: number): Credit {
  const l = getListing(listingId);
  if (!l) return "no-commission";
  const live = dealsOf(l.id).filter((d) => d.status !== "cancelled");
  const own = live.find((d) => d.auto && d.status === "signed");
  if (live.length && !own) return "credited";

  const f = getForecast(l.id);
  if (!f || (!f.seller_value && !f.buyer_value)) return own ? "credited" : "no-commission";
  const old = own ? getDeal(own.id) : null;
  const rate = old?.eur_rate ?? eurRate; // the rate and the broker's share stay as they were on the day of the deal
  const seller = commissionCzk(f.seller_mode, f.seller_value ?? 0, l.price, l.currency, rate);
  const buyer = commissionCzk(f.buyer_mode, f.buyer_value ?? 0, l.price, l.currency, rate);
  if (seller === null || buyer === null) {
    if (old) return "credited";
    const pctNoPrice = !l.price && ((f.seller_mode === "pct" && f.seller_value) || (f.buyer_mode === "pct" && f.buyer_value));
    return pctNoPrice ? "no-price" : "no-rate";
  }
  const broker = old ? null : (l.broker_id && getUser(l.broker_id)) || (actorId && getUser(actorId)) || null;
  if (!old && !broker) return "no-broker";
  const usesRate = (f.seller_value && needsRate(f.seller_mode, l.currency)) || (f.buyer_value && needsRate(f.buyer_mode, l.currency));

  saveDeal({
    id: old?.id,
    broker_id: old?.broker_id ?? broker!.id,
    listing_id: l.id,
    title: l.title,
    kind: l.offer,
    status: "signed",
    price: l.price,
    commission_seller: seller,
    commission_buyer: buyer,
    seller_mode: f.seller_mode,
    seller_value: f.seller_value,
    buyer_mode: f.buyer_mode,
    buyer_value: f.buyer_value,
    price_currency: l.currency,
    eur_rate: usesRate ? rate : null,
    share_pct: old?.share_pct ?? broker!.commission_share,
    client: old?.client ?? null,
    signed_at: l.closed_at ? day(l.closed_at) : old?.signed_at ?? today(),
    paid_at: null,
    payout_at: null,
    note: old?.note ?? "Založeno automaticky při přepnutí na Realizováno, z očekávané provize v inzerátu.",
    auto: 1,
  });
  return "credited";
}

/**
 * Call after a listing's status may have changed. Realised: credit the commission. Back from realised to an open or
 * cancelled listing: take the automatic deal out again, so the money is not counted for something that is not sold.
 */
export function followStatus(listingId: number, before: Listing["status"] | undefined, eurRate: number | null, actorId?: number, commissionChanged = false) {
  const now = getListing(listingId)?.status;
  if (now === "sold") {
    const auto = dealsOf(listingId).some((d) => d.auto && d.status === "signed");
    // a deal deleted on purpose must not come back just because somebody fixed a typo in the listing
    if (before !== "sold" || commissionChanged || auto) creditCommission(listingId, eurRate, actorId);
  } else if (before === "sold" && now && now !== "archived") {
    db().prepare("DELETE FROM deals WHERE listing_id = ? AND auto = 1 AND status = 'signed'").run(listingId);
  }
}

/** Realised listings with an expected commission that never got a deal, so nobody earned anything on paper. */
export function realisedWithoutDeal(brokerId?: number): Pick<Listing, "id" | "number" | "title">[] {
  return (
    db()
      .prepare(
        `SELECT l.id, l.number, l.title FROM listings l JOIN listing_forecast f ON f.listing_id = l.id
         WHERE l.status = 'sold' AND (COALESCE(f.seller_value, 0) > 0 OR COALESCE(f.buyer_value, 0) > 0)
           AND NOT EXISTS (SELECT 1 FROM deals d WHERE d.listing_id = l.id) ${brokerId ? "AND l.broker_id = ?" : ""}
         ORDER BY l.closed_at DESC`,
      )
      .all(...(brokerId ? [brokerId] : [])) as unknown as Pick<Listing, "id" | "number" | "title">[]
  ).map((r) => ({ ...r }));
}
