"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { submitBuyer, type FormState } from "@/app/actions";
import { CATEGORIES } from "@/lib/codebook";
import { CZ_REGIONS } from "@/lib/regions";

export type BuyerDefaults = { offer?: string; category?: string; place?: string };

/** "Buďte první": what the buyer wants, where and for how much. New listings that match go to their e-mail. */
export function BuyerForm({ defaults = {}, resorts }: { defaults?: BuyerDefaults; resorts: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitBuyer, null);
  const f = { ...defaults, ...(state?.fields ?? {}) } as Record<string, string | undefined>;
  const [place, setPlace] = useState(defaults.place ?? "CZ");
  const egypt = place.startsWith("EG");

  if (state?.ok)
    return (
      <div className="form-card buyer-done" role="status">
        <h3>Máme to zapsané</h3>
        <p>{state.done}. Jakmile taková nemovitost přibude do nabídky, pošleme vám ji e-mailem.</p>
      </div>
    );

  return (
    <form action={action} className="form form-card" noValidate>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
      <fieldset className="buyer-set">
        <legend>Co hledáte</legend>
        <div className="row2">
          <label className="field-l">
            <span>Typ nemovitosti</span>
            <select name="category" defaultValue={f.category ?? ""} key={`c${f.category}`}>
              <option value="">Jakákoli</option>
              {Object.entries(CATEGORIES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field-l">
            <span>Chci</span>
            {egypt ? (
              <select name="offer" value="sale" disabled>
                <option value="sale">Koupit</option>
              </select>
            ) : (
              <select name="offer" defaultValue={f.offer ?? "sale"} key={`o${f.offer}`}>
                <option value="sale">Koupit</option>
                <option value="rent">Pronajmout si</option>
              </select>
            )}
          </label>
        </div>
      </fieldset>
      <fieldset className="buyer-set">
        <legend>Kde</legend>
        <div className="row2">
          <label className="field-l">
            <span>Kraj nebo oblast</span>
            <select name="place" defaultValue={f.place ?? "CZ"} key={`p${f.place}`} onChange={(e) => setPlace(e.target.value)}>
              <optgroup label="Česká republika">
                <option value="CZ">Celá Česká republika</option>
                {CZ_REGIONS.map((r) => (
                  <option key={r} value={`CZ:${r}`}>
                    {r}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Egypt">
                <option value="EG">Celý Egypt</option>
                {resorts.map((r) => (
                  <option key={r} value={`EG:${r}`}>
                    {r}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <label className="field-l">
            <span>Město a okolí</span>
            <input name="detail" placeholder={egypt ? "např. přímo u moře" : "např. Jaroměř a okolí"} defaultValue={f.detail} />
          </label>
        </div>
      </fieldset>
      <fieldset className="buyer-set">
        <legend>Za kolik</legend>
        <div className="buyer-price">
          <label className="field-l">
            <span>Nejvýš</span>
            <input name="budget" inputMode="numeric" placeholder={egypt ? "např. 120 000" : "např. 4 500 000"} defaultValue={f.budget} />
          </label>
          <label className="field-l">
            <span>Měna</span>
            <select name="currency" defaultValue={f.currency ?? (egypt ? "EUR" : "CZK")} key={`${egypt}${f.currency}`}>
              <option value="CZK">Kč</option>
              <option value="EUR">€</option>
            </select>
          </label>
        </div>
      </fieldset>
      <fieldset className="buyer-set">
        <legend>Kam se máme ozvat</legend>
        <label className="field-l">
          <span>
            Jméno a příjmení <em>*</em>
          </span>
          <input name="name" autoComplete="name" required defaultValue={f.name} />
        </label>
        <div className="row2">
          <label className="field-l">
            <span>
              E-mail <em>*</em>
            </span>
            <input name="email" type="email" autoComplete="email" required defaultValue={f.email} />
          </label>
          <label className="field-l">
            <span>Telefon</span>
            <input name="phone" type="tel" autoComplete="tel" defaultValue={f.phone} />
          </label>
        </div>
      </fieldset>
      <label className="consent">
        <input type="checkbox" name="consent" defaultChecked={f.consent === "on"} key={`s${f.consent}`} />
        <span>
          Souhlasím se zasíláním nabídek a se <Link href="/ochrana-osobnich-udaju">zpracováním osobních údajů</Link>. Odhlásit se můžete v
          každém e-mailu.
        </span>
      </label>
      {state?.error ? (
        <p className="form-msg" data-kind="error" role="alert">
          {state.error}
        </p>
      ) : null}
      <button className="btn btn-gold" type="submit" disabled={pending}>
        {pending ? "Odesílám…" : "Chci být první"}
      </button>
    </form>
  );
}
