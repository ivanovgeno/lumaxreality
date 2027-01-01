import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isOwner, requireUser } from "@/lib/auth";
import { batchMates, getCost } from "@/lib/finance";
import { allListings } from "@/lib/listings";
import { AdminNav } from "../../AdminNav";
import { CostEditForm } from "../../FinanceForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Náklad · Administrace", robots: { index: false } };

export default async function Naklad({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const c = getCost(Number((await params).id));
  if (!c || (!isOwner(me) && c.broker_id !== me.id)) notFound();
  const mates = batchMates(c).length;
  return (
    <>
      <AdminNav active="vykon" user={me} />
      <main className="adm-wrap adm-main adm-narrow">
        <p className="crumbs">
          <Link href={c.listing_id ? `/admin/inzeraty/${c.listing_id}#naklady` : "/admin/vykon#naklady-h"}>← Zpět na náklady</Link>
        </p>
        <div className="adm-head">
          <h1>Úprava nákladu</h1>
        </div>
        {mates ? <p className="adm-hint">Na stejném dokladu jsou ještě {mates} další položky. Upravujete jen tuhle.</p> : null}
        <CostEditForm c={c} listings={allListings(isOwner(me) ? undefined : me.id).map((l) => ({ id: l.id, label: `${l.number} · ${l.title}` }))} />
      </main>
    </>
  );
}
