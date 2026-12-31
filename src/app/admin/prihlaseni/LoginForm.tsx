"use client";

import { useActionState } from "react";
import { login, loginCode, type LoginState } from "../actions";

const Err = ({ s }: { s: LoginState }) =>
  s?.error ? (
    <p className="form-msg" data-kind="error" role="alert">
      {s.error}
    </p>
  ) : null;

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, null);
  if (state?.code) return <CodeForm next={next} />;
  return (
    <form action={action} className="form">
      <input type="hidden" name="next" value={next} />
      <label className="field-l">
        <span>E-mail</span>
        <input type="email" name="email" autoComplete="username" required autoFocus />
      </label>
      <label className="field-l">
        <span>Heslo</span>
        <input type="password" name="password" autoComplete="current-password" required />
      </label>
      <Err s={state} />
      <button className="btn btn-gold" type="submit" disabled={pending}>
        {pending ? "Přihlašuji…" : "Přihlásit se"}
      </button>
    </form>
  );
}

function CodeForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginCode, null);
  const over = state?.error && !state.code; // the five minutes for the second step have passed
  return (
    <form action={action} className="form">
      <input type="hidden" name="next" value={next} />
      <label className="field-l">
        <span>Kód z ověřovací aplikace</span>
        <input name="code" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={20} required autoFocus />
      </label>
      <p className="adm-hint">Nemáte telefon u sebe? Napište sem jeden ze záložních kódů.</p>
      <Err s={state} />
      {over ? (
        // a plain link: the whole page has to start over
        <a className="btn btn-gold" href="/admin/prihlaseni">
          Začít znovu
        </a>
      ) : (
        <button className="btn btn-gold" type="submit" disabled={pending}>
          {pending ? "Ověřuji…" : "Ověřit"}
        </button>
      )}
    </form>
  );
}
