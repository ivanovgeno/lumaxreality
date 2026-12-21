"use client";

import { useActionState } from "react";
import { login } from "../actions";

export function LoginForm({ next }: { next: string }) {
  const [error, action, pending] = useActionState(login, null);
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
      {error ? (
        <p className="form-msg" data-kind="error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn btn-gold" type="submit" disabled={pending}>
        {pending ? "Přihlašuji…" : "Přihlásit se"}
      </button>
    </form>
  );
}
