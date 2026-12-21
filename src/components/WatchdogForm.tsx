"use client";

import Link from "next/link";
import { useActionState } from "react";
import { subscribeWatchdog, type WatchState } from "@/app/actions";
import { IconBell } from "./icons";

/** "Hlídací pes" under the search results: new listings matching this search, by e-mail. */
export function WatchdogForm({ query, label }: { query: string; label: string }) {
  const [state, action, pending] = useActionState<WatchState, FormData>(subscribeWatchdog, null);
  if (state?.ok)
    return (
      <div className="watchdog" data-done="true" role="status">
        <IconBell />
        <div>
          <strong>Hlídáme za vás</strong>
          <p>Jakmile se objeví nová nabídka podle hledání „{label}“, pošleme vám ji e-mailem.</p>
        </div>
      </div>
    );
  return (
    <form action={action} className="watchdog" noValidate>
      <IconBell />
      <div className="watchdog-text">
        <strong>Upozornit na nové nabídky</strong>
        <p>{label}. Nové nemovitosti podle tohoto hledání vám pošleme e-mailem.</p>
      </div>
      <input type="hidden" name="query" value={query} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
      <div className="watchdog-row">
        <label className="sr-only" htmlFor="wd-email">
          E-mail
        </label>
        <input id="wd-email" name="email" type="email" autoComplete="email" placeholder="váš@e-mail.cz" defaultValue={state?.email} required />
        <button className="btn btn-gold" type="submit" disabled={pending}>
          {pending ? "Ukládám…" : "Hlídat"}
        </button>
      </div>
      <label className="consent">
        <input type="checkbox" name="consent" />
        <span>
          Souhlasím se zasíláním nabídek a se <Link href="/ochrana-osobnich-udaju">zpracováním e-mailu</Link>. Odhlásit se můžete v každém e-mailu.
        </span>
      </label>
      {state?.error ? (
        <p className="form-msg" data-kind="error" role="alert">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
