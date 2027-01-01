import type { Metadata } from "next";
import { Rich, rich } from "@/components/Rich";
import { t, tList, tPairs, tPhoto } from "@/lib/texts";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { LeadForm } from "@/components/LeadForm";
import { office } from "@/lib/office";
import { IconArrow, IconCheck, IconPhone } from "@/components/icons";
import { StepArt } from "@/components/StepArt";
import { LoopVideo } from "@/components/LoopVideo";
import { ReviewsSection, Stats } from "@/components/Proof";

// reviews and figures come from the admin, so the page renders per request
export const dynamic = "force-dynamic";

export const generateMetadata = (): Metadata => pageMeta({
  path: "/chci-prodat",
  preview: "chci-prodat",
  title: "Prodej nemovitosti a odhad ceny zdarma",
  description: "Chcete prodat nebo pronajmout nemovitost? Odhadneme cenu zdarma, připravíme profesionální foto a video a postaráme se o inzerci, prohlídky i smlouvy.",
});


export default function ChciProdat() {
  const contact = office();
  return (
    <>
      <section className="page-hero page-hero-short">
        <img {...tPhoto("sell.photo")} />
        <div className="wrap">
          <h1>{t("sell.h")}</h1>
          <Link href="/jak-prodavame" className="link-arrow">
            Podívejte se, jak prodáváme <IconArrow />
          </Link>
        </div>
      </section>

      <section className="wrap section steps-wide" aria-labelledby="postup">
        <Stats className="stats-top" />
        <div className="steps-head">
          <h2 id="postup" className="h2">
            {t("sell.steps")}
          </h2>
          <a href="#odhad" className="link-arrow">
            Odhad ceny zdarma <IconArrow />
          </a>
        </div>
        <div className="steps-duo">
          <LoopVideo name="jak-prodavame" label="Video: Maxmilian Dlabola provází šesti kroky prodeje nemovitosti" />
          <ol className="steps steps-col steps-art">
            {tPairs("sell.step").map(([h, p], i) => (
              <li key={h}>
                <StepArt step={i} />
                <h3>{h}</h3>
                <p>{rich(p)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="wrap two-col section">
        <section aria-labelledby="co-dostanete">
          <h2 id="co-dostanete" className="h2">
            {t("sell.get")}
          </h2>
          <ul className="service-list">
            {tList("sell.list").map(
              (s) => (
                <li key={s}>
                  <IconCheck /> {s}
                </li>
              ),
            )}
          </ul>
        </section>
        <aside className="aside" id="odhad">
          <div className="form-card">
            <h3>{t("sell.form.h")}</h3>
            <p>
              <Rich k="sell.form.p" />
            </p>
            <LeadForm kind="sell" withProperty submitLabel="Chci odhad ceny" />
          </div>
          <a className="btn btn-line tnum" href={contact.phoneHref}>
            <IconPhone /> Raději zavolám: {contact.phone}
          </a>
        </aside>
      </div>
      <ReviewsSection />
    </>
  );
}
