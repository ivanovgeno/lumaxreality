"use client";

import { useActionState, useState } from "react";
import {
  changeOwnPasswordAction,
  deleteLevelAction,
  resetPasswordAction,
  saveLevelAction,
  saveOwnProfileAction,
  saveUserAction,
  type UserState,
} from "../actions";

export type UserDraft = {
  id?: number;
  name?: string;
  email?: string;
  phone?: string;
  title?: string;
  role?: "owner" | "broker";
  photo_url?: string | null;
  active?: number;
  public?: number;
  commission_share?: number;
  level_id?: number | null;
};

export type LevelOpt = { id: number; name: string; share_pct: number; brokers?: number };

function Msg({ s }: { s: UserState }) {
  if (!s) return null;
  if (s.error)
    return (
      <p className="form-msg" data-kind="error" role="alert">
        {s.error}
      </p>
    );
  return (
    <p className="form-msg" data-kind="ok" role="status">
      {s.ok}
    </p>
  );
}

function ProfileFields({ u }: { u: UserDraft }) {
  return (
    <>
      <div className="adm-grid2">
        <label className="field-l">
          <span>
            Jméno a příjmení <em>*</em>
          </span>
          <input name="name" defaultValue={u.name} required autoComplete="off" />
        </label>
        <label className="field-l">
          <span>Pozice</span>
          <input name="title" defaultValue={u.title ?? "realitní makléř"} />
        </label>
        <label className="field-l">
          <span>
            E-mail (slouží i k přihlášení) <em>*</em>
          </span>
          <input name="email" type="email" defaultValue={u.email} required autoComplete="off" />
        </label>
        <label className="field-l">
          <span>
            Telefon <em>*</em>
          </span>
          <input name="phone" type="tel" defaultValue={u.phone} required />
        </label>
      </div>
      <div className="adm-photo-field">
        {u.photo_url ? <img src={u.photo_url} alt="" /> : <span className="adm-noimg adm-avatar" aria-hidden="true" />}
        <label className="field-l">
          <span>Portrétní fotka (zobrazí se u inzerátů a v kontaktech)</span>
          <input name="photo" type="file" accept="image/*" />
        </label>
        {u.photo_url ? (
          <label className="adm-check">
            <input type="checkbox" name="remove_photo" /> Odebrat fotku
          </label>
        ) : null}
      </div>
    </>
  );
}

/** Owner: create or edit any account. */
export function UserForm({
  u,
  others,
  isSelf,
  levels,
}: {
  u: UserDraft;
  others: { id: number; name: string }[];
  isSelf: boolean;
  levels: LevelOpt[];
}) {
  const [state, action, pending] = useActionState<UserState, FormData>(saveUserAction, null);
  const isNew = !u.id;
  const [level, setLevel] = useState(String(u.level_id ?? (isNew ? levels[0]?.id ?? "" : "")));
  const chosen = levels.find((l) => String(l.id) === level);
  return (
    <form action={action} className="adm-card form">
      {u.id ? <input type="hidden" name="id" value={u.id} /> : null}
      <h2>{isNew ? "Nový makléř" : "Profil a přístup"}</h2>
      <ProfileFields u={u} />
      {isNew ? (
        <label className="field-l">
          <span>
            Úvodní heslo (aspoň 10 znaků) <em>*</em>
          </span>
          <input name="password" type="text" required minLength={10} autoComplete="new-password" />
          <small className="adm-hint">Předejte ho makléři osobně. Po přihlášení si ho změní v Můj účet.</small>
        </label>
      ) : null}
      <div className="adm-grid2">
        <label className="field-l">
          <span>Úroveň podle zkušeností</span>
          <select name="level_id" value={level} onChange={(e) => setLevel(e.target.value)}>
            {levels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} · {l.share_pct} %
              </option>
            ))}
            <option value="">Individuální podíl</option>
          </select>
        </label>
        <label className="field-l">
          <span>Podíl makléře z čisté provize (%)</span>
          {chosen ? (
            <input value={chosen.share_pct} readOnly className="tnum" aria-readonly="true" />
          ) : (
            <input name="commission_share" type="number" min={0} max={100} step={0.5} defaultValue={u.commission_share ?? 50} className="tnum" required />
          )}
        </label>
      </div>
      <small className="adm-hint">
        Čistá provize = provize od prodávajícího i kupujícího minus náklady zakázky. Makléř dostane svůj podíl, zbytek kanceláři. Změna
        podílu platí pro nové obchody; zapsané obchody si nechávají podíl z doby, kdy vznikly.
      </small>
      <div className="adm-grid2">
        <label className="field-l">
          <span>Role</span>
          <select name="role" defaultValue={u.role ?? "broker"}>
            <option value="broker">Makléř: vidí a spravuje jen své inzeráty</option>
            <option value="owner">Majitel: vidí vše, spravuje makléře</option>
          </select>
        </label>
        <div className="adm-checks" style={{ alignSelf: "end" }}>
          <label className="adm-check">
            <input type="checkbox" name="active" defaultChecked={u.active === undefined ? true : !!u.active} disabled={isSelf} /> Účet aktivní
          </label>
          {isSelf ? <input type="hidden" name="active" value="on" /> : null}
          <label className="adm-check">
            <input type="checkbox" name="public" defaultChecked={u.public === undefined ? true : !!u.public} /> Zobrazit na webu v kontaktech
          </label>
        </div>
      </div>
      {!isNew && !isSelf ? (
        <label className="field-l">
          <span>Při vypnutí účtu převést jeho inzeráty na</span>
          <select name="reassign_to" defaultValue="">
            <option value="">Nepřevádět</option>
            {others.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <Msg s={state} />
      <button className="btn btn-gold" type="submit" disabled={pending}>
        {pending ? "Ukládám…" : isNew ? "Založit účet" : "Uložit"}
      </button>
    </form>
  );
}

/** Owner: set a new password for someone who forgot theirs. */
export function ResetPasswordForm({ id }: { id: number }) {
  const [state, action, pending] = useActionState<UserState, FormData>(resetPasswordAction, null);
  return (
    <form action={action} className="adm-card form">
      <input type="hidden" name="id" value={id} />
      <h2>Nové heslo</h2>
      <p className="adm-hint">Makléř bude odhlášen ze všech zařízení a přihlásí se novým heslem.</p>
      <label className="field-l">
        <span>Nové heslo (aspoň 10 znaků)</span>
        <input name="password" type="text" minLength={10} required autoComplete="new-password" />
      </label>
      <Msg s={state} />
      <button className="btn btn-line" type="submit" disabled={pending}>
        {pending ? "Nastavuji…" : "Nastavit heslo"}
      </button>
    </form>
  );
}

/** Everyone: own profile. */
export function OwnProfileForm({ u }: { u: UserDraft }) {
  const [state, action, pending] = useActionState<UserState, FormData>(saveOwnProfileAction, null);
  return (
    <form action={action} className="adm-card form">
      <h2>Můj profil</h2>
      <ProfileFields u={u} />
      <Msg s={state} />
      <button className="btn btn-gold" type="submit" disabled={pending}>
        {pending ? "Ukládám…" : "Uložit profil"}
      </button>
    </form>
  );
}

/** Everyone: own password. */
export function OwnPasswordForm() {
  const [state, action, pending] = useActionState<UserState, FormData>(changeOwnPasswordAction, null);
  return (
    <form action={action} className="adm-card form">
      <h2>Změna hesla</h2>
      <label className="field-l">
        <span>Současné heslo</span>
        <input name="current" type="password" required autoComplete="current-password" />
      </label>
      <label className="field-l">
        <span>Nové heslo (aspoň 10 znaků)</span>
        <input name="password" type="password" minLength={10} required autoComplete="new-password" />
      </label>
      <label className="field-l">
        <span>Nové heslo znovu</span>
        <input name="password2" type="password" minLength={10} required autoComplete="new-password" />
      </label>
      <Msg s={state} />
      <button className="btn btn-line" type="submit" disabled={pending}>
        {pending ? "Měním…" : "Změnit heslo"}
      </button>
    </form>
  );
}

/* ---------- experience levels (owner) ---------- */

function LevelRow({ l }: { l?: LevelOpt }) {
  const [state, action, pending] = useActionState<UserState, FormData>(saveLevelAction, null);
  return (
    <li>
      <form action={action} className="adm-level" key={l ? "f" : state?.n ?? 0}>
        {l ? <input type="hidden" name="id" value={l.id} /> : null}
        <input name="name" defaultValue={l?.name} placeholder={l ? undefined : "Nová úroveň, např. Vedoucí týmu"} aria-label="Název úrovně" required />
        <span className="adm-pct">
          <input name="share_pct" type="number" min={0} max={100} step={0.5} defaultValue={l?.share_pct} aria-label="Podíl makléře v %" className="tnum" required />
          %
        </span>
        <button className="btn btn-line adm-sm" type="submit" disabled={pending}>
          {l ? "Uložit" : "Přidat"}
        </button>
        {l ? (
          <button
            className="adm-x"
            type="submit"
            formAction={deleteLevelAction}
            formNoValidate
            aria-label={`Smazat úroveň ${l.name}`}
          >
            Smazat
          </button>
        ) : null}
      </form>
      {l ? <small className="adm-hint">{l.brokers ? `${l.brokers} ${l.brokers === 1 ? "makléř" : l.brokers < 5 ? "makléři" : "makléřů"}` : "nikdo"}</small> : null}
      {state ? (
        <p className="form-msg" data-kind={state.error ? "error" : "ok"} role={state.error ? "alert" : "status"}>
          {state.error ?? state.ok}
        </p>
      ) : null}
    </li>
  );
}

export function LevelsEditor({ levels }: { levels: LevelOpt[] }) {
  return (
    <ul className="adm-levels">
      {levels.map((l) => (
        <LevelRow key={l.id} l={l} />
      ))}
      <LevelRow />
    </ul>
  );
}
