import "server-only";
import { conf } from "./settings";
import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getContent } from "./content";
import { CONSENT_COOKIE, readConsent, type LeadEvent } from "./tracking";

/* Meta Conversions API: the enquiry is reported from the server too, because browsers block a part of the pixels.
   Runs only with META_CAPI_TOKEN in the environment and the visitor's consent to advertising. E-mail and phone
   leave as SHA-256 hashes, as Meta asks; name and message never leave. */

const API = "https://graph.facebook.com/v26.0";

export const capiConfigured = () => !!conf("META_CAPI_TOKEN");

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/** Digits with the country code; a nine-digit number is Czech. */
export function phoneDigits(phone: string): string {
  const d = phone.replace(/[^\d+]/g, "").replace(/^\+|^00/, "").replace(/\D/g, "");
  return d.length === 9 ? `420${d}` : d;
}

/** Reads the request now and returns the job to run after the answer; null when nothing may be sent. */
export async function capiLead(lead: LeadEvent, who: { email: string | null; phone: string | null }): Promise<(() => Promise<void>) | null> {
  const token = conf("META_CAPI_TOKEN");
  const pixel = getContent("tracking").meta;
  if (!token || !pixel) return null;
  const jar = await cookies();
  if (!readConsent(jar.get(CONSENT_COOKIE)?.value)?.marketing) return null;
  const h = await headers();
  const event = {
    event_name: "Lead",
    event_time: Math.floor(Date.now() / 1000),
    event_id: lead.id,
    action_source: "website",
    event_source_url: h.get("referer") ?? undefined,
    user_data: {
      em: who.email ? [hash(who.email.trim().toLowerCase())] : undefined,
      ph: who.phone ? [hash(phoneDigits(who.phone))] : undefined,
      client_ip_address: h.get("x-forwarded-for")?.split(",")[0].trim().replace(/^::ffff:/, "") || undefined,
      client_user_agent: h.get("user-agent") ?? undefined,
      fbp: jar.get("_fbp")?.value,
      fbc: jar.get("_fbc")?.value,
    },
    custom_data: { content_category: lead.kind, ...(lead.listing ? { content_type: "home_listing", content_ids: [lead.listing] } : {}) },
  };
  return async () => {
    const res = await fetch(`${API}/${pixel}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ data: [event], test_event_code: conf("META_TEST_EVENT_CODE") || undefined }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Meta ${res.status}: ${(await res.text()).slice(0, 200)}`);
  };
}
