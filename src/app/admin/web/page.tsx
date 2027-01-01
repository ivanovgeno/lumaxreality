import { siteUrl } from "@/lib/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getContent } from "@/lib/content";
import { findListings } from "@/lib/listings";
import { teamRows } from "@/lib/team";
import { capiConfigured } from "@/lib/meta-capi";
import { measures } from "@/lib/tracking";
import { AdminNav } from "../AdminNav";
import { WebTabs } from "./WebTabs";
import { CaseForm, MortgageForm, ReelsForm, ReviewsForm, StatsForm, OfficeForm, PeopleForm, TeamPhotoForm, TrackingForm } from "./WebForms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Obsah webu · Administrace", robots: { index: false } };

const cz = (n: number, one: string, few: string, many: string) => `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

export default async function WebContent() {
  const me = await requireOwner();
  const sold = findListings({ statuses: ["sold"] });
  const refs = [...sold, ...findListings({ statuses: ["active", "reserved"] })].map((l) => ({
    id: l.id,
    label: `${l.number} · ${l.title}${l.status === "sold" ? " (realizováno)" : ""}`,
  }));
  const reviews = getContent("reviews");
  const stats = getContent("stats");
  const reels = getContent("reels");
  const mortgage = getContent("mortgage");
  const kase = getContent("case");
  const team = getContent("team");
  const tracking = getContent("tracking");
  const services = [tracking.ga4, tracking.gads, tracking.meta, tracking.tiktok, tracking.sklikRtg || tracking.sklikConv, tracking.gtm].filter(Boolean).length;
  const site = siteUrl();
  const people = teamRows();
  const shown = people.filter((p) => !p.hidden).length;
  const contacts = getContent("office");
  const status = [
    ["Kontakty", contacts.phone, "#kontakty"],
    ["Náš tým", shown ? cz(shown, "člověk", "lidé", "lidí") : null, "#lide"],
    ["Fotka týmu", team.url ? "nahraná" : null, "#tym"],
    ["Recenze", reviews.items.length || reviews.rating ? cz(reviews.items.length, "recenze", "recenze", "recenzí") : null, "#recenze"],
    ["Čísla", stats.length ? cz(stats.length, "číslo", "čísla", "čísel") : null, "#cisla"],
    ["Videa", reels.length ? cz(reels.length, "video", "videa", "videí") : null, "#videa"],
    ["Hypotéka", mortgage.rate ? `sazba ${mortgage.rate.toLocaleString("cs-CZ")} %` : null, "#hypoteka"],
    ["Příklad prodeje", kase.title ? "vyplněno" : null, "#pribeh"],
    ["Měření a reklama", measures(tracking) ? cz(services, "služba", "služby", "služeb") : null, "#mereni"],
  ] as const;
  return (
    <>
      <AdminNav active="web" user={me} />
      <main className="adm-wrap adm-main">
        <div className="adm-head">
          <h1>Obsah webu</h1>
          <span>Každá část se na webu ukáže, až ji vyplníte. Prázdné části web skryje.</span>
        </div>
        <WebTabs active="obsah" />
        <nav className="adm-web-status" aria-label="Stav částí">
          {status.map(([name, state, href]) => (
            <a key={name} href={href} data-on={state ? "true" : "false"}>
              <strong>{name}</strong>
              <span>{state ?? "na webu skryto"}</span>
            </a>
          ))}
        </nav>
        <div className="adm-editor">
          <OfficeForm initial={contacts} />
          <PeopleForm initial={people} />
          <TeamPhotoForm initial={team} />
          <ReviewsForm initial={reviews} />
          <StatsForm initial={stats} sold={sold.length} />
          <ReelsForm initial={reels} />
          <MortgageForm initial={mortgage} />
          <CaseForm initial={kase} listings={refs} />
          <TrackingForm
            initial={tracking}
            capi={capiConfigured()}
            feeds={[
              { name: "Meta (Facebook, Instagram)", url: `${site}/feeds/meta-nemovitosti.xml` },
              { name: "Google Ads", url: `${site}/feeds/google-remarketing.csv` },
            ]}
          />
        </div>
        <p className="adm-hint" style={{ marginTop: "var(--s-5)" }}>
          Kde se co ukazuje: recenze a čísla na úvodní stránce, v Chci prodat a v <Link href="/jak-prodavame" target="_blank">Jak prodáváme</Link>, videa na úvodní stránce a v
          Jak prodáváme, kalkulačka u českých nabídek na prodej.
        </p>
      </main>
    </>
  );
}
