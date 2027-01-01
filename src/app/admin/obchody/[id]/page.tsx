import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isOwner, requireUser } from "@/lib/auth";
import { allListings } from "@/lib/listings";
import { allUsers } from "@/lib/users";
import { deductibleByListing, getDeal, money } from "@/lib/finance";
import { eurRate } from "@/lib/rates";
import { describeCommission } from "@/lib/commission";
import { getForecast } from "@/lib/forecast";
import { AdminNav } from "../../AdminNav";
import { ConfirmButton } from "../../ui";
import { DealForm } from "../../FinanceForms";
import { deleteDealAction } from "../../finance-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Obchod · Administrace", robots: { index: false } };

export default async function Obchod({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ulozeno?: string; inzerat?: string }>;
}) {
  const me = await requireUser();
  const owner = isOwner(me);
  const { id } = await params;
  const sp = await searchParams;
  const d = id === "novy" ? null : getDeal(Number(id));
  if (id !== "novy" && !d) notFound();
  if (d && !owner && d.broker_id !== me.id) notFound();

  const mine = allListings(owner ? undefined : me.id);
  const listings = mine.map((l) => ({
    id: l.id,
    broker: l.broker_id,
    price: l.price_unit === "total" ? l.price : null,
    currency: l.currency,
    label: `${l.number} · ${l.title.length > 60 ? l.title.slice(0, 58) + "…" : l.title}${owner ? ` (${l.broker_name})` : ""}`,
  }));
  const prefill = Number(sp.inzerat) || null;
  const from = d ? null : (mine.find((l) => l.id === prefill) ?? null);
  const fc = from ? getForecast(from.id) : null;
  const brokers = owner
    ? allUsers()
        .filter((u) => u.active || u.id === (d ?? from)?.broker_id)
        .map((u) => ({ id: u.id, label: u.name, share: u.commission_share }))
    : [];
  const locked = !!d && d.status === "payout" && !owner;

  return (
    <>
      <AdminNav active="vykon" user={me} />
      <main className="adm-wrap adm-main">
        <p className="crumbs">
          <Link href="/admin/vykon">← Výkon a provize</Link>
        </p>
        {sp.ulozeno ? (
          <p className="form-msg" data-kind="ok" role="status" style={{ marginBottom: 16 }}>
            Obchod zapsán.
          </p>
        ) : null}
        <div className="adm-head">
          <h1>{d ? d.title : "Nový obchod"}</h1>
          {d?.listing_slug ? (
            <Link className="link-arrow" href={`/admin/inzeraty/${d.listing_id}`}>
              Zakázka {d.listing_number}
            </Link>
          ) : null}
        </div>
        <div className="adm-edit">
          <DealForm
            d={
              d ?? {
                listing_id: from?.id ?? null,
                broker_id: owner ? (from?.broker_id ?? undefined) : me.id,
                kind: from?.offer,
                status: from?.status === "sold" ? "signed" : undefined,
                ...(fc ? { seller_mode: fc.seller_mode, seller_value: fc.seller_value, buyer_mode: fc.buyer_mode, buyer_value: fc.buyer_value } : {}),
              }
            }
            isOwner={owner}
            listings={listings}
            brokers={brokers}
            costsByListing={deductibleByListing(d?.id)}
            myShare={me.commission_share}
            locked={locked}
            todayRate={await eurRate()}
          />
          {d ? (
            <aside className="adm-side">
              <div className="adm-card">
                <h2>Rozpočet podle uložených údajů</h2>
                <dl className="adm-split adm-split-col tnum">
                  <div>
                    <dt>Od prodávajícího{d.seller_mode !== "czk" ? ` (${describeCommission(d.seller_mode, d.seller_value)})` : ""}</dt>
                    <dd>{money(d.commission_seller)}</dd>
                  </div>
                  <div>
                    <dt>Od kupujícího{d.buyer_mode !== "czk" ? ` (${describeCommission(d.buyer_mode, d.buyer_value)})` : ""}</dt>
                    <dd>{money(d.commission_buyer)}</dd>
                  </div>
                  <div>
                    <dt>Náklady zakázky</dt>
                    <dd>− {money(d.costs)}</dd>
                  </div>
                  <div>
                    <dt>Čistá provize</dt>
                    <dd>{money(d.net)}</dd>
                  </div>
                  <div data-key="broker">
                    <dt>{d.broker_name} ({d.share_pct} %)</dt>
                    <dd>{money(d.broker_amount)}</dd>
                  </div>
                  <div>
                    <dt>Kancelář</dt>
                    <dd>{money(d.office_amount)}</dd>
                  </div>
                </dl>
                {d.eur_rate ? <p className="adm-hint tnum">Přepočteno kurzem {String(d.eur_rate).replace(".", ",")} Kč/€.</p> : null}
              </div>
              {!locked ? (
                <div className="adm-card">
                  <h2>Smazat</h2>
                  <p className="adm-hint">Pokud obchod jen padl, přepněte ho raději na Zrušeno, ať zůstane v evidenci.</p>
                  <form action={deleteDealAction}>
                    <input type="hidden" name="id" value={d.id} />
                    <ConfirmButton className="btn btn-line adm-danger" ask="Opravdu smazat obchod? Zmizí i z výkonu a vrátit to nejde.">
                      Smazat obchod
                    </ConfirmButton>
                  </form>
                </div>
              ) : null}
            </aside>
          ) : null}
        </div>
      </main>
    </>
  );
}
