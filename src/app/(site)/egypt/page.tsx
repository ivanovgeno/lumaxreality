import type { Metadata } from "next";
import { Rich } from "@/components/Rich";
import { t, tPairs, tPhoto } from "@/lib/texts";
import { pageMeta } from "@/lib/seo";
import { countListings } from "@/lib/listings";
import type { RawParams } from "@/lib/search";
import { pluralOffers } from "@/lib/format";
import { MarketListings } from "@/components/MarketListings";
import { LoopVideo } from "@/components/LoopVideo";
import { MarketSteps } from "@/components/MarketSteps";
import { BuyerSection } from "@/components/BuyerSection";

export const dynamic = "force-dynamic";
export const generateMetadata = (): Metadata => pageMeta({
  path: "/egypt",
  preview: "egypt",
  title: "Apartmány a vily na prodej v Egyptě",
  description: "Apartmány a vily u Rudého moře v Hurghadě a Sahl Hasheesh. Výběr na dálku, prohlídka na místě nebo online a celý proces koupě v češtině.",
});

export default async function Egypt({ searchParams }: { searchParams: Promise<RawParams> }) {
  const sp = await searchParams;
  const n = countListings({ country: "EG" });
  return (
    <>
      <section className="page-hero">
        <img {...tPhoto("egypt.photo", "Západ slunce nad Rudým mořem a promenádou s kamennými oblouky")} fetchPriority="high" style={{ objectPosition: "94% 50%" }} />
        <div className="wrap">
          <h1>{t("egypt.h")}</h1>
          <p className="lede">
            <Rich k="egypt.p" />
          </p>
          <a href="#nabidka-egypt" className="btn btn-gold tnum">
            {n} {pluralOffers(n)} v Egyptě
          </a>
        </div>
      </section>
      <section className="wrap film-section" aria-labelledby="film">
        <h2 id="film" className="h2">
          {t("egypt.film")}
        </h2>
        <LoopVideo name="egypt-prezentace" label="Video: LUMAX Reality představuje bydlení u Rudého moře v Egyptě" wide ratio="1280 / 636" />
      </section>
      <MarketSteps title={t("egypt.steps")} steps={tPairs("egypt.step")} />
      <MarketListings market="EG" sp={sp} />
      <BuyerSection place="EG" />
    </>
  );
}
