"use server";

import { after } from "next/server";
import { addLead, type LeadKind } from "@/lib/leads";
import { getListing } from "@/lib/listings";
import { addWatchdog, cleanQuery, confirmMail, describeQuery, getWatchdog } from "@/lib/watchdogs";
import { take, visitorIp } from "@/lib/limits";
import { memberByKey } from "@/lib/team";
import { mailConfigured, notifyLead, sendMail, type LeadMail } from "@/lib/mail";
import { CATEGORIES } from "@/lib/codebook";
import { capiLead } from "@/lib/meta-capi";
import type { LeadEvent } from "@/lib/tracking";
import { isRegion } from "@/lib/regions";

/** The website or the ad the visitor came from, as the browser told it. */
const source = (fd: FormData) => {
  const v = String(fd.get("source") ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 150);
  return v ? { source: v } : {};
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type FormState = { ok?: boolean; error?: string; fields?: Record<string, string>; done?: string; confirm?: boolean; event?: LeadEvent } | null;

/** Slows down robots: a form sent faster than anyone can type, or too many from one address. Null when all is well. */
async function robot(fd: FormData): Promise<string | null> {
  const ms = Number(fd.get("t"));
  const typed = fd.has("t") && Number.isFinite(ms); // set by the page itself; missing when the page's script did not run
  if (typed && ms < 2000) return "Formulář se odeslal moc rychle. Zkuste to prosím ještě jednou.";
  const ip = await visitorIp();
  if ((!typed && !take("form-plain", ip, 2, 3600)) || !take("form", ip, 6, 600) || !take("form-day", ip, 30, 86_400))
    return "Z vašeho připojení přišlo moc zpráv za sebou. Zkuste to prosím za chvíli, nebo nám zavolejte.";
  return null;
}

const KINDS: LeadKind[] = ["sell", "contact", "enquiry", "estimate"];
const HEADING = { sell: "Chce prodat", contact: "Zpráva z webu", enquiry: "Zájem o nemovitost", estimate: "Odhad ceny", buyer: "Hledá nemovitost" } as const;

/** The enquiry is already saved, so a mail problem must never reach the visitor. */
const notify = (l: LeadMail) =>
  after(async () => {
    try {
      await notifyLead(l);
    } catch (e) {
      console.error("Poptávku se nepodařilo poslat e-mailem:", (e as Error).message);
    }
  });

/** One ID for the browser and the server event, so an enquiry counts once. Advertising must never block it. */
async function measured(kind: LeadKind, who: { email: string | null; phone: string | null }, listing?: string): Promise<LeadEvent> {
  const event: LeadEvent = { id: crypto.randomUUID(), kind, listing };
  try {
    const send = await capiLead(event, who);
    if (send) after(() => send().catch((e) => console.error("Meta Conversions API:", (e as Error).message)));
  } catch (e) {
    console.error("Meta Conversions API:", (e as Error).message);
  }
  return event;
}

const EXTRA = ["address", "category", "offer", "area", "country"];

export async function submitLead(_prev: FormState, fd: FormData): Promise<FormState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim().slice(0, 4000);
  const fields = Object.fromEntries(["name", "phone", "email", "message", ...EXTRA].map((k) => [k, s(k)]));
  if (s("website")) return { ok: true }; // honeypot
  const kind = (KINDS.includes(s("kind") as LeadKind) ? s("kind") : "contact") as LeadKind;
  if (!fields.name) return { error: "Vyplňte prosím jméno.", fields };
  if (!fields.phone && !fields.email) return { error: "Zadejte telefon nebo e-mail, ať se vám můžeme ozvat.", fields };
  if (fields.email && !EMAIL.test(fields.email))
    return { error: "E-mail nevypadá správně. Zkontrolujte ho prosím.", fields };
  if (fd.get("consent") !== "on") return { error: "Pro odeslání potřebujeme souhlas se zpracováním údajů.", fields };
  const stop = await robot(fd);
  if (stop) return { error: stop, fields };
  const listing = getListing(Number(s("listing_id")) || 0);
  const listingId = listing?.id ?? null;
  const to = s("to") ? memberByKey(s("to")) : null;
  const lead = { kind, listing_id: listingId, name: fields.name, phone: fields.phone || null, email: fields.email || null, message: fields.message || null };
  addLead({
    ...lead,
    payload: JSON.stringify({ ...Object.fromEntries(EXTRA.filter((k) => fields[k]).map((k) => [k, fields[k]])), ...source(fd) }),
    broker_id: to?.id ?? null,
    to_name: to?.name ?? null,
  });
  notify({ ...lead, heading: HEADING[kind], listingId, to, lines: fields.address ? [`Nemovitost: ${fields.address}`] : [] });
  return { ok: true, event: await measured(kind, lead, listing?.number) };
}

/* ---------- Buďte první: what the buyer looks for and where ---------- */

export async function submitBuyer(_prev: FormState, fd: FormData): Promise<FormState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim().slice(0, 300);
  if (s("website")) return { ok: true, done: "Děkujeme" }; // honeypot
  const fields = Object.fromEntries(["offer", "category", "place", "detail", "name", "email", "phone", "consent"].map((k) => [k, s(k)]));
  if (!fields.name) return { error: "Vyplňte prosím jméno.", fields };
  if (!EMAIL.test(fields.email)) return { error: "Nabídky posíláme e-mailem. Zadejte prosím platnou adresu.", fields };
  if (fd.get("consent") !== "on") return { error: "Pro zasílání nabídek potřebujeme váš souhlas.", fields };
  const stop = await robot(fd);
  if (stop) return { error: stop, fields };
  const [c, name = ""] = s("place").split(":");
  const country = c === "EG" ? "EG" : "CZ";
  const place = country === "CZ" ? (isRegion(name) ? `CZ:${name}` : "CZ") : name ? `EG:${name}` : "EG";
  const query = cleanQuery({
    country,
    offer: country === "EG" ? undefined : fields.offer === "rent" ? "rent" : "sale", // Egypt is sale only
    category: fields.category in CATEGORIES ? fields.category : undefined,
    place,
  });
  const want = describeQuery(query);
  const dog = getWatchdog(addWatchdog({ email: fields.email, name: fields.name, query, source: "search" }))!;
  // at most three letters a day to one address, so nobody can flood a stranger's mailbox through us
  if (!dog.confirmed_at && mailConfigured() && take("confirm", dog.email, 3, 86_400)) {
    const m = confirmMail(dog);
    after(() => sendMail(dog.email, m.subject, m.text).catch((e) => console.error("Žádost o potvrzení se nepodařilo poslat:", (e as Error).message)));
  }
  const lead = { kind: "buyer" as const, listing_id: null, name: fields.name, phone: fields.phone || null, email: fields.email, message: null };
  addLead({ ...lead, payload: JSON.stringify({ want, ...(fields.detail ? { detail: fields.detail } : {}), ...source(fd) }) });
  notify({ ...lead, heading: HEADING.buyer, lines: [`Hledá: ${want}`, ...(fields.detail ? [`Místo: ${fields.detail}`] : [])] });
  return { ok: true, done: want, confirm: mailConfigured(), event: await measured("buyer", lead) };
}
