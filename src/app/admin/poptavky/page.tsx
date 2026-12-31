import type { Metadata } from "next";
import Link from "next/link";
import { allLeads } from "@/lib/leads";
import { AdminNav } from "../AdminNav";
import { leadHandledAction, watchdogActiveAction, watchdogSentAction } from "../actions";
import { allWatchdogs, confirmMail, digest, newMatches } from "@/lib/watchdogs";
import { mailConfigured } from "@/lib/mail";
import { eurRate } from "@/lib/rates";
import { isOwner, requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Poptávky · Administrace", robots: { index: false } };

const KIND = { sell: "Chce prodat", contact: "Kontakt", enquiry: "Zájem o nemovitost", estimate: "Odhad ceny", buyer: "Hledá nemovitost" } as const;

export default async function Poptavky() {
  const me = await requireUser();
  const owner = isOwner(me);
  const leads = allLeads(owner ? undefined : me.id);
  const open = leads.filter((l) => !l.handled).length;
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
          <span className="tnum">{open} nevyřízených</span>
        </div>
        {mailConfigured() ? null : (
          <p className="adm-hint">
            E-maily zatím nejsou zapnuté: poptávky a zprávy pro jednotlivé makléře najdete jen tady. Po nastavení odesílání půjde každá rovnou na e-mail toho, komu je určená.
          </p>
        )}
        {!leads.length ? <p className="adm-empty">{owner ? "Zatím žádné poptávky. Objeví se tu vše, co přijde formuláři z webu." : "Zatím žádné poptávky k vašim inzerátům ani zprávy přímo pro vás."}</p> : null}
        <ul className="adm-leads">
          {leads.map((l) => {
            const extra = JSON.parse(l.payload || "{}") as Record<string, string>;
            return (
              <li key={l.id} data-handled={l.handled ? "true" : "false"}>
                <div className="adm-lead-head">
                  <span className="adm-status" data-status={l.handled ? "archived" : "active"}>
                    {KIND[l.kind]}
                  </span>
                  <strong>{l.name}</strong>
                  <time className="tnum">{l.created_at.slice(0, 16)}</time>
                  {l.to_name ? <span className="adm-hint">zpráva pro: {l.to_name}</span> : owner && l.broker_name ? <span className="adm-hint">makléř {l.broker_name}</span> : null}
                </div>
                <div className="adm-lead-body">
                  {l.phone ? <a href={`tel:${l.phone}`} className="tnum">{l.phone}</a> : null}
                  {l.email ? <a href={`mailto:${l.email}`}>{l.email}</a> : null}
                  {l.listing_slug ? (
                    <Link href={`/nemovitost/${l.listing_slug}`} target="_blank">
                      {l.listing_title}
                    </Link>
                  ) : null}
                  {extra.want ? <span>{extra.want}</span> : null}
                  {extra.detail ? <span>Místo: {extra.detail}</span> : null}
                  {extra.address ? <span>Nemovitost: {extra.address}</span> : null}
                  {extra.source ? <span className="adm-hint">Odkud přišel: {extra.source}</span> : null}
                  {l.message ? <p>{l.message}</p> : null}
                </div>
                <form action={leadHandledAction}>
                  <input type="hidden" name="id" value={l.id} />
                  <input type="hidden" name="handled" value={l.handled ? "0" : "1"} />
                  <button className="btn btn-line adm-sm" type="submit">
                    {l.handled ? "Vrátit mezi nevyřízené" : "Označit jako vyřízené"}
                  </button>
                </form>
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
                      <time className="tnum">{w.created_at.slice(0, 16)}</time>
                      {waiting ? <span className="adm-hint">čeká na potvrzení e-mailu</span> : null}
                      {fresh.length && !waiting ? <span className="adm-hint tnum">{fresh.length} nových nabídek k odeslání</span> : null}
                    </div>
                    <div className="adm-lead-body">
                      <Link href={`/nabidka?${w.query}`} target="_blank">
                        {w.label}
                      </Link>
                      {w.name ? <span>{w.name}</span> : null}
                      {w.last_sent_at ? <span className="tnum">Naposledy posláno {w.last_sent_at.slice(0, 16)}</span> : null}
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
