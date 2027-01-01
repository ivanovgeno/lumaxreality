import type { Metadata } from "next";
import Link from "next/link";
import { allLeads } from "@/lib/leads";
import { AdminNav } from "../AdminNav";
import { AutoSelect, ConfirmButton } from "../ui";
import { deleteLeadAction, deleteWatchdogAction, leadHandledAction, saveLeadAction, watchdogActiveAction, watchdogSentAction } from "../actions";
import { allWatchdogs, confirmMail, digest, newMatches } from "@/lib/watchdogs";
import { mailConfigured } from "@/lib/mail";
import { allUsers } from "@/lib/users";
import { pragueTime } from "@/lib/format";
import { eurRate } from "@/lib/rates";
import { isOwner, requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Poptávky · Administrace", robots: { index: false } };

const KIND = { sell: "Chce prodat", contact: "Kontakt", enquiry: "Zájem o nemovitost", estimate: "Odhad ceny", buyer: "Hledá nemovitost" } as const;

type Sp = Promise<{ stav?: string; typ?: string; makler?: string; q?: string; id?: string }>;
const flat = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default async function Poptavky({ searchParams }: { searchParams: Sp }) {
  const me = await requireUser();
  const owner = isOwner(me);
  const sp = await searchParams;
  const all = allLeads(owner ? undefined : me.id);
  const users = owner ? allUsers() : [];
  const people = users.filter((u) => u.active);
  const words = flat(sp.q ?? "").split(/\s+/).filter(Boolean);
  const digits = (sp.q ?? "").replace(/\D/g, "");
  const found = all.filter((l) => {
    const hay = flat([l.name, l.email, l.message, l.note, l.listing_title, l.listing_number, l.payload].filter(Boolean).join(" "));
    return (
      (!sp.typ || l.kind === sp.typ) &&
      (!owner || !sp.makler || String(l.owner_id) === sp.makler) &&
      (words.every((w) => hay.includes(w)) || (digits.length >= 4 && !!l.phone?.replace(/\D/g, "").includes(digits)))
    );
  });
  const open = found.filter((l) => !l.handled);
  const view = sp.stav === "vyrizene" || sp.stav === "vse" ? sp.stav : "nove";
  const leads = view === "vse" ? found : view === "vyrizene" ? found.filter((l) => l.handled) : open;
  const to = (stav: string) => {
    const p = new URLSearchParams(Object.entries({ q: sp.q, typ: sp.typ, makler: sp.makler, stav: stav === "nove" ? undefined : stav }).filter((e): e is [string, string] => !!e[1]));
    return `/admin/poptavky${p.size ? `?${p}` : ""}`;
  };
  const rate = owner ? await eurRate() : null;
  const dogs = owner ? allWatchdogs().map((w) => ({ w, fresh: w.active ? newMatches(w, rate) : [] })) : [];
  const activeDogs = dogs.filter((d) => d.w.active);
  // buyer database: how many people wait for each kind of property
  const demand = Object.entries(
    activeDogs.reduce<Record<string, number>>((acc, d) => ((acc[d.w.label] = (acc[d.w.label] ?? 0) + 1), acc), {}),
  ).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <AdminNav active="poptavky" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>Poptávky</h1>
        </div>
        <nav className="adm-tabs adm-tabs-page" aria-label="Které poptávky">
          {(
            [
              ["nove", "Nevyřízené", open.length],
              ["vyrizene", "Vyřízené", found.length - open.length],
              ["vse", "Všechny", found.length],
            ] as const
          ).map(([k, label, n]) => (
            <Link key={k} href={to(k)} aria-current={view === k ? "page" : undefined}>
              {label} <span className="tnum">{n}</span>
            </Link>
          ))}
          {owner ? <a href="#hlidaci-psi">Hlídací psi <span className="tnum">{activeDogs.length}</span></a> : null}
        </nav>
        <form className="adm-filter" method="get" action="/admin/poptavky">
          {view !== "nove" ? <input type="hidden" name="stav" value={view} /> : null}
          <input className="input" type="search" name="q" placeholder="Jméno, telefon, e-mail nebo text" defaultValue={sp.q} aria-label="Hledat v poptávkách" />
          <AutoSelect name="typ" value={sp.typ} label="Druh poptávky">
            <option value="">Všechny druhy</option>
            {Object.entries(KIND).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </AutoSelect>
          {owner ? (
            <AutoSelect name="makler" value={sp.makler} label="Kdo se stará">
              <option value="">Všichni makléři</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </AutoSelect>
          ) : null}
          <button className="btn btn-line" type="submit">
            Hledat
          </button>
        </form>
        {mailConfigured() ? null : (
          <p className="adm-hint adm-gap">
            Poptávky zatím nechodí e-mailem, najdete je jen tady.{" "}
            {owner ? <Link href="/admin/propojeni?otevrit=mail#mail">Zapnout e-maily</Link> : null}
          </p>
        )}
        {!leads.length ? (
          <p className="adm-empty">
            {all.length
              ? view === "nove" && !sp.q && !sp.typ && !sp.makler
                ? "Všechno je vyřízené."
                : "Nic neodpovídá filtru."
              : owner
                ? "Zatím žádné poptávky. Objeví se tu vše, co přijde z formulářů na webu."
                : "Zatím žádné poptávky k vašim inzerátům ani zprávy přímo pro vás."}
          </p>
        ) : null}
        <ul className="adm-leads">
          {leads.map((l) => {
            const extra = JSON.parse(l.payload || "{}") as Record<string, string>;
            return (
              <li key={l.id} id={`p-${l.id}`} data-handled={l.handled ? "true" : "false"}>
                <div className="adm-lead-head">
                  <strong>{l.name}</strong>
                  <span className="adm-status" data-status={l.handled ? "archived" : "active"}>
                    {KIND[l.kind]}
                  </span>
                  <time className="tnum">{pragueTime(l.created_at)}</time>
                  {owner ? <span className="adm-lead-who">{l.broker_name ?? "Nikdo nepřidělen"}</span> : null}
                </div>
                <div className="adm-lead-body">
                  {l.phone ? (
                    <a href={`tel:${l.phone}`} className="tnum">
                      {l.phone}
                    </a>
                  ) : null}
                  {l.email ? <a href={`mailto:${l.email}`}>{l.email}</a> : null}
                  {l.listing_id && l.listing_title ? (
                    <Link href={`/admin/inzeraty/${l.listing_id}`}>
                      {l.listing_number} {l.listing_title}
                    </Link>
                  ) : null}
                  {extra.want ? <span>{extra.want}</span> : null}
                  {extra.detail ? <span>Místo: {extra.detail}</span> : null}
                  {extra.address ? <span>Nemovitost: {extra.address}</span> : null}
                  {extra.source ? <span className="adm-hint">Odkud přišel: {extra.source}</span> : null}
                  {l.message ? <p>{l.message}</p> : null}
                  {l.note ? <p className="adm-lead-note">Poznámka: {l.note}</p> : null}
                </div>
                <div className="adm-lead-tools">
                  <form action={leadHandledAction}>
                    <input type="hidden" name="id" value={l.id} />
                    <input type="hidden" name="handled" value={l.handled ? "0" : "1"} />
                    <button className={`btn ${l.handled ? "btn-line" : "btn-gold"} adm-sm`} type="submit">
                      {l.handled ? "Vrátit mezi nevyřízené" : "Označit jako vyřízené"}
                    </button>
                  </form>
                  <details>
                    <summary className="btn btn-line adm-sm">{owner ? "Přidělit nebo upravit" : "Poznámka"}</summary>
                    <div className="adm-lead-edit">
                      <form action={saveLeadAction} className="form" key={`${l.note}${l.broker_id}`}>
                        <input type="hidden" name="id" value={l.id} />
                        {owner ? (
                          <label className="field-l">
                            <span>Kdo se stará</span>
                            <select name="broker_id" defaultValue={l.broker_id ?? ""}>
                              <option value="">{l.listing_id ? "Makléř inzerátu" : "Nikdo"}</option>
                              {(l.broker_id && !people.some((u) => u.id === l.broker_id) ? users.filter((u) => u.active || u.id === l.broker_id) : people).map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : null}
                        <label className="field-l">
                          <span>Poznámka, vidí ji jen kancelář</span>
                          <textarea name="note" rows={3} maxLength={2000} defaultValue={l.note ?? ""} />
                        </label>
                        <button className="btn btn-line adm-sm adm-self-start" type="submit">
                          Uložit
                        </button>
                      </form>
                      {owner ? (
                        <form action={deleteLeadAction}>
                          <input type="hidden" name="id" value={l.id} />
                          <ConfirmButton className="adm-x" ask={`Smazat poptávku od: ${l.name}? Vrátit to nejde.`}>
                            Smazat poptávku
                          </ConfirmButton>
                        </form>
                      ) : null}
                    </div>
                  </details>
                </div>
              </li>
            );
          })}
        </ul>

        {owner ? (
          <section className="adm-dogs" aria-labelledby="hlidaci-psi">
            <div className="adm-head">
              <h2 id="hlidaci-psi">Hlídací psi</h2>
              <span className="tnum">{activeDogs.length} {activeDogs.length === 1 ? "aktivní zájemce" : activeDogs.length >= 2 && activeDogs.length <= 4 ? "aktivní zájemci" : "aktivních zájemců"}</span>
            </div>
            <p className="adm-hint">
              Kupující, kteří chtějí dostávat nové nabídky podle svého hledání nebo podobné jako rezervovaná nemovitost.{" "}
              {mailConfigured()
                ? "E-maily se posílají automaticky každý den, ale jen na adresy, které jejich majitel potvrdil."
                : "Automatické e-maily zatím nejsou zapnuté. Nejdřív pošlete žádost o potvrzení adresy, potom nabídky tlačítkem Napsat e-mail."}
            </p>
            {demand.length ? (
              <ul className="adm-demand">
                {demand.slice(0, 8).map(([label, n]) => (
                  <li key={label}>
                    <strong className="tnum">{n}</strong> {label}
                  </li>
                ))}
              </ul>
            ) : null}
            {!dogs.length ? <p className="adm-empty">Zatím nikdo. Formulář „Buďte první“ je na úvodní stránce, v Nabídce a na stránkách Česká republika a Egypt.</p> : null}
            <ul className="adm-leads">
              {dogs.map(({ w, fresh }) => {
                const waiting = !!w.active && !w.confirmed_at;
                const mail = fresh.length && !waiting ? digest(w, fresh) : null;
                const ask = waiting ? confirmMail(w) : null;
                return (
                  <li key={w.id} data-handled={w.active ? "false" : "true"}>
                    <div className="adm-lead-head">
                      <span className="adm-status" data-status={w.active ? "active" : "archived"}>
                        {w.source === "reserved" ? "Podobné nabídky" : "Hledání"}
                      </span>
                      <strong>{w.email}</strong>
                      <time className="tnum">{pragueTime(w.created_at)}</time>
                      {waiting ? <span className="adm-hint">čeká na potvrzení e-mailu</span> : null}
                      {fresh.length && !waiting ? <span className="adm-hint tnum">{fresh.length} nových nabídek k odeslání</span> : null}
                    </div>
                    <div className="adm-lead-body">
                      <Link href={`/nabidka?${w.query}`} target="_blank">
                        {w.label}
                      </Link>
                      {w.name ? <span>{w.name}</span> : null}
                      {w.last_sent_at ? <span className="tnum">Naposledy posláno {pragueTime(w.last_sent_at)}</span> : null}
                    </div>
                    <div className="adm-inline-row">
                      {ask ? (
                        <a className="btn btn-gold adm-sm" href={`mailto:${w.email}?subject=${encodeURIComponent(ask.subject)}&body=${encodeURIComponent(ask.text)}`}>
                          Napsat žádost o potvrzení
                        </a>
                      ) : null}
                      {mail ? (
                        <>
                          <a className="btn btn-gold adm-sm" href={`mailto:${w.email}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.text)}`}>
                            Napsat e-mail
                          </a>
                          <form action={watchdogSentAction}>
                            <input type="hidden" name="id" value={w.id} />
                            <button className="btn btn-line adm-sm" type="submit">
                              Označit jako odesláno
                            </button>
                          </form>
                        </>
                      ) : null}
                      <form action={watchdogActiveAction}>
                        <input type="hidden" name="id" value={w.id} />
                        <input type="hidden" name="active" value={w.active ? "0" : "1"} />
                        <button className="btn btn-line adm-sm" type="submit">
                          {w.active ? "Vypnout" : "Znovu zapnout"}
                        </button>
                      </form>
                      <form action={deleteWatchdogAction}>
                        <input type="hidden" name="id" value={w.id} />
                        <ConfirmButton className="adm-x" ask={`Smazat zájemce ${w.email} i jeho hledání?`}>
                          Smazat
                        </ConfirmButton>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </main>
    </>
  );
}
