"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import type { TeamRow } from "@/lib/team";
import type { CaseStudy, Mortgage, Office, Reel, Review, Reviews, Stat, TeamPhoto } from "@/lib/content";
import { TRACKING_FIELDS, type Tracking, type TrackingKey } from "@/lib/tracking";
import { IconDown, IconPlus, IconTrash, IconUp } from "@/components/icons";
import {
  saveCaseAction,
  saveMortgageAction,
  saveOfficeAction,
  savePeopleAction,
  saveReelsAction,
  saveReviewsAction,
  saveStatsAction,
  saveTeamPhotoAction,
  saveTrackingAction,
  type WebState,
} from "../actions";

function Msg({ s }: { s: WebState }) {
  if (!s) return null;
  return (
    <p className="form-msg" data-kind={s.error ? "error" : "ok"} role={s.error ? "alert" : "status"}>
      {s.error ?? s.ok}
    </p>
  );
}

function Save({ pending, label = "Uložit" }: { pending: boolean; label?: string }) {
  return (
    <button className="btn btn-gold adm-sm" type="submit" disabled={pending}>
      {pending ? "Ukládám…" : label}
    </button>
  );
}

/** A small list editor: rows of fields, add / remove / reorder, posted as JSON in one hidden input. */
function useRows<T>(initial: T[], blank: T) {
  const [rows, setRows] = useState<T[]>(initial.length ? initial : [blank]);
  const set = (i: number, patch: Partial<T>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const add = () => setRows((r) => [...r, blank]);
  const remove = (i: number) => setRows((r) => (r.length > 1 ? r.filter((_, j) => j !== i) : [blank]));
  const move = (i: number, d: number) =>
    setRows((r) => {
      const j = i + d;
      if (j < 0 || j >= r.length) return r;
      const n = [...r];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  return { rows, set, add, remove, move };
}

function RowTools({ i, n, move, remove }: { i: number; n: number; move: (i: number, d: number) => void; remove: (i: number) => void }) {
  return (
    <div className="adm-row-tools">
      <button type="button" className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Posunout výš">
        <IconUp />
      </button>
      <button type="button" className="icon-btn" onClick={() => move(i, 1)} disabled={i === n - 1} aria-label="Posunout níž">
        <IconDown />
      </button>
      <button type="button" className="icon-btn" onClick={() => remove(i)} aria-label="Odebrat">
        <IconTrash />
      </button>
    </div>
  );
}

/* ---------- team ---------- */

type EditRow = TeamRow & { drop?: boolean; preview?: string };

function PersonPhoto({ src, name }: { src: string | null | undefined; name: string }) {
  if (src) return <img className="adm-person-photo" src={src} alt="" />;
  return (
    <span className="adm-person-photo" aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

export function PeopleForm({ initial }: { initial: TeamRow[] }) {
  const [state, action, pending] = useActionState<WebState, FormData>(savePeopleAction, null);
  const [rows, setRows] = useState<EditRow[]>(initial);
  const [open, setOpen] = useState<string | null>(null);
  // after a save the server sends the stored team; it replaces the edited one
  const [from, setFrom] = useState(initial);
  if (from !== initial && !pending) {
    setFrom(initial);
    if (state?.ok) setRows(initial);
  }
  const set = (key: string, patch: Partial<EditRow>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) =>
    setRows((r) => {
      const n = [...r];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  const add = () => {
    const key = `p-${Date.now().toString(36)}`;
    setRows((r) => [...r, { key, name: "", title: "", phone: "", email: "", photo_url: null, hidden: false, account: false }]);
    setOpen(key);
  };
  const remove = (x: EditRow) => {
    if (x.name && !confirm(`Odebrat z týmu: ${x.name}? Platí to až po uložení. Když ho chcete na webu jen dočasně nemít, použijte „Skrýt na webu“.`)) return;
    setRows((r) => r.filter((y) => y.key !== x.key));
  };
  return (
    <form
      className="adm-card"
      id="lide"
      onSubmit={(e) => {
        // submitted by hand: a form action would clear the chosen photos when the server refuses something
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <h2>Náš tým na webu</h2>
      <p className="adm-hint">
        Všichni, kdo jsou na webu, s přihlášením do administrace i bez něj.         Pořadí je stejné jako na stránce O nás. Kdo má ve funkci slovo „jednatel“, je i na úvodní stránce. Bez e-mailu se u člověka neukáže
        tlačítko „Napsat zprávu“.
      </p>
      <input type="hidden" name="items" value={JSON.stringify(rows.map((x) => ({ ...x, preview: undefined, photo_url: undefined })))} />
      <ol className="adm-list">
        {rows.map((x, i) => {
          const photo = x.preview ?? (x.drop ? null : x.photo_url);
          const label = x.name || "Nový člověk";
          return (
            <li key={x.key} className="adm-person" data-hidden={x.hidden}>
              <div className="adm-person-head">
                <PersonPhoto src={photo} name={x.name} />
                <div className="adm-person-name">
                  <strong>{label}</strong>
                  <span>
                    {x.title}
                    {x.hidden ? " · skrytý na webu" : ""}
                    {x.account ? " · má přihlášení" : ""}
                  </span>
                </div>
                <div className="adm-row-tools">
                  {x.account ? (
                    <Link className="btn btn-line adm-sm" href={x.key.startsWith("u-") ? `/admin/makleri/${x.key.slice(2)}` : "/admin/makleri"}>
                      Upravit účet
                    </Link>
                  ) : (
                    <button type="button" className="btn btn-line adm-sm" aria-expanded={open === x.key} onClick={() => setOpen(open === x.key ? null : x.key)}>
                      {open === x.key ? "Zavřít" : "Upravit"}
                    </button>
                  )}
                  <button type="button" className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Posunout výš: ${label}`}>
                    <IconUp />
                  </button>
                  <button type="button" className="icon-btn" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label={`Posunout níž: ${label}`}>
                    <IconDown />
                  </button>
                </div>
              </div>
              {x.account ? null : (
                <div className="adm-person-form" hidden={open !== x.key}>
                  <div className="adm-grid2">
                    <label className="field-l">
                      <span>Jméno</span>
                      <input value={x.name} maxLength={80} onChange={(e) => set(x.key, { name: e.target.value })} />
                    </label>
                    <label className="field-l">
                      <span>Funkce</span>
                      <input value={x.title} maxLength={80} onChange={(e) => set(x.key, { title: e.target.value })} placeholder="realitní makléř" />
                    </label>
                    <label className="field-l">
                      <span>Telefon</span>
                      <input value={x.phone} maxLength={30} inputMode="tel" onChange={(e) => set(x.key, { phone: e.target.value })} placeholder="+420 777 123 456" />
                    </label>
                    <label className="field-l">
                      <span>E-mail</span>
                      <input value={x.email} maxLength={120} inputMode="email" onChange={(e) => set(x.key, { email: e.target.value })} />
                    </label>
                  </div>
                  <label className="field-l">
                    <span>{photo ? "Vyměnit fotku" : "Fotka"} (nejlépe na výšku, obličej v horní části)</span>
                    <input
                      name={`photo-${x.key}`}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        set(x.key, { preview: f ? URL.createObjectURL(f) : undefined, drop: false });
                      }}
                    />
                  </label>
                  {x.photo_url && !x.preview ? (
                    <label className="adm-check">
                      <input type="checkbox" checked={!!x.drop} onChange={(e) => set(x.key, { drop: e.target.checked })} /> Odebrat fotku
                    </label>
                  ) : null}
                  <label className="adm-check">
                    <input type="checkbox" checked={x.hidden} onChange={(e) => set(x.key, { hidden: e.target.checked })} /> Skrýt na webu
                  </label>
                  {initial.some((y) => y.key === x.key) ? (
                    <Link className="link-arrow" href={`/admin/makleri/novy?osoba=${x.key}`}>
                      Založit přihlášení do administrace
                    </Link>
                  ) : null}
                  <button type="button" className="btn btn-line adm-sm adm-person-remove" onClick={() => remove(x)}>
                    <IconTrash /> Odebrat z týmu
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="adm-form-end">
        <button type="button" className="btn btn-line adm-sm" onClick={add}>
          <IconPlus /> Přidat člověka bez přihlášení
        </button>
        <Save pending={pending} />
      </div>
      <Msg s={state} />
    </form>
  );
}

/* ---------- office contacts ---------- */

export function OfficeForm({ initial }: { initial: Office }) {
  const [state, action, pending] = useActionState<WebState, FormData>(saveOfficeAction, null);
  // controlled, so a refused value stays in the form to be corrected
  const start = { ...initial, spot: `${initial.lat}, ${initial.lng}` };
  const [v, setV] = useState(start);
  const [from, setFrom] = useState(initial);
  if (from !== initial && !pending) {
    setFrom(initial);
    if (state?.ok) setV(start);
  }
  const field = (k: Exclude<keyof typeof v, "lat" | "lng">, label: string, more?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="field-l">
      <span>{label}</span>
      <input name={k} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} {...more} />
    </label>
  );
  return (
    <form action={action} className="adm-card" id="kontakty">
      <h2>Kontakty kanceláře</h2>
      <p className="adm-hint">
        Změní se v hlavičce, patičce, na stránce O nás, u formulářů i v právních textech. Na tento e-mail chodí poptávky, které nepatří
        konkrétnímu makléři. Osobní telefon a e-mail makléře se mění v jeho účtu.
      </p>
      <div className="adm-grid2">
        {field("phone", "Telefon", { inputMode: "tel", required: true })}
        {field("email", "E-mail", { inputMode: "email", required: true })}
        {field("street", "Ulice a číslo", { required: true })}
        {field("city", "PSČ a město", { required: true, placeholder: "551 01 Jaroměř" })}
        {field("facebook", "Facebook", { type: "url", placeholder: "https://www.facebook.com/…" })}
        {field("instagram", "Instagram", { type: "url", placeholder: "https://www.instagram.com/…" })}
        {field("tiktok", "TikTok", { type: "url", placeholder: "https://www.tiktok.com/@…" })}
        {field("spot", "Poloha na mapě")}
      </div>
      <p className="adm-hint">
        Prázdná síť se na webu neukáže. Po změně adresy se poloha na mapě najde sama. Když nesedí, klikněte v Google Mapách pravým tlačítkem
        na dům, zkopírujte obě čísla a vložte je do pole Poloha na mapě. Sídlo v právních textech se řídí touto adresou, název firmy a IČO tu
        změnit nejde.
      </p>
      <div className="adm-form-end">
        <Save pending={pending} />
      </div>
      <Msg s={state} />
    </form>
  );
}

/* ---------- reviews ---------- */

export function ReviewsForm({ initial }: { initial: Reviews }) {
  const [state, action, pending] = useActionState<WebState, FormData>(saveReviewsAction, null);
  const r = useRows<Review>(initial.items, { author: "", rating: 5, text: "", date: "" });
  return (
    <form action={action} className="adm-card" id="recenze">
      <h2>Recenze z Googlu</h2>
      <p className="adm-hint">
        Opište skutečné hodnocení a 3 až 5 recenzí z vašeho Google profilu, slovo od slova. Sekce se na webu ukáže, jakmile tu bude
        hodnocení nebo aspoň jedna recenze.
      </p>
      <div className="adm-grid4">
        <label className="field-l">
          <span>Hodnocení (1–5)</span>
          <input name="rating" inputMode="decimal" defaultValue={initial.rating ?? ""} placeholder="např. 4,9" />
        </label>
        <label className="field-l">
          <span>Počet hodnocení</span>
          <input name="count" inputMode="numeric" defaultValue={initial.count ?? ""} />
        </label>
        <label className="field-l adm-span2">
          <span>Odkaz na recenze na Googlu</span>
          <input name="url" type="url" defaultValue={initial.url} placeholder="https://g.page/…" />
        </label>
      </div>
      <input type="hidden" name="items" value={JSON.stringify(r.rows)} />
      <ol className="adm-list">
        {r.rows.map((x, i) => (
          <li key={i}>
            <div className="adm-grid4">
              <label className="field-l adm-span2">
                <span>Jméno</span>
                <input value={x.author} onChange={(e) => r.set(i, { author: e.target.value })} placeholder="Jana K." />
              </label>
              <label className="field-l">
                <span>Hvězdy</span>
                <select value={x.rating} onChange={(e) => r.set(i, { rating: Number(e.target.value) })}>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field-l">
              <span>Text recenze</span>
              <textarea rows={3} value={x.text} onChange={(e) => r.set(i, { text: e.target.value })} />
            </label>
            <RowTools i={i} n={r.rows.length} move={r.move} remove={r.remove} />
          </li>
        ))}
      </ol>
      <div className="adm-form-end">
        <button type="button" className="btn btn-line adm-sm" onClick={r.add}>
          <IconPlus /> Přidat recenzi
        </button>
        <Save pending={pending} />
      </div>
      <Msg s={state} />
    </form>
  );
}

/* ---------- figures ---------- */

export function StatsForm({ initial, sold }: { initial: Stat[]; sold: number }) {
  const [state, action, pending] = useActionState<WebState, FormData>(saveStatsAction, null);
  const r = useRows<Stat>(initial, { value: "", label: "" });
  return (
    <form action={action} className="adm-card" id="cisla">
      <h2>Čísla o kanceláři</h2>
      <p className="adm-hint">
        Jen čísla, která umíte doložit, třeba počet prodaných nemovitostí, roky na trhu nebo průměrnou dobu prodeje. Nejlépe 3 nebo
        4. Pro představu: v sekci Realizováno je teď {sold} nemovitostí.
      </p>
      <input type="hidden" name="items" value={JSON.stringify(r.rows)} />
      <ol className="adm-list">
        {r.rows.map((x, i) => (
          <li key={i} className="adm-list-inline">
            <label className="field-l">
              <span>Číslo</span>
              <input value={x.value} onChange={(e) => r.set(i, { value: e.target.value })} placeholder="např. 120+" />
            </label>
            <label className="field-l adm-grow">
              <span>Popisek</span>
              <input value={x.label} onChange={(e) => r.set(i, { label: e.target.value })} placeholder="prodaných nemovitostí" />
            </label>
            <RowTools i={i} n={r.rows.length} move={r.move} remove={r.remove} />
          </li>
        ))}
      </ol>
      <div className="adm-form-end">
        <button type="button" className="btn btn-line adm-sm" onClick={r.add} disabled={r.rows.length >= 6}>
          <IconPlus /> Přidat číslo
        </button>
        <Save pending={pending} />
      </div>
      <Msg s={state} />
    </form>
  );
}

/* ---------- reels ---------- */

export function ReelsForm({ initial }: { initial: Reel[] }) {
  const [state, action, pending] = useActionState<WebState, FormData>(saveReelsAction, null);
  const r = useRows<Reel>(initial, { url: "", title: "" });
  const [upload, setUpload] = useState<{ i: number; pct: number; error?: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const target = useRef(0);

  const send = (f: File) => {
    const i = target.current;
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/admin/nahrat-video");
    xhr.setRequestHeader("content-type", f.type || "video/mp4");
    xhr.setRequestHeader("x-filename", encodeURIComponent(f.name));
    xhr.upload.onprogress = (e) => e.lengthComputable && setUpload({ i, pct: Math.round((e.loaded / e.total) * 100) });
    xhr.onload = () => {
      try {
        const res = JSON.parse(xhr.responseText) as { url?: string; error?: string };
        if (res.url) {
          r.set(i, { url: res.url });
          setUpload(null);
        } else setUpload({ i, pct: 0, error: res.error ?? "Nahrávání se nepovedlo." });
      } catch {
        setUpload({ i, pct: 0, error: "Nahrávání se nepovedlo." });
      }
    };
    xhr.onerror = () => setUpload({ i, pct: 0, error: "Nahrávání se přerušilo." });
    setUpload({ i, pct: 0 });
    xhr.send(f);
  };

  return (
    <form action={action} className="adm-card" id="videa">
      <h2>Ukázky vašich videí</h2>
      <p className="adm-hint">
        2 až 4 vaše nejlepší reelsy. Vložte odkaz na reel z Instagramu, video z TikToku nebo YouTube Shorts, nebo video nahrajte
        přímo (MP4, na výšku). Nahrané video se přehraje hned, odkazy z Instagramu a TikToku až po kliknutí kvůli jejich cookies.
      </p>
      <input type="hidden" name="items" value={JSON.stringify(r.rows)} />
      <input
        ref={file}
        type="file"
        accept="video/mp4,video/quicktime,video/webm"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) send(f);
          e.target.value = "";
        }}
      />
      <ol className="adm-list">
        {r.rows.map((x, i) => (
          <li key={i}>
            <div className="adm-list-inline">
              <label className="field-l adm-grow">
                <span>Odkaz nebo nahrané video</span>
                <input value={x.url} onChange={(e) => r.set(i, { url: e.target.value })} placeholder="https://www.instagram.com/reel/…" />
              </label>
              <button
                type="button"
                className="btn btn-line adm-sm"
                disabled={!!upload && !upload.error}
                onClick={() => {
                  target.current = i;
                  file.current?.click();
                }}
              >
                Nahrát video
              </button>
              <RowTools i={i} n={r.rows.length} move={r.move} remove={r.remove} />
            </div>
            <label className="field-l">
              <span>Popisek (nepovinné)</span>
              <input value={x.title} onChange={(e) => r.set(i, { title: e.target.value })} placeholder="Rodinný dům v Jaroměři" />
            </label>
            {upload && upload.i === i ? (
              <p className="adm-hint" role="status">
                {upload.error ?? `Nahrávám… ${upload.pct} %`}
              </p>
            ) : x.url.startsWith("/media/") ? (
              <video className="adm-reel-preview" src={x.url} muted playsInline preload="metadata" controls />
            ) : null}
          </li>
        ))}
      </ol>
      <div className="adm-form-end">
        <button type="button" className="btn btn-line adm-sm" onClick={r.add} disabled={r.rows.length >= 8}>
          <IconPlus /> Přidat video
        </button>
        <Save pending={pending || (!!upload && !upload.error)} />
      </div>
      <Msg s={state} />
    </form>
  );
}

/* ---------- mortgage calculator ---------- */

export function TeamPhotoForm({ initial }: { initial: TeamPhoto }) {
  const [state, action, pending] = useActionState<WebState, FormData>(saveTeamPhotoAction, null);
  return (
    <form action={action} className="adm-card" id="tym">
      <h2>Společná fotka týmu</h2>
      <p className="adm-hint">Jedna fotka pro úvodní stránku i začátek stránky O nás, změní se na obou najednou. Nejlépe hodně na šířku, lidé vpravo a vlevo klidné místo: v O nás je přes fotku text.</p>
      <div className="adm-teamshots">
        <figure>
          <img src={initial.url ?? "/photos/tym-lumax-1400.webp"} alt="Současná fotka týmu na úvodní stránce" />
          <figcaption>Teď na úvodní stránce</figcaption>
        </figure>
        <figure>
          <img src={initial.url ?? "/photos/bazen-zapad.webp"} alt="Současná fotka na stránce O nás" />
          <figcaption>{initial.url ? "Teď v O nás" : "Teď v O nás, jen zástupná fotka"}</figcaption>
        </figure>
      </div>
      <label className="field-l">
        <span>Vyměnit fotku</span>
        <input name="photo" type="file" accept="image/*" />
      </label>
      {initial.url ? (
        <label className="adm-check">
          <input type="checkbox" name="remove_photo" /> Odebrat fotku a vrátit původní obrázky
        </label>
      ) : null}
      <div className="adm-form-end">
        <Save pending={pending} />
        <Msg s={state} />
      </div>
    </form>
  );
}

export function MortgageForm({ initial }: { initial: Mortgage }) {
  const [state, action, pending] = useActionState<WebState, FormData>(saveMortgageAction, null);
  return (
    <form action={action} className="adm-card" id="hypoteka">
      <h2>Hypoteční kalkulačka</h2>
      <p className="adm-hint">
        Zobrazí se u českých nabídek na prodej s uvedenou cenou, jakmile vyplníte sazbu. Sazbu si nechte potvrdit od hypotečního
        poradce a aktualizujte ji, když se změní. Kupující si ji v kalkulačce může upravit.
      </p>
      <div className="adm-grid4">
        <label className="field-l">
          <span>Úroková sazba % p.a.</span>
          <input name="rate" inputMode="decimal" defaultValue={initial.rate ?? ""} placeholder="např. 4,59" />
        </label>
        <label className="field-l">
          <span>Výše úvěru % z ceny</span>
          <input name="ltv" inputMode="numeric" defaultValue={initial.ltv} />
        </label>
        <label className="field-l">
          <span>Doba splácení</span>
          <select name="years" defaultValue={initial.years}>
            {[15, 20, 25, 30].map((y) => (
              <option key={y} value={y}>
                {y} let
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="adm-grid4">
        <label className="field-l">
          <span>Hypoteční poradce</span>
          <input name="advisor" defaultValue={initial.advisor} placeholder="Jméno nebo firma" />
        </label>
        <label className="field-l">
          <span>Telefon poradce</span>
          <input name="phone" type="tel" defaultValue={initial.phone} />
        </label>
        <label className="field-l adm-span2">
          <span>Nebo odkaz na poradce</span>
          <input name="url" type="url" defaultValue={initial.url} placeholder="https://…" />
        </label>
      </div>
      <p className="adm-hint">Bez poradce vede tlačítko v kalkulačce na poptávku k nemovitosti, tedy k vám.</p>
      <div className="adm-form-end">
        <Save pending={pending} />
      </div>
      <Msg s={state} />
    </form>
  );
}

/* ---------- measuring and advertising ---------- */

const TRACKING_GROUPS: { title: string; hint: string; keys: TrackingKey[] }[] = [
  { title: "Google", hint: "ID najdete v Analytics: Správce → Datové streamy, a v Google Ads: Cíle → Konverze.", keys: ["ga4", "gads", "gadsLead", "gadsCall"] },
  { title: "Facebook, Instagram a TikTok", hint: "ID pixelu je ve Správci událostí Meta a v TikTok Ads Manageru: Nástroje → Události.", keys: ["meta", "tiktok"] },
  { title: "Seznam", hint: "Obě čísla jsou v Skliku uvnitř kódu, který vám vygeneruje (rtgId a id).", keys: ["sklikRtg", "sklikConv"] },
  { title: "Ověření domény", hint: "Můžete vložit celou značku <meta …>, vybereme si z ní kód.", keys: ["verifyGoogle", "verifyMeta", "verifySeznam"] },
  { title: "Google Tag Manager (nepovinné)", hint: "Jen když ho chce agentura. Nevkládejte do něj znovu služby vyplněné výše, měřily by se dvakrát.", keys: ["gtm"] },
];

export function TrackingForm({ initial, capi, feeds }: { initial: Tracking; capi: boolean; feeds: { name: string; url: string }[] }) {
  const [state, action, pending] = useActionState<WebState, FormData>(saveTrackingAction, null);
  // controlled, so a refused value stays in the form to be corrected
  const [v, setV] = useState(initial);
  return (
    <form action={action} className="adm-card" id="mereni">
      <h2>Měření a reklama</h2>
      <p className="adm-hint">
        Vyplňte jen služby, které používáte. Po uložení prvního ID se na webu objeví cookie lišta a měřit se začne u návštěvníků, kteří
        souhlasí. Do Googlu, Mety a dalších se hlásí odeslané formuláře, kliknutí na telefon a e-mail a prohlížené nemovitosti.
      </p>
      {TRACKING_GROUPS.map((g) => (
        <fieldset key={g.title} className="adm-track">
          <legend>{g.title}</legend>
          <p className="adm-hint">{g.hint}</p>
          <div className="adm-grid2">
            {g.keys.map((k) => (
              <label className="field-l" key={k}>
                <span>{TRACKING_FIELDS[k].label}</span>
                <input name={k} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} placeholder={TRACKING_FIELDS[k].sample} autoComplete="off" spellCheck={false} />
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="adm-track">
        <h3>Katalogy nemovitostí pro retargeting</h3>
        <p className="adm-hint">Adresy vložte do Mety (Commerce Manager → Katalog → Datový zdroj) a do Google Ads (Firemní údaje). Obsahují volné nabídky s veřejnou cenou a obnovují se samy.</p>
        <ul className="adm-feeds">
          {feeds.map((f) => (
            <li key={f.url}>
              <strong>{f.name}</strong>
              <a href={new URL(f.url).pathname} target="_blank" rel="noopener">
                {f.url}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <p className="adm-hint">
        Hlášení poptávek do Mety přímo ze serveru (Conversions API):{" "}
        {capi ? "přístupový token je nastavený, běží po vyplnění ID pixelu." : "vypnuté. Token vložíte v části Propojení."}
      </p>
      <div className="adm-form-end">
        <Save pending={pending} />
      </div>
      <Msg s={state} />
    </form>
  );
}

/* ---------- case study ---------- */

export function CaseForm({ initial, listings }: { initial: CaseStudy; listings: { id: number; label: string }[] }) {
  const [state, action, pending] = useActionState<WebState, FormData>(saveCaseAction, null);
  const [before, setBefore] = useState<string[]>(initial.before);
  const f = useRows<Stat>(initial.facts, { value: "", label: "" });
  const [picked, setPicked] = useState<string[]>([]);
  // after a save the server answers with the stored photo list (new uploads included)
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state?.before) {
      setBefore(state.before);
      setPicked([]);
    }
  }
  return (
    <form action={action} className="adm-card" id="pribeh">
      <h2>Příklad prodeje na stránce Jak prodáváme</h2>
      <p className="adm-hint">
        Jeden skutečný prodej od začátku do konce. Vyberte realizovanou nemovitost, její fotky z inzerátu se použijí jako „po“.
        Fotky „před“ nahrajte zvlášť. Výsledek prodeje uveďte jen se souhlasem klienta.
      </p>
      <div className="adm-grid2">
        <label className="field-l">
          <span>Nemovitost</span>
          <select name="listing_id" defaultValue={initial.listing_id ?? ""}>
            <option value="">Bez odkazu na nemovitost</option>
            {listings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field-l">
          <span>Nadpis</span>
          <input name="title" defaultValue={initial.title} placeholder="Rodinný dům v Jaroměři: prodáno za 5 týdnů" />
        </label>
      </div>
      <label className="field-l">
        <span>Příběh prodeje</span>
        <textarea
          name="story"
          rows={6}
          defaultValue={initial.story}
          placeholder="V jakém stavu dům byl, co jsme udělali (úklid, home staging, foto, video, dron), kde jsme inzerovali a jak prodej dopadl."
        />
      </label>
      <input type="hidden" name="before" value={JSON.stringify(before)} />
      <div className="field-l">
        <span>Fotky před přípravou</span>
        {before.length ? (
          <ul className="adm-photos">
            {before.map((u) => (
              <li key={u}>
                <img src={u} alt="" />
                <div className="adm-photo-tools">
                  <button type="button" className="icon-btn" onClick={() => setBefore((b) => b.filter((x) => x !== u))} aria-label="Odebrat fotku">
                    <IconTrash />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        <label className="adm-drop">
          <input type="file" name="before_files" accept="image/*" multiple onChange={(e) => setPicked(Array.from(e.target.files ?? []).map((x) => x.name))} />
          <span>{picked.length ? `Připraveno k nahrání: ${picked.join(", ")}` : "Přidat fotky: klikněte nebo sem přetáhněte"}</span>
        </label>
      </div>
      <input type="hidden" name="facts" value={JSON.stringify(f.rows)} />
      <div className="field-l">
        <span>Výsledek v číslech (nepovinné)</span>
        <ol className="adm-list">
          {f.rows.map((x, i) => (
            <li key={i} className="adm-list-inline">
              <label className="field-l">
                <span>Číslo</span>
                <input value={x.value} onChange={(e) => f.set(i, { value: e.target.value })} placeholder="34 dní" />
              </label>
              <label className="field-l adm-grow">
                <span>Popisek</span>
                <input value={x.label} onChange={(e) => f.set(i, { label: e.target.value })} placeholder="od zveřejnění po rezervaci" />
              </label>
              <RowTools i={i} n={f.rows.length} move={f.move} remove={f.remove} />
            </li>
          ))}
        </ol>
        <button type="button" className="btn btn-line adm-sm adm-self-start" onClick={f.add} disabled={f.rows.length >= 4}>
          <IconPlus /> Přidat číslo
        </button>
      </div>
      <div className="adm-grid2">
        <label className="field-l">
          <span>Slova klienta (nepovinné)</span>
          <textarea name="quote" rows={3} defaultValue={initial.quote} />
        </label>
        <label className="field-l">
          <span>Kdo to řekl</span>
          <input name="quote_author" defaultValue={initial.quote_author} placeholder="paní Nováková, prodávající" />
        </label>
      </div>
      <div className="adm-form-end">
        <Save pending={pending} />
      </div>
      <Msg s={state} />
    </form>
  );
}
