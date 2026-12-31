"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormState } from "@/app/actions";
import { onConsent, rawConsent, saveConsent, setupTracking, track, visitSource } from "@/lib/track";
import { readConsent, type Consent, type TrackEvent, type Tracking } from "@/lib/tracking";

const OPEN = "lumax:cookies";

/** Starts the measuring and shows the cookie bar. Rendered only when the office has set up a service. */
export function Measure({ config }: { config: Tracking }) {
  const path = usePathname();
  useEffect(() => setupTracking(config), [config, path]);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      const a = el?.closest<HTMLAnchorElement>('a[href^="tel:"], a[href^="mailto:"]');
      if (a) track({ name: "contact", method: a.protocol === "tel:" ? "phone" : "email" });
      else if (el?.closest(".tour-start")) track({ name: "media", kind: "tour" });
    };
    const seen = new WeakSet<EventTarget>();
    const play = (e: Event) => {
      if (!(e.target instanceof HTMLVideoElement) || !e.target.controls || seen.has(e.target)) return;
      seen.add(e.target);
      track({ name: "media", kind: "video" });
    };
    document.addEventListener("click", click, true);
    document.addEventListener("play", play, true); // "play" does not bubble
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("play", play, true);
    };
  }, []);
  return <CookieBar />;
}

function CookieBar() {
  const raw = useSyncExternalStore(onConsent, rawConsent, () => "server");
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const saved = readConsent(raw);
  const first = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const show = () => {
      setMore(true);
      setOpen(true);
      requestAnimationFrame(() => first.current?.focus());
    };
    window.addEventListener(OPEN, show);
    return () => window.removeEventListener(OPEN, show);
  }, []);
  if (raw === "server" || (saved && !open)) return null;
  const done = (c: Consent) => {
    setOpen(false);
    setMore(false);
    saveConsent(c);
  };
  return (
    <section className="cookies" aria-labelledby="cookies-h">
      <h2 id="cookies-h" ref={first} tabIndex={-1}>
        Cookies na tomto webu
      </h2>
      <p>
        S vaším souhlasem měříme návštěvnost a ukazujeme vám naše nabídky i v reklamě jinde. Volbu můžete kdykoli změnit v patičce.{" "}
        <Link href="/zasady-cookies">Zásady cookies</Link>
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          done({ analytics: f.has("analytics"), marketing: f.has("marketing") });
        }}
      >
        {more ? (
          <div className="cookies-set">
            <label>
              <input type="checkbox" checked disabled readOnly />
              <span>
                <strong>Nezbytné</strong> Zapamatují si tuto volbu. Jsou zapnuté vždy.
              </span>
            </label>
            <label>
              <input type="checkbox" name="analytics" defaultChecked={saved?.analytics ?? false} />
              <span>
                <strong>Statistika</strong> Ukazuje nám, které stránky lidé čtou a kde odcházejí.
              </span>
            </label>
            <label>
              <input type="checkbox" name="marketing" defaultChecked={saved?.marketing ?? false} />
              <span>
                <strong>Reklama</strong> Připomene vám prohlížené nemovitosti a změří, zda reklama funguje.
              </span>
            </label>
          </div>
        ) : null}
        <div className="cookies-btns">
          <button type="button" className="btn btn-gold" onClick={() => done({ analytics: true, marketing: true })}>
            Přijmout vše
          </button>
          <button type="button" className="btn btn-gold" onClick={() => done({ analytics: false, marketing: false })}>
            Odmítnout
          </button>
          {more ? (
            <button type="submit" className="btn btn-line" key="save">
              Uložit výběr
            </button>
          ) : (
            <button type="button" className="btn btn-line" key="more" onClick={() => setMore(true)}>
              Nastavit
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

/** Footer link that brings the cookie bar back. */
export function CookieSettings() {
  return (
    <button type="button" className="linklike" onClick={() => window.dispatchEvent(new Event(OPEN))}>
      Nastavení cookies
    </button>
  );
}

/** Reports what the page shows, e.g. a listing. */
export function TrackView({ event }: { event: TrackEvent }) {
  const key = JSON.stringify(event);
  useEffect(() => track(JSON.parse(key) as TrackEvent), [key]);
  return null;
}

/** Reports a form the server has accepted. */
export function useLeadEvent(state: FormState) {
  const lead = state?.event;
  useEffect(() => {
    if (lead) track({ name: "lead", lead });
  }, [lead]);
}

/** Tells the office which website or ad brought the enquiry, and the server how long the form took. */
export function SourceField() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.value = visitSource();
  });
  // how long the form was open; robots send it at once (checked in app/actions.ts)
  useEffect(() => {
    const form = ref.current?.form;
    const from = performance.now();
    const add = (e: FormDataEvent) => e.formData.set("t", String(Math.round(performance.now() - from)));
    form?.addEventListener("formdata", add);
    return () => form?.removeEventListener("formdata", add);
  }, []);
  return <input type="hidden" name="source" ref={ref} />;
}

/** Remembers the source on the first page, before the visitor walks on to a form. */
export function RememberSource() {
  useEffect(() => void visitSource(), []);
  return null;
}
