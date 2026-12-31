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
  path: "/egypt",
  preview: "egypt",
  title: "Apartmány a vily na prodej v Egyptě",
  description: "Apartmány a vily u Rudého moře v Hurghadě a Sahl Hasheesh. Výběr na dálku, prohlídka na místě nebo online a celý proces koupě v češtině.",
});

const STEPS = [
  ["Výběr na dálku", "Pošleme vám nabídky podle rozpočtu, video z nemovitosti i z okolí a odpovíme na všechno česky."],
  ["Prohlídka", "Nemovitosti si projdete s námi na místě, nebo online přes videohovor, pokud zatím neletíte."],
  ["Rezervace a prověření", "Po výběru nemovitost rezervujete a ověřený advokát zkontroluje developera, vlastnictví i smlouvu."],
  ["Kupní smlouva a platba", "Smlouvu dostanete předem k přečtení. Platí se v EUR, platební podmínky určuje developer nebo prodávající."],
  ["Předání", "Převezmete klíče a se vším, co bude potřeba dál, vám poradíme."],
];

export default async function Egypt({ searchParams }: { searchParams: Promise<RawParams> }) {
  const sp = await searchParams;
  const n = countListings({ country: "EG" });
  return (
    <>
      <section className="page-hero">
        <img src="/photos/egypt-promenada.webp" alt="Západ slunce nad Rudým mořem a promenádou s kamennými oblouky" fetchPriority="high" style={{ objectPosition: "94% 50%" }} />
        <div className="wrap">
          <h1>Bydlení u Rudého moře</h1>
          <p className="lede">
            Hurghada, Sahl Hasheesh a El Gouna. Apartmány a vily, které jsme viděli na vlastní oči, s cenou v eurech a
            s celým postupem koupě vysvětleným česky.
          </p>
          <a href="#nabidka-egypt" className="btn btn-gold tnum">
            {n} {pluralOffers(n)} v Egyptě
          </a>
        </div>
      </section>
      <section className="wrap film-section" aria-labelledby="prezentace">
        <h2 id="prezentace" className="h2">
          Jak vypadá naše prezentace
        </h2>
        <LoopVideo name="egypt-prezentace" label="Video: LUMAX Reality představuje bydlení u Rudého moře v Egyptě" wide ratio="1280 / 636" />
      </section>
      <MarketSteps title="Jak koupě v Egyptě probíhá" steps={STEPS} />
      <MarketListings market="EG" sp={sp} />
      <BuyerSection place="EG" />
    </>
  );
}
