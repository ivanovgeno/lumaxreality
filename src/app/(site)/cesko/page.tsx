import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { countListings } from "@/lib/listings";
import type { RawParams } from "@/lib/search";
import { pluralOffers } from "@/lib/format";
import { MarketListings } from "@/components/MarketListings";
import { LoopVideo } from "@/components/LoopVideo";
import { MarketSteps } from "@/components/MarketSteps";
import { BuyerSection } from "@/components/BuyerSection";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMeta({
  path: "/cesko",
  preview: "cesko",
  title: "Domy, byty a pozemky v České republice",
  description: "Domy, byty, pozemky a komerční prostory na prodej i k pronájmu, nejvíc v Královéhradeckém kraji. Prohlídky, prověření i smlouvy zajistí LUMAX Reality.",
});

const STEPS = [
  ["Výběr", "Vyberete si z nabídky, nebo nám řeknete, co a kde hledáte. Ozveme se, když se taková nemovitost objeví."],
  ["Prohlídka", "Nemovitost si projdete s makléřem na místě a dostanete odpovědi na stav domu, provozní náklady i okolí."],
  ["Rezervace a prověření", "Nemovitost vám zarezervujeme a zkontrolujeme katastr, vlastnictví a případná omezení."],
  ["Financování a smlouvy", "S hypotékou pomůže finanční poradce. Kupní smlouvu a úschovu peněz zajistí ověřený advokát."],
  ["Předání", "Po zápisu do katastru převezmete klíče. Sepíšeme předávací protokol i stavy měřidel."],
];

export default async function Cesko({ searchParams }: { searchParams: Promise<RawParams> }) {
  const sp = await searchParams;
  const n = countListings({ country: "CZ" });
  return (
    <>
      <section className="page-hero">
        <img src="/photos/cesko.webp" alt="Rodinný dům v Turnově při západu slunce" fetchPriority="high" />
        <div className="wrap">
          <h1>Bydlení v České republice</h1>
          <p className="lede">
            Rodinné domy, byty, pozemky i komerční prostory. Nejvíc jich máme v Královéhradeckém kraji, kde jsme doma a kde trh
            známe nejlépe. Prodej i pronájem, ceny v korunách.
          </p>
          <a href="#nabidka-cesko" className="btn btn-gold tnum">
            {n} {pluralOffers(n)} v České republice
          </a>
        </div>
      </section>
      <section className="wrap film-section" aria-labelledby="prezentace">
        <h2 id="prezentace" className="h2">
          Jak vypadá naše prezentace
        </h2>
        <LoopVideo name="cesko-prezentace" label="Video: ukázka prezentací, ve kterých Maxmilian Dlabola představuje nemovitosti v Česku" wide />
      </section>
      <MarketSteps title="Jak koupě v České republice probíhá" steps={STEPS} />
      <MarketListings market="CZ" sp={sp} />
      <BuyerSection place="CZ" />
    </>
  );
}
