import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isOwner, requireUser } from "@/lib/auth";
import { getViewing, OUTCOMES, VIEWING_STATUSES } from "@/lib/finance";
import { getListing } from "@/lib/listings";
import { AdminNav } from "../../AdminNav";
import { ViewingEditForm } from "../../FinanceForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Prohlídka · Administrace", robots: { index: false } };

export default async function Prohlidka({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const v = getViewing(Number((await params).id));
  if (!v || (!isOwner(me) && v.broker_id !== me.id)) notFound();
  const l = getListing(v.listing_id);
  return (
    <>
      <AdminNav active="inzeraty" user={me} />
      <main className="adm-wrap adm-main adm-narrow">
        <p className="crumbs">
          <Link href={`/admin/inzeraty/${v.listing_id}#prohlidky`}>← {l ? `${l.number} ${l.title}` : "Zpět na inzerát"}</Link>
        </p>
        <div className="adm-head">
          <h1>Úprava prohlídky</h1>
        </div>
        <ViewingEditForm v={v} statuses={VIEWING_STATUSES} outcomes={OUTCOMES} />
      </main>
    </>
  );
}
