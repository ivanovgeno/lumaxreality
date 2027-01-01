"use client";

import { useActionState } from "react";
import type { Platform } from "@/lib/platforms";
import { savePartnerFeedAction, savePlatformAction, testPlatformAction, type PlatState } from "../platform-actions";

function Msg({ s }: { s: PlatState }) {
  if (!s) return null;
  return (
    <p className="form-msg" data-kind={s.error ? "error" : "ok"} role={s.error ? "alert" : "status"}>
      {s.error ?? s.ok}
    </p>
  );
}

/** What the browser may know about a field: open values as they are, a secret only as "is it there". */
export type FieldState = { value: string; source: "saved" | "server" | "broken" | null };

export function PlatformForm({ p, fields }: { p: Platform; fields: Record<string, FieldState> }) {
  const [state, action, pending] = useActionState<PlatState, FormData>(savePlatformAction, null);
  return (
    <form action={action} className="form" autoComplete="off" key={JSON.stringify(fields)}>
      <input type="hidden" name="platform" value={p.key} />
      <div className="adm-grid2">
        {p.fields.map((f) => {
          const s = fields[f.name];
          return (
            <div key={f.name} className={f.kind === "url" ? "field-l adm-span2" : "field-l"}>
              <label htmlFor={f.name}>
                {f.label} {f.optional ? <small>nepovinné</small> : null}
              </label>
              <input
                id={f.name}
                name={f.name}
                type={f.secret ? "password" : f.kind === "email" ? "email" : "text"}
                inputMode={f.kind === "number" ? "numeric" : f.kind === "url" ? "url" : undefined}
                autoComplete={f.secret ? "new-password" : "off"}
                spellCheck={false}
                defaultValue={f.secret ? "" : s.value}
                placeholder={f.secret && (s.source === "saved" || s.source === "server") ? "Uloženo. Vyplňte jen při změně" : f.sample}
              />
              {f.secret && s.source === "server" ? <small className="adm-hint">Nastaveno na serveru. Co uložíte tady, má přednost.</small> : null}
              {s.source === "broken" ? <small className="adm-warn">Uloženou hodnotu nejde přečíst, zadejte ji znovu.</small> : null}
              {f.secret && f.optional && s.source === "saved" ? (
                <label className="adm-check">
                  <input type="checkbox" name={`clear:${f.name}`} /> Smazat uloženou hodnotu
                </label>
              ) : null}
              {f.hint ? <small className="adm-hint">{f.hint}</small> : null}
            </div>
          );
        })}
      </div>
      <Msg s={state} />
      <button className="btn btn-gold adm-sm adm-self-start" type="submit" disabled={pending}>
        {pending ? "Ukládám…" : "Uložit přístup"}
      </button>
    </form>
  );
}

export function TestForm({ platform, off }: { platform: string; off: boolean }) {
  const [state, action, pending] = useActionState<PlatState, FormData>(testPlatformAction, null);
  return (
    <form action={action} className="adm-test">
      <input type="hidden" name="platform" value={platform} />
      <button className="btn btn-line adm-sm" type="submit" disabled={off || pending}>
        {pending ? "Zkouším…" : platform === "mail" ? "Poslat zkušební e-mail" : "Vyzkoušet spojení"}
      </button>
      <Msg s={state} />
    </form>
  );
}

export type FeedDraft = { id?: number; name?: string; format?: string; country?: string };

export function PartnerFeedForm({ f, formats }: { f?: FeedDraft; formats: Record<string, string> }) {
  const [state, action, pending] = useActionState<PlatState, FormData>(savePartnerFeedAction, null);
  return (
    <form action={action} className="form" key={f ? "f" : (state?.n ?? 0)}>
      {f?.id ? <input type="hidden" name="id" value={f.id} /> : null}
      <div className="adm-grid3">
        <label className="field-l">
          <span>Pro koho</span>
          <input name="name" defaultValue={f?.name} placeholder="např. Bezrealitky" maxLength={80} required />
        </label>
        <label className="field-l">
          <span>Formát</span>
          <select name="format" defaultValue={f?.format}>
            {Object.entries(formats).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="field-l">
          <span>Nabídky</span>
          <select name="country" defaultValue={f?.country ?? ""}>
            <option value="">Česko i Egypt</option>
            <option value="CZ">Jen Česká republika</option>
            <option value="EG">Jen Egypt</option>
          </select>
        </label>
      </div>
      <Msg s={state} />
      <button className="btn btn-line adm-sm adm-self-start" type="submit" disabled={pending}>
        {pending ? "Ukládám…" : f ? "Uložit" : "Vytvořit adresu"}
      </button>
    </form>
  );
}
