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
  path: "/cesko",
  preview: "cesko",
  title: "Domy, byty a pozemky v České republice",
  description: "Domy, byty, pozemky a komerční prostory na prodej i k pronájmu, nejvíc v Královéhradeckém kraji. Prohlídky, prověření i smlouvy zajistí LUMAX Reality.",
});

export default async function Cesko({ searchParams }: { searchParams: Promise<RawParams> }) {
  const sp = await searchParams;
  const n = countListings({ country: "CZ" });
  return (
    <>
      <section className="page-hero">
        <img {...tPhoto("cesko.photo", "Rodinný dům v Turnově při západu slunce")} fetchPriority="high" />
        <div className="wrap">
          <h1>{t("cesko.h")}</h1>
          <p className="lede">
            <Rich k="cesko.p" />
          </p>
          <a href="#nabidka-cesko" className="btn btn-gold tnum">
            {n} {pluralOffers(n)} v České republice
          </a>
        </div>
      </section>
      <section className="wrap film-section" aria-labelledby="prezentace">
        <h2 id="prezentace" className="h2">
          {t("cesko.film")}
        </h2>
        <LoopVideo name="cesko-prezentace" label="Video: ukázka prezentací, ve kterých Maxmilian Dlabola představuje nemovitosti v Česku" wide />
      </section>
      <MarketSteps title={t("cesko.steps")} steps={tPairs("cesko.step")} />
      <MarketListings market="CZ" sp={sp} />
      <BuyerSection place="CZ" />
    </>
  );
}
