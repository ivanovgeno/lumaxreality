/* Measuring and advertising: the settings and the visitor's consent. Shared by the server and the browser.
   Nothing here is secret: the IDs are visible in the page source of every website that uses them.
   The only secret, the Meta Conversions API token, stays in the environment (src/lib/meta-capi.ts). */

export type Tracking = {
  ga4: string; // G-XXXXXXXXXX
  gads: string; // AW-123456789
  gadsLead: string; // conversion label: a sent form
  gadsCall: string; // conversion label: a click on a phone number
  meta: string; // pixel (dataset) ID
  tiktok: string;
  sklikRtg: string;
  sklikConv: string;
  gtm: string; // GTM-XXXXXXX, optional
  verifyGoogle: string;
  verifyMeta: string;
  verifySeznam: string;
};
export type TrackingKey = keyof Tracking;

/** What each value must look like. The values end up in script addresses, so nothing else gets through. */
export const TRACKING_FIELDS: Record<TrackingKey, { label: string; re: RegExp; sample: string }> = {
  ga4: { label: "Google Analytics 4", re: /^G-[A-Z0-9]{4,16}$/, sample: "G-XXXXXXXXXX" },
  gads: { label: "Google Ads", re: /^AW-\d{6,14}$/, sample: "AW-123456789" },
  gadsLead: { label: "Štítek konverze: odeslaný formulář", re: /^[\w-]{6,40}$/, sample: "AbCdEfGhIjKlMnOp" },
  gadsCall: { label: "Štítek konverze: klik na telefon", re: /^[\w-]{6,40}$/, sample: "AbCdEfGhIjKlMnOp" },
  meta: { label: "Meta Pixel", re: /^\d{10,20}$/, sample: "123456789012345" },
  tiktok: { label: "TikTok Pixel", re: /^[A-Z0-9]{12,30}$/, sample: "C4XXXXXXXXXXXXXXXXXX" },
  sklikRtg: { label: "Sklik: ID retargetingu", re: /^\d{3,12}$/, sample: "123456" },
  sklikConv: { label: "Sklik: ID konverze", re: /^\d{3,12}$/, sample: "100000000" },
  gtm: { label: "Google Tag Manager", re: /^GTM-[A-Z0-9]{4,12}$/, sample: "GTM-XXXXXXX" },
  verifyGoogle: { label: "Google Search Console", re: /^[\w-]{20,100}$/, sample: "kód z content=\"…\"" },
  verifyMeta: { label: "Meta: ověření domény", re: /^[a-z0-9]{20,64}$/, sample: "kód z content=\"…\"" },
  verifySeznam: { label: "Seznam Webmaster", re: /^[\w-]{8,100}$/, sample: "kód z content=\"…\"" },
};
export const TRACKING_KEYS = Object.keys(TRACKING_FIELDS) as TrackingKey[];

export const usesAnalytics = (t: Tracking) => !!t.ga4;
export const usesMarketing = (t: Tracking) => !!(t.gads || t.meta || t.tiktok || t.sklikRtg || t.sklikConv);
/** Without a single service there is nothing to consent to, so the cookie bar stays away. */
export const measures = (t: Tracking) => usesAnalytics(t) || usesMarketing(t) || !!t.gtm;

/* ---------- consent ---------- */

export const CONSENT_COOKIE = "lumax_consent";
export const CONSENT_DAYS = 180;
export type Consent = { analytics: boolean; marketing: boolean };

/** Raise the version when a new purpose is added: everyone is then asked again. */
const VERSION = "v1";
export const writeConsent = (c: Consent) => `${VERSION}.a${c.analytics ? 1 : 0}.m${c.marketing ? 1 : 0}`;
export function readConsent(raw: string | null | undefined): Consent | null {
  const m = raw?.match(/^v1\.a([01])\.m([01])$/);
  return m ? { analytics: m[1] === "1", marketing: m[2] === "1" } : null;
}

/* ---------- events ---------- */

export type ListingInfo = {
  id: string; // the listing number, the same in the pages, the events and the ad catalogues
  name: string;
  price: number | null;
  currency: "CZK" | "EUR";
  offer: "sale" | "rent";
  category: string;
  city: string;
  region: string;
  country: "CZ" | "EG";
};
export type LeadEvent = { id: string; kind: string; listing?: string };

export type TrackEvent =
  | { name: "listing"; listing: ListingInfo }
  | { name: "search"; term: string; country?: string }
  | { name: "lead"; lead: LeadEvent }
  | { name: "contact"; method: "phone" | "email" }
  | { name: "media"; kind: "video" | "tour" };
