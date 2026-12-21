"use server";

import { addLead, type LeadKind } from "@/lib/leads";

export type FormState = { ok?: boolean; error?: string; fields?: Record<string, string> } | null;

const KINDS: LeadKind[] = ["sell", "contact", "enquiry", "estimate"];
const EXTRA = ["address", "category", "offer", "area", "country"];

export async function submitLead(_prev: FormState, fd: FormData): Promise<FormState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim().slice(0, 4000);
  const fields = Object.fromEntries(["name", "phone", "email", "message", ...EXTRA].map((k) => [k, s(k)]));
  if (s("website")) return { ok: true }; // honeypot
  const kind = (KINDS.includes(s("kind") as LeadKind) ? s("kind") : "contact") as LeadKind;
  if (!fields.name) return { error: "Vyplňte prosím jméno.", fields };
  if (!fields.phone && !fields.email) return { error: "Zadejte telefon nebo e-mail, ať se vám můžeme ozvat.", fields };
  if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))
    return { error: "E-mail nevypadá správně. Zkontrolujte ho prosím.", fields };
  if (fd.get("consent") !== "on") return { error: "Pro odeslání potřebujeme souhlas se zpracováním údajů.", fields };
  const listingId = Number(s("listing_id")) || null;
  addLead({
    kind,
    listing_id: listingId,
    name: fields.name,
    phone: fields.phone || null,
    email: fields.email || null,
    message: fields.message || null,
    payload: JSON.stringify(Object.fromEntries(EXTRA.filter((k) => fields[k]).map((k) => [k, fields[k]]))),
  });
  return { ok: true };
}
