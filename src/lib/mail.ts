import "server-only";
import { CONTACT } from "@/components/site";
import { getListing } from "./listings";
import type { Member } from "./team";

/* Outgoing e-mail through Resend (https://resend.com). Without RESEND_API_KEY and MAIL_FROM nothing is sent
   and everything stays readable in Administrace → Poptávky. */

export const mailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export async function sendMail(to: string, subject: string, text: string, replyTo?: string | null) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text, reply_to: replyTo || process.env.MAIL_REPLY_TO || undefined }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export type LeadMail = {
  heading: string;
  name: string;
  phone: string | null;
  email: string | null;
  message: string | null;
  lines?: string[];
  listingId?: number | null;
  /** the team member the visitor wrote to */
  to?: Member | null;
};

/** Every enquiry goes straight to its person: the chosen team member, else the broker of the listing, else the office. */
export async function notifyLead(l: LeadMail) {
  if (!mailConfigured()) return;
  const listing = l.listingId ? getListing(l.listingId) : null;
  const to = l.to?.email || (l.to ? null : listing?.broker_email) || CONTACT.email;
  const site = process.env.PUBLIC_SITE_URL ?? "https://www.lumaxreality.cz";
  const text = [
    l.to ? `Zpráva pro: ${l.to.name}` : null,
    `Jméno: ${l.name}`,
    l.phone ? `Telefon: ${l.phone}` : null,
    l.email ? `E-mail: ${l.email}` : null,
    listing ? `Nemovitost: ${listing.title} (č. ${listing.number})` : null,
    ...(l.lines ?? []),
    l.message ? `\n${l.message}` : null,
    `\nPoptávka je uložená i v administraci: ${site}/admin/poptavky`,
  ]
    .filter((x) => x !== null)
    .join("\n");
  await sendMail(to, `${l.heading}: ${l.name.replace(/[\r\n]+/g, " ")}`, text, l.email);
}
