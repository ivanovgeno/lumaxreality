"use client";

import Link from "next/link";
import { useActionState } from "react";
import { submitLead, type FormState } from "@/app/actions";
import { CATEGORIES } from "@/lib/codebook";

type Props = {
  kind: "sell" | "contact" | "enquiry" | "estimate";
  listingId?: number;
  defaultMessage?: string;
  submitLabel?: string;
  withProperty?: boolean;
  doneText?: string;
  /** reserved listing: the buyer can ask for similar offers by e-mail (a separate, unticked consent) */
  offerSimilar?: boolean;
};

export function LeadForm({
  kind,
  listingId,
  defaultMessage = "",
  submitLabel = "Odeslat",
  withProperty = false,
  doneText = "Děkujeme, zprávu máme. Ozveme se vám co nejdříve.",
  offerSimilar = false,
}: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitLead, null);
  const f = state?.fields ?? {};

  if (state?.ok)
    return (
      <p className="form-msg" data-kind="ok" role="status">
        {doneText}
      </p>
    );

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="kind" value={kind} />
      {listingId ? <input type="hidden" name="listing_id" value={listingId} /> : null}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
      <label className="field-l">
        <span>
          Jméno a příjmení <em>*</em>
        </span>
        <input name="name" autoComplete="name" required defaultValue={f.name} />
      </label>
      <div className="row2">
        <label className="field-l">
          <span>Telefon</span>
          <input name="phone" type="tel" autoComplete="tel" inputMode="tel" defaultValue={f.phone} />
        </label>
        <label className="field-l">
          <span>E-mail</span>
          <input name="email" type="email" autoComplete="email" defaultValue={f.email} />
        </label>
      </div>
      {withProperty ? (
        <>
          <label className="field-l">
            <span>Adresa nebo lokalita nemovitosti</span>
            <input name="address" placeholder="např. Jaroměř, Na Ostrově" defaultValue={f.address} />
          </label>
          <div className="row2">
            <label className="field-l">
              <span>Typ nemovitosti</span>
              <select name="category" defaultValue={f.category ?? "house"}>
                {Object.entries(CATEGORIES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-l">
              <span>Chci</span>
              <select name="offer" defaultValue={f.offer ?? "sale"}>
                <option value="sale">Prodat</option>
                <option value="rent">Pronajmout</option>
              </select>
            </label>
          </div>
        </>
      ) : null}
      <label className="field-l">
        <span>Zpráva</span>
        <textarea name="message" defaultValue={f.message ?? defaultMessage} />
      </label>
      {offerSimilar ? (
        <label className="consent">
          <input type="checkbox" name="similar" defaultChecked={f.similar === "on"} />
          <span>Posílejte mi e-mailem i podobné nabídky. Odhlásit se můžete jedním kliknutím v každém e-mailu.</span>
        </label>
      ) : null}
      <label className="consent">
        <input type="checkbox" name="consent" />
        <span>
          Souhlasím se <Link href="/ochrana-osobnich-udaju">zpracováním osobních údajů</Link> za účelem vyřízení dotazu.
        </span>
      </label>
      {state?.error ? (
        <p className="form-msg" data-kind="error" role="alert">
          {state.error}
        </p>
      ) : null}
      <button className="btn btn-gold" type="submit" disabled={pending}>
        {pending ? "Odesílám…" : submitLabel}
      </button>
    </form>
  );
}
