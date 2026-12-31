"use client";

import { useActionState } from "react";
import { beginTwoFactorAction, finishTwoFactorAction, stopTwoFactorAction, type TwoState } from "../actions";

const Err = ({ s }: { s: TwoState }) =>
  s?.error ? (
    <p className="form-msg" data-kind="error" role="alert">
      {s.error}
    </p>
  ) : null;

const Code = ({ label }: { label: string }) => (
  <label className="field-l">
    <span>{label}</span>
    <input name="code" autoComplete="one-time-code" spellCheck={false} maxLength={20} required />
  </label>
);

const Password = () => (
  <label className="field-l">
    <span>Vaše heslo</span>
    <input name="current" type="password" autoComplete="current-password" required />
  </label>
);

export function TwoFactor({ on, left }: { on: boolean; left: number }) {
  const [begin, beginAction, beginning] = useActionState<TwoState, FormData>(beginTwoFactorAction, null);
  const [finish, finishAction, finishing] = useActionState<TwoState, FormData>(finishTwoFactorAction, null);
  const [stop, stopAction, stopping] = useActionState<TwoState, FormData>(stopTwoFactorAction, null);

  if (finish?.codes && !stop?.ok)
    return (
      <section className="adm-card form">
        <h2>Dvoufázové ověření je zapnuté</h2>
        <p className="form-msg" data-kind="ok" role="status">
          Uložte si záložní kódy. Podruhé je neuvidíte.
        </p>
        <ul className="adm-codes tnum">
          {finish.codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <p className="adm-hint">Každý platí jednou a pustí vás dovnitř, když nebudete mít telefon. Nenechávejte je v telefonu, vytiskněte je nebo opište.</p>
      </section>
    );

  if (on)
    return (
      <form action={stopAction} className="adm-card form">
        <h2>Dvoufázové ověření je zapnuté</h2>
        <p className="adm-hint">Po heslu se web zeptá na kód z telefonu. Zbývá záložních kódů: {left}. Nové získáte, když ověření vypnete a znovu zapnete.</p>
        <Password />
        <Code label="Kód z aplikace nebo záložní kód" />
        <Err s={stop} />
        <button className="btn btn-line" type="submit" disabled={stopping}>
          {stopping ? "Vypínám…" : "Vypnout"}
        </button>
      </form>
    );

  if (begin?.setup) {
    const { qr, secret, uri } = begin.setup;
    return (
      <form action={finishAction} className="adm-card form">
        <h2>Načtěte kód telefonem</h2>
        <p className="adm-hint">Otevřete ověřovací aplikaci, třeba Google Authenticator nebo Hesla v iPhonu, a přidejte účet.</p>
        {qr ? (
          <svg className="adm-qr" viewBox={`-4 -4 ${qr.size + 8} ${qr.size + 8}`} role="img" aria-label="QR kód pro ověřovací aplikaci" shapeRendering="crispEdges">
            <rect x={-4} y={-4} width={qr.size + 8} height={qr.size + 8} fill="#fff" />
            <path d={qr.d} fill="#000" />
          </svg>
        ) : null}
        <p className="adm-hint">
          Jste na telefonu? <a href={uri}>Otevřít v ověřovací aplikaci</a>, nebo do ní opište klíč:
        </p>
        <code className="adm-key">{secret.match(/.{1,4}/g)!.join(" ")}</code>
        <Code label="Šestimístný kód z aplikace" />
        <Err s={finish} />
        <button className="btn btn-gold" type="submit" disabled={finishing}>
          {finishing ? "Ověřuji…" : "Zapnout"}
        </button>
      </form>
    );
  }

  return (
    <form action={beginAction} className="adm-card form">
      <h2>Dvoufázové ověření</h2>
      <p className="adm-hint">Po heslu se web zeptá ještě na kód z vašeho telefonu. Kdo by zjistil jen heslo, dovnitř se nedostane.</p>
      {stop?.ok ? (
        <p className="form-msg" data-kind="ok" role="status">
          {stop.ok}
        </p>
      ) : null}
      <Password />
      <Err s={begin} />
      <button className="btn btn-gold" type="submit" disabled={beginning}>
        {beginning ? "Připravuji…" : "Nastavit"}
      </button>
    </form>
  );
}
