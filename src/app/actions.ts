"use server";

import { addLead, type LeadKind } from "@/lib/leads";
import { getListing } from "@/lib/listings";
import { addWatchdog, cleanQuery, queryLike } from "@/lib/watchdogs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type FormState = { ok?: boolean; error?: string; fields?: Record<string, string> } | null;

const KINDS: LeadKind[] = ["sell", "contact", "enquiry", "estimate"];
const EXTRA = ["address", "category", "offer", "area", "country"];

export async function submitLead(_prev: FormState, fd: FormData): Promise<FormState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim().slice(0, 4000);
  const fields = Object.fromEntries(["name", "phone", "email", "message", ...EXTRA].map((k) => [k, s(k)]));
  if (fd.get("similar") === "on") fields.similar = "on"; // keeps the tick when the form comes back with an error
  if (s("website")) return { ok: true }; // honeypot
  const kind = (KINDS.includes(s("kind") as LeadKind) ? s("kind") : "contact") as LeadKind;
  if (!fields.name) return { error: "Vyplňte prosím jméno.", fields };
  if (!fields.phone && !fields.email) return { error: "Zadejte telefon nebo e-mail, ať se vám můžeme ozvat.", fields };
  if (fields.email && !EMAIL.test(fields.email))
    return { error: "E-mail nevypadá správně. Zkontrolujte ho prosím.", fields };
  if (fd.get("consent") !== "on") return { error: "Pro odeslání potřebujeme souhlas se zpracováním údajů.", fields };
  const listingId = Number(s("listing_id")) || null;
  const wantsSimilar = fd.get("similar") === "on";
  if (wantsSimilar && !fields.email) return { error: "Podobné nabídky posíláme e-mailem. Vyplňte prosím e-mail.", fields };
  addLead({
    kind,
    listing_id: listingId,
    name: fields.name,
    phone: fields.phone || null,
    email: fields.email || null,
    message: fields.message || null,
    payload: JSON.stringify(Object.fromEntries(EXTRA.filter((k) => fields[k]).map((k) => [k, fields[k]]))),
  });
  const listing = wantsSimilar && listingId ? getListing(listingId) : null;
  if (listing) addWatchdog({ email: fields.email, name: fields.name, query: queryLike(listing), source: "reserved", listing_id: listing.id });
  return { ok: true };
}

/* ---------- hlídací pes: new listings matching a search, by e-mail ---------- */

export type WatchState = { ok?: boolean; error?: string; email?: string } | null;

export async function subscribeWatchdog(_prev: WatchState, fd: FormData): Promise<WatchState> {
  const email = String(fd.get("email") ?? "").trim().slice(0, 200);
  if (String(fd.get("website") ?? "")) return { ok: true }; // honeypot
  if (!EMAIL.test(email)) return { error: "Zadejte prosím platný e-mail.", email };
  if (fd.get("consent") !== "on") return { error: "Potřebujeme souhlas se zasíláním nabídek.", email };
  const raw = Object.fromEntries(new URLSearchParams(String(fd.get("query") ?? "")));
  addWatchdog({ email, query: cleanQuery(raw), source: "search" });
  return { ok: true };
}
