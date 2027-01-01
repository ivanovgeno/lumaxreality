"use client";

import { ROLES, type Role } from "@/lib/roles";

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
  role?: Role;
  photo_url?: string | null;
  active?: number;
  public?: number;
  commission_share?: number;
  level_id?: number | null;
  bio?: string | null;
  languages?: string | null;
  region?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  linkedin?: string | null;
  whatsapp?: string | null;
  ico?: string | null;
  dic?: string | null;
  address?: string | null;
  bank_account?: string | null;
  qualification_no?: string | null;
  qualification_until?: string | null;
  insurance?: string | null;
  insurance_until?: string | null;
  started_at?: string | null;
  internal_note?: string | null;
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

function ProfileFields({ u, phoneNeeded = true }: { u: UserDraft; phoneNeeded?: boolean }) {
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
            Telefon {phoneNeeded ? <em>*</em> : "(nepovinný)"}
          </span>
          <input name="phone" type="tel" defaultValue={u.phone} required={phoneNeeded} />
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

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="adm-fs">
      <legend>{title}</legend>
      {hint ? <p className="adm-hint">{hint}</p> : null}
      {children}
    </fieldset>
  );
}

function WebFields({ u }: { u: UserDraft }) {
  return (
    <Section title="Na webu" hint="Zobrazí se v kontaktech a u inzerátů tohoto makléře.">
      <label className="field-l">
        <span>Krátce o sobě</span>
        <textarea name="bio" rows={4} maxLength={1200} defaultValue={u.bio ?? ""} placeholder="Na co se specializujete, jak dlouho v realitách, čím můžete klientovi pomoct." />
      </label>
      <div className="adm-grid2">
        <label className="field-l">
          <span>Jazyky</span>
          <input name="languages" defaultValue={u.languages ?? ""} placeholder="čeština, angličtina, němčina" />
        </label>
        <label className="field-l">
          <span>Oblast působnosti</span>
          <input name="region" defaultValue={u.region ?? ""} placeholder="Hradec Králové, Náchodsko, Hurghada" />
        </label>
        <label className="field-l">
          <span>WhatsApp (číslo)</span>
          <input name="whatsapp" type="tel" defaultValue={u.whatsapp ?? ""} placeholder="+420 …" />
        </label>
        <label className="field-l">
          <span>Instagram</span>
          <input name="instagram" defaultValue={u.instagram ?? ""} placeholder="@jmeno nebo odkaz" />
        </label>
        <label className="field-l">
          <span>Facebook</span>
          <input name="facebook" defaultValue={u.facebook ?? ""} placeholder="odkaz na profil" />
        </label>
        <label className="field-l">
          <span>LinkedIn</span>
          <input name="linkedin" defaultValue={u.linkedin ?? ""} placeholder="odkaz na profil" />
        </label>
      </div>
    </Section>
  );
}

function RecordFields({ u }: { u: UserDraft }) {
  return (
    <>
      <Section title="Fakturační údaje" hint="Pro vyplácení provize. Na webu se nezobrazují.">
        <div className="adm-grid2">
          <label className="field-l">
            <span>IČO</span>
            <input name="ico" inputMode="numeric" defaultValue={u.ico ?? ""} className="tnum" />
          </label>
          <label className="field-l">
            <span>DIČ</span>
            <input name="dic" defaultValue={u.dic ?? ""} className="tnum" placeholder="CZ…, nebo nechte prázdné" />
          </label>
        </div>
        <label className="field-l">
          <span>Fakturační adresa</span>
          <input name="address" defaultValue={u.address ?? ""} />
        </label>
        <label className="field-l">
          <span>Bankovní účet pro výplatu provize</span>
          <input name="bank_account" defaultValue={u.bank_account ?? ""} className="tnum" placeholder="123456789/0100" />
        </label>
      </Section>
      <Section title="Odborná způsobilost a pojištění" hint="Zákon o realitním zprostředkování vyžaduje obojí. Před vypršením platnosti se v přehledu makléřů objeví upozornění.">
        <div className="adm-grid2">
          <label className="field-l">
            <span>Číslo osvědčení</span>
            <input name="qualification_no" defaultValue={u.qualification_no ?? ""} className="tnum" />
          </label>
          <label className="field-l">
            <span>Osvědčení platí do</span>
            <input name="qualification_until" type="date" defaultValue={u.qualification_until ?? ""} />
          </label>
          <label className="field-l">
            <span>Pojištění odpovědnosti</span>
            <input name="insurance" defaultValue={u.insurance ?? ""} placeholder="pojišťovna, číslo smlouvy" />
          </label>
          <label className="field-l">
            <span>Pojištění platí do</span>
            <input name="insurance_until" type="date" defaultValue={u.insurance_until ?? ""} />
          </label>
        </div>
      </Section>
    </>
  );
}

const ROLE_TEXT: Record<Role, string> = {
  broker: "Vidí a spravuje jen své inzeráty, poptávky k nim a svůj výkon.",
  admin: "Spravuje celou administraci: inzeráty, tým, obsah webu i propojení. Účet majitele měnit nemůže.",
  owner: "Spravuje všechno včetně účtů všech ostatních.",
};

/** Owner and admin: create or edit an account. */
export function UserForm({
  u,
  others,
  isSelf,
  myRole,
  levels,
}: {
  u: UserDraft;
  others: { id: number; name: string }[];
  isSelf: boolean;
  myRole: Role;
  levels: LevelOpt[];
}) {
  const [state, action, pending] = useActionState<UserState, FormData>(saveUserAction, null);
  const isNew = !u.id;
  const [level, setLevel] = useState(String(u.level_id ?? (isNew ? levels[0]?.id ?? "" : "")));
  const chosen = levels.find((l) => String(l.id) === level);
  const [role, setRole] = useState<Role>(u.role ?? "broker");
  const [shown, setShown] = useState(u.public === undefined ? role === "broker" : !!u.public);
  return (
    <form action={action} className="adm-card form">
      {u.id ? <input type="hidden" name="id" value={u.id} /> : null}
      <Section title="Role v administraci">
        <div className="adm-roles" role="radiogroup" aria-label="Role">
          {(["owner", "admin", "broker"] as const)
            .filter((r) => r !== "owner" || myRole === "owner")
            .map((r) => (
              <label key={r}>
                <input
                  type="radio"
                  name="role"
                  value={r}
                  checked={role === r}
                  onChange={() => {
                    setRole(r);
                    if (isNew) setShown(r === "broker");
                  }}
                />
                <span>
                  <strong>{ROLES[r]}</strong>
                  <small>{ROLE_TEXT[r]}</small>
                </span>
              </label>
            ))}
        </div>
      </Section>
      <Section title="Kontakt a fotka">
        <ProfileFields u={u} phoneNeeded={role !== "admin" || shown} />
      </Section>
      {isNew ? (
        <label className="field-l">
          <span>
            Úvodní heslo (aspoň 10 znaků) <em>*</em>
          </span>
          <input name="password" type="text" required minLength={10} autoComplete="new-password" />
          <small className="adm-hint">Předejte ho osobně. Po přihlášení si ho každý změní v části Můj účet.</small>
        </label>
      ) : null}
      <Section title="Přístup a provize">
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
        <div className="adm-checks">
          <label className="adm-check">
            <input type="checkbox" name="active" defaultChecked={u.active === undefined ? true : !!u.active} disabled={isSelf} /> Účet aktivní
          </label>
          {isSelf ? <input type="hidden" name="active" value="on" /> : null}
          <label className="adm-check">
            <input type="checkbox" name="public" checked={shown} onChange={(e) => setShown(e.target.checked)} /> Zobrazit na webu v týmu
          </label>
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
      </Section>
      <WebFields u={u} />
      <RecordFields u={u} />
      <Section title="Interní" hint="Vidí jen majitel a admin.">
        <label className="field-l">
          <span>Spolupráce od</span>
          <input name="started_at" type="date" defaultValue={u.started_at ?? ""} />
        </label>
        <label className="field-l">
          <span>Poznámka</span>
          <textarea name="internal_note" rows={3} defaultValue={u.internal_note ?? ""} />
        </label>
      </Section>
      <Msg s={state} />
      <div className="adm-savebar-bottom">
        <button className="btn btn-gold" type="submit" disabled={pending}>
          {pending ? "Ukládám…" : isNew ? "Založit účet" : "Uložit změny"}
        </button>
      </div>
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
      <p className="adm-hint">Účet se odhlásí na všech zařízeních a přihlásí se novým heslem.</p>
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
      <Section title="Kontakt a fotka">
        <ProfileFields u={u} phoneNeeded={u.role !== "admin" || !!u.public} />
      </Section>
      <WebFields u={u} />
      <RecordFields u={u} />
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
