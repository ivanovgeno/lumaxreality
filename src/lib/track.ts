import { CONSENT_COOKIE, CONSENT_DAYS, readConsent, writeConsent, type Consent, type TrackEvent, type Tracking } from "./tracking";

/* Browser side of the measuring. No third-party script is loaded before the visitor agrees, and each service
   starts only with the consent it needs. One event of ours is translated to the language of every service. */

type Any = Record<string, unknown>;
type Fn = ((...a: unknown[]) => void) & Any;
type W = Window & {
  dataLayer?: unknown[];
  fbq?: Fn;
  _fbq?: Fn;
  ttq?: unknown[] & Any;
  TiktokAnalyticsObject?: string;
  rc?: { retargetingHit?: (c: Any) => void; conversionHit?: (c: Any) => void };
};
const w = () => window as unknown as W;

type Provider = {
  id: string;
  needs: (keyof Consent)[];
  start: () => void;
  /** a new address inside the website; the first page right after start too */
  page: () => void;
  event: (e: TrackEvent) => void;
};

function script(src: string, onload?: () => void) {
  const s = document.createElement("script");
  s.src = src;
  s.async = true;
  if (onload) s.onload = onload;
  document.head.appendChild(s);
}

/* ---------- Google ---------- */

// gtag.js reads the Arguments object itself, an array would be ignored
const gtag = function () {
  const l = (w().dataLayer ??= []);
  // eslint-disable-next-line prefer-rest-params
  l.push(arguments);
} as unknown as (...a: unknown[]) => void;

const googleConsent = (c: Consent) => ({
  analytics_storage: c.analytics ? "granted" : "denied",
  ad_storage: c.marketing ? "granted" : "denied",
  ad_user_data: c.marketing ? "granted" : "denied",
  ad_personalization: c.marketing ? "granted" : "denied",
});

let googleReady = false;
/** Consent Mode v2: everything denied by default, then the visitor's choice, and only then the tags. */
function googleBase(tag?: string) {
  if (!googleReady) {
    googleReady = true;
    gtag("consent", "default", googleConsent({ analytics: false, marketing: false }));
    gtag("consent", "update", googleConsent(consent!));
  }
  if (tag && !document.querySelector("script[data-gtag]")) {
    gtag("js", new Date());
    script(`https://www.googletagmanager.com/gtag/js?id=${tag}`);
    document.head.lastElementChild!.setAttribute("data-gtag", "");
  }
}

function ga4(id: string): Provider {
  const send = (name: string, p: Any) => gtag("event", name, { ...p, send_to: id });
  return {
    id: "ga4",
    needs: ["analytics"],
    start() {
      googleBase(id);
      gtag("config", id); // counts the first page; further pages come from GA4 "enhanced measurement" (history changes)
    },
    page() {},
    event(e) {
      if (e.name === "listing") {
        const l = e.listing;
        const value = l.price ? { value: l.price, currency: l.currency } : {};
        send("view_item", { ...value, items: [{ item_id: l.id, item_name: l.name, item_category: l.category, item_category2: l.offer, item_category3: l.country, item_category4: l.city, ...(l.price ? { price: l.price } : {}) }] });
      } else if (e.name === "search") send("search", { search_term: e.term });
      else if (e.name === "lead") send("generate_lead", { lead_source: "web", lead_type: e.lead.kind, listing_id: e.lead.listing });
      else if (e.name === "contact") send(e.method === "phone" ? "phone_click" : "email_click", {});
      else send(e.kind === "tour" ? "tour_open" : "listing_video_play", {});
    },
  };
}

function gads(id: string, leadLabel: string, callLabel: string): Provider {
  const conversion = (label: string, p: Any) => label && gtag("event", "conversion", { send_to: `${id}/${label}`, ...p });
  let first = true;
  return {
    id: "gads",
    needs: ["marketing"],
    start() {
      googleBase(id);
      gtag("config", id);
    },
    page() {
      if (!first) gtag("event", "page_view", { send_to: id, page_location: location.href }); // config counted the first one
      first = false;
    },
    event(e) {
      if (e.name === "listing")
        gtag("event", "view_item", {
          send_to: id,
          ...(e.listing.price ? { value: e.listing.price, currency: e.listing.currency } : {}),
          items: [{ id: e.listing.id, google_business_vertical: "real_estate" }],
        });
      else if (e.name === "lead") conversion(leadLabel, { transaction_id: e.lead.id });
      else if (e.name === "contact" && e.method === "phone") conversion(callLabel, {});
    },
  };
}

/** A container is run by whoever has its password, so it gets in only with both consents. */
function gtm(id: string): Provider {
  const push = (o: Any) => (w().dataLayer ??= []).push(o);
  return {
    id: "gtm",
    needs: ["analytics", "marketing"],
    start() {
      googleBase();
      push({ "gtm.start": Date.now(), event: "gtm.js" });
      script(`https://www.googletagmanager.com/gtm.js?id=${id}`);
    },
    page: () => void push({ event: "lumax_page", page_path: location.pathname }),
    event: ({ name, ...data }) => void push({ event: `lumax_${name}`, ...data }),
  };
}

/* ---------- Meta ---------- */

function meta(id: string): Provider {
  const fbq = (...a: unknown[]) => w().fbq?.(...a);
  return {
    id: "meta",
    needs: ["marketing"],
    start() {
      if (!w().fbq) {
        const queue: unknown[] = [];
        const f = function (...a: unknown[]) {
          const call = f.callMethod as ((...x: unknown[]) => void) | undefined;
          if (call) call.apply(f, a);
          else queue.push(a);
        } as Fn;
        Object.assign(f, { push: f, loaded: true, version: "2.0", queue });
        f.disablePushState = true; // page views are sent by page() below, once each
        w().fbq = f;
        w()._fbq ??= f;
        script("https://connect.facebook.net/en_US/fbevents.js");
      }
      fbq("set", "autoConfig", false, id); // no reading of forms and buttons on its own
      fbq("init", id);
    },
    page: () => fbq("track", "PageView"),
    event(e) {
      if (e.name === "listing") {
        const l = e.listing;
        fbq("track", "ViewContent", {
          content_type: "home_listing",
          content_ids: [l.id],
          content_name: l.name,
          city: l.city,
          region: l.region,
          country: l.country === "EG" ? "Egypt" : "Czech Republic",
          ...(l.price ? { value: l.price, currency: l.currency } : {}),
        });
      } else if (e.name === "search") fbq("track", "Search", { content_type: "home_listing", search_string: e.term });
      else if (e.name === "lead")
        fbq(
          "track",
          "Lead",
          { content_category: e.lead.kind, ...(e.lead.listing ? { content_type: "home_listing", content_ids: [e.lead.listing] } : {}) },
          { eventID: e.lead.id }, // the same ID as the server event, so Meta counts the enquiry once
        );
      else if (e.name === "contact") fbq("track", "Contact", { content_category: e.method });
      else fbq("trackCustom", e.kind === "tour" ? "TourOpen" : "VideoPlay");
    },
  };
}

/* ---------- TikTok ---------- */

function tiktok(id: string): Provider {
  const call = (m: string, ...a: unknown[]) => (w().ttq?.[m] as Fn | undefined)?.(...a);
  return {
    id: "tiktok",
    needs: ["marketing"],
    start() {
      if (!w().ttq) {
        const q = [] as unknown as unknown[] & Any;
        w().TiktokAnalyticsObject = "ttq";
        w().ttq = q;
        q.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
        for (const m of q.methods as string[]) q[m] = (...a: unknown[]) => void q.push([m, ...a]);
        const src = "https://analytics.tiktok.com/i18n/pixel/events.js";
        q._i = { [id]: Object.assign([], { _u: src }) };
        q._t = { [id]: Date.now() };
        q._o = { [id]: {} };
        script(`${src}?sdkid=${id}&lib=ttq`);
      }
      call("page"); // further pages are counted by the pixel itself when the address changes
    },
    page() {},
    event(e) {
      if (e.name === "listing")
        call("track", "ViewContent", { content_id: e.listing.id, content_type: "product", content_name: e.listing.name, ...(e.listing.price ? { value: e.listing.price, currency: e.listing.currency } : {}) });
      else if (e.name === "search") call("track", "Search", { query: e.term });
      else if (e.name === "lead") call("track", "SubmitForm", { content_name: e.lead.kind, ...(e.lead.listing ? { content_id: e.lead.listing, content_type: "product" } : {}) }, { event_id: e.lead.id });
      else if (e.name === "contact") call("track", "Contact", { content_name: e.method });
    },
  };
}

/* ---------- Sklik (Seznam) ---------- */

function sklik(rtg: string, conv: string): Provider {
  const waiting: (() => void)[] = [];
  let ready = false;
  const run = (f: () => void) => void (ready ? f() : waiting.push(f));
  return {
    id: "sklik",
    needs: ["marketing"],
    start: () =>
      script("https://c.seznam.cz/js/rc.js", () => {
        ready = true;
        waiting.splice(0).forEach((f) => f());
      }),
    page() {
      const rtgUrl = location.origin + location.pathname;
      if (rtg) run(() => w().rc?.retargetingHit?.({ rtgId: Number(rtg), rtgUrl, consent: 1 }));
    },
    event(e) {
      if (e.name === "lead" && conv) run(() => w().rc?.conversionHit?.({ id: Number(conv), value: null, consent: 1 }));
    },
  };
}

/* ---------- the switchboard ---------- */

let consent: Consent | null = null;
let providers: Provider[] = [];
const running = new Set<Provider>();
let path = "";
/** What this page has already shown, for services that start only now (consent given on this page). */
let shown: { key: string; e: TrackEvent }[] = [];
const leads = new Set<string>();

// the unsubscribe link carries a personal code in its address: nothing is measured there
const isPrivate = () => location.pathname.startsWith("/hlidaci-pes");

const safe = (f: () => void) => {
  try {
    f();
  } catch (e) {
    console.error("Měření:", e); // a broken pixel must never break the website
  }
};

function startAllowed() {
  if (!consent || isPrivate()) return;
  for (const p of providers) {
    if (running.has(p) || !p.needs.every((n) => consent![n])) continue;
    running.add(p);
    safe(() => {
      p.start();
      p.page();
      for (const s of shown) p.event(s.e);
    });
  }
}

export function setupTracking(t: Tracking) {
  if (!providers.length) {
    providers = [
      t.ga4 && ga4(t.ga4),
      t.gads && gads(t.gads, t.gadsLead, t.gadsCall),
      t.gtm && gtm(t.gtm),
      t.meta && meta(t.meta),
      t.tiktok && tiktok(t.tiktok),
      (t.sklikRtg || t.sklikConv) && sklik(t.sklikRtg, t.sklikConv),
    ].filter((p): p is Provider => !!p);
    consent = getConsent();
  }
  trackPage();
}

/** Call on every render of a new address; the same address counts once. */
export function trackPage() {
  if (location.pathname !== path) {
    path = location.pathname;
    shown = [];
    if (!isPrivate()) for (const p of running) safe(p.page);
  }
  startAllowed();
}

export function track(e: TrackEvent) {
  trackPage();
  if (e.name === "listing" || e.name === "search" || e.name === "lead") {
    const key = JSON.stringify(e);
    if (shown.some((s) => s.key === key) || leads.has(key)) return;
    if (e.name === "lead") leads.add(key); // never repeated: an enquiry sent before the consent is not reported afterwards
    else shown.push({ key, e });
  }
  if (!isPrivate()) for (const p of running) safe(() => p.event(e));
}

/* ---------- consent in the browser ---------- */

const listeners = new Set<() => void>();
export const onConsent = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));
export const rawConsent = () => document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`))?.[1] ?? "";
const getConsent = () => readConsent(rawConsent());

const cookie = (name: string, value: string, maxAge: number, domain = "") =>
  (document.cookie = `${name}=${value}; path=/; max-age=${maxAge}; samesite=lax${domain ? `; domain=${domain}` : ""}${location.protocol === "https:" ? "; secure" : ""}`);

const ANALYTICS_COOKIES = /^(_ga|_gid|_gat)/;
const MARKETING_COOKIES = /^(_gcl|_gac|_fbp|_fbc|_ttp|_tt_|ttcsid)/;

export function saveConsent(next: Consent) {
  const before = getConsent();
  cookie(CONSENT_COOKIE, writeConsent(next), CONSENT_DAYS * 86400);
  const off = { analytics: !!before?.analytics && !next.analytics, marketing: !!before?.marketing && !next.marketing };
  if (off.analytics || off.marketing) {
    const parts = location.hostname.split(".");
    const domains = ["", ...parts.map((_, i) => parts.slice(i).join(".")).filter((d) => d.includes("."))];
    for (const name of document.cookie.split("; ").map((c) => c.split("=")[0]))
      if ((off.analytics && ANALYTICS_COOKIES.test(name)) || (off.marketing && MARKETING_COOKIES.test(name))) for (const d of domains) cookie(name, "", 0, d);
    location.reload(); // the only sure way to stop scripts that already run
    return;
  }
  consent = next;
  if (googleReady) gtag("consent", "update", googleConsent(next));
  startAllowed();
  listeners.forEach((f) => f());
}

/* ---------- where the visitor came from ---------- */

let source: string | undefined;
/** "facebook / cpc / jaro-2027", "google.com" or "" for a direct visit. Kept only in memory, no cookie. */
export function visitSource(): string {
  if (source !== undefined) return source;
  const q = new URLSearchParams(location.search);
  const utm = ["utm_source", "utm_medium", "utm_campaign"].map((k) => q.get(k)?.trim()).filter(Boolean);
  if (utm.length) source = utm.join(" / ");
  else if (q.has("gclid") || q.has("gbraid") || q.has("wbraid")) source = "Google Ads";
  else if (q.has("ttclid")) source = "TikTok";
  else {
    let from = "";
    try {
      from = document.referrer ? new URL(document.referrer).hostname.replace(/^(www|l|lm|m)\./, "") : "";
    } catch {}
    source = from === location.hostname.replace(/^www\./, "") ? "" : from || (q.has("fbclid") ? "Facebook / Instagram" : "");
  }
  return (source = source.slice(0, 150));
}
