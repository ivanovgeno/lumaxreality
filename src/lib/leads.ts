import "server-only";
import { db } from "./db";

export type LeadKind = "sell" | "contact" | "enquiry" | "estimate";
export type Lead = {
  id: number;
  kind: LeadKind;
  listing_id: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  payload: string;
  created_at: string;
  handled: number;
};

export function addLead(l: Omit<Lead, "id" | "created_at" | "handled">) {
  db()
    .prepare("INSERT INTO leads (kind, listing_id, name, email, phone, message, payload) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(l.kind, l.listing_id, l.name, l.email, l.phone, l.message, l.payload);
}

export type LeadRow = Lead & { listing_title: string | null; listing_slug: string | null; listing_number: string | null; broker_name: string | null };

/** All leads for the owner; for a broker only enquiries about his own listings. */
export function allLeads(brokerId?: number): LeadRow[] {
  return db()
    .prepare(
      `SELECT leads.*, listings.title AS listing_title, listings.slug AS listing_slug, listings.number AS listing_number,
              users.name AS broker_name
       FROM leads
       LEFT JOIN listings ON listings.id = leads.listing_id
       LEFT JOIN users ON users.id = listings.broker_id
       ${brokerId ? "WHERE listings.broker_id = ?" : ""}
       ORDER BY leads.created_at DESC, leads.id DESC`,
    )
    .all(...(brokerId ? [brokerId] : []))
    .map((r) => ({ ...r })) as never;
}

export function getLead(id: number): Lead | null {
  const r = db().prepare("SELECT * FROM leads WHERE id = ?").get(id);
  return r ? ({ ...r } as Lead) : null;
}

export function setLeadHandled(id: number, handled: boolean) {
  db().prepare("UPDATE leads SET handled = ? WHERE id = ?").run(handled ? 1 : 0, id);
}
