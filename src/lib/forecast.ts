import "server-only";
import { db } from "./db";
import { commissionCzk, isMode, type CommissionMode } from "./commission";
import { allListings, type Listing } from "./listings";
import { allUsers } from "./users";

/**
 * Expected commission typed on a listing before any deal exists. Internal only: it lives in its own
 * table and is never part of the Listing object that the web, the feeds and the portals read.
 */
export type Forecast = {
  listing_id: number;
  seller_mode: CommissionMode;
  seller_value: number | null;
  buyer_mode: CommissionMode;
  buyer_value: number | null;
  note: string | null;
};

export function getForecast(listingId: number): Forecast | null {
  const r = db().prepare("SELECT listing_id, seller_mode, seller_value, buyer_mode, buyer_value, note FROM listing_forecast WHERE listing_id = ?").get(listingId);
  return r ? ({ ...(r as object) } as Forecast) : null;
}

export function saveForecast(listingId: number, f: Omit<Forecast, "listing_id"> | null) {
  if (!f || (!f.seller_value && !f.buyer_value && !f.note)) {
    db().prepare("DELETE FROM listing_forecast WHERE listing_id = ?").run(listingId);
    return;
  }
  db()
    .prepare(
      `INSERT INTO listing_forecast (listing_id, seller_mode, seller_value, buyer_mode, buyer_value, note, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(listing_id) DO UPDATE SET seller_mode = excluded.seller_mode, seller_value = excluded.seller_value,
         buyer_mode = excluded.buyer_mode, buyer_value = excluded.buyer_value, note = excluded.note, updated_at = excluded.updated_at`,
    )
    .run(listingId, isMode(f.seller_mode) ? f.seller_mode : "pct", f.seller_value, isMode(f.buyer_mode) ? f.buyer_mode : "czk", f.buyer_value, f.note);
}

/** Listings whose expected commission still counts: not closed, not cancelled, and with no live deal yet. */
const OPEN: Listing["status"][] = ["draft", "active", "reserved", "paused"];

export type ForecastRow = {
  listing: Pick<Listing, "id" | "number" | "title" | "status" | "price" | "currency" | "broker_id" | "broker_name">;
  seller: number | null;
  buyer: number | null;
  gross: number;
  costs: number;
  net: number;
  share_pct: number;
  broker_amount: number;
  office_amount: number;
  /** a percentage without a price or euros without a rate: the amount is incomplete */
  incomplete: boolean;
};

export function forecastRows(brokerId: number | undefined, eurRate: number | null): ForecastRow[] {
  const d = db();
  const forecasts = new Map(
    (d.prepare("SELECT listing_id, seller_mode, seller_value, buyer_mode, buyer_value, note FROM listing_forecast").all() as unknown as Forecast[]).map((f) => [f.listing_id, { ...f }]),
  );
  if (!forecasts.size) return [];
  const withDeal = new Set(
    (d.prepare("SELECT DISTINCT listing_id FROM deals WHERE listing_id IS NOT NULL AND status <> 'cancelled'").all() as { listing_id: number }[]).map((r) => r.listing_id),
  );
  const costs = new Map(
    (d.prepare("SELECT listing_id, SUM(amount) AS s FROM costs WHERE deductible = 1 AND listing_id IS NOT NULL GROUP BY listing_id").all() as { listing_id: number; s: number }[]).map((r) => [r.listing_id, r.s]),
  );
  const share = new Map(allUsers().map((u) => [u.id, u.commission_share]));
  return allListings(brokerId)
    .filter((l) => OPEN.includes(l.status) && forecasts.has(l.id) && !withDeal.has(l.id))
    .map((l) => {
      const f = forecasts.get(l.id)!;
      const s = f.seller_value ? commissionCzk(f.seller_mode, f.seller_value, l.price, l.currency, eurRate) : 0;
      const b = f.buyer_value ? commissionCzk(f.buyer_mode, f.buyer_value, l.price, l.currency, eurRate) : 0;
      const gross = (s ?? 0) + (b ?? 0);
      const c = costs.get(l.id) ?? 0;
      const net = gross - c;
      const pct = (l.broker_id && share.get(l.broker_id)) ?? 50;
      const broker_amount = Math.round((net * pct) / 100);
      return {
        listing: { id: l.id, number: l.number, title: l.title, status: l.status, price: l.price, currency: l.currency, broker_id: l.broker_id, broker_name: l.broker_name },
        seller: s,
        buyer: b,
        gross,
        costs: c,
        net,
        share_pct: pct,
        broker_amount,
        office_amount: net - broker_amount,
        incomplete: s === null || b === null,
      };
    })
    .filter((r) => r.gross > 0 || r.incomplete);
}
