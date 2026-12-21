import type { Metadata } from "next";
import Link from "next/link";
import { allLeads } from "@/lib/leads";
import { AdminNav } from "../AdminNav";
import { leadHandledAction } from "../actions";
import { isOwner, requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Poptávky · Administrace", robots: { index: false } };

const KIND = { sell: "Chce prodat", contact: "Kontakt", enquiry: "Zájem o nemovitost", estimate: "Odhad ceny" } as const;

export default async function Poptavky() {
  const me = await requireUser();
  const owner = isOwner(me);
  const leads = allLeads(owner ? undefined : me.id);
  const open = leads.filter((l) => !l.handled).length;
  return (
    <>
      <AdminNav active="poptavky" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>Poptávky</h1>
          <span className="tnum">{open} nevyřízených</span>
        </div>
        {!leads.length ? <p className="adm-empty">{owner ? "Zatím žádné poptávky. Objeví se tu vše, co přijde formuláři z webu." : "Zatím žádné poptávky k vašim inzerátům."}</p> : null}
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
                  {owner && l.broker_name ? <span className="adm-hint">makléř {l.broker_name}</span> : null}
                </div>
                <div className="adm-lead-body">
                  {l.phone ? <a href={`tel:${l.phone}`} className="tnum">{l.phone}</a> : null}
                  {l.email ? <a href={`mailto:${l.email}`}>{l.email}</a> : null}
                  {l.listing_slug ? (
                    <Link href={`/nemovitost/${l.listing_slug}`} target="_blank">
                      {l.listing_title}
                    </Link>
                  ) : null}
                  {extra.address ? <span>Nemovitost: {extra.address}</span> : null}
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
      </main>
    </>
  );
}
