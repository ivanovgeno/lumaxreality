import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { LeadForm } from "@/components/LeadForm";
import { office } from "@/lib/office";
import { IconArrow, IconCheck, IconPhone } from "@/components/icons";
import { SELL_STEPS as STEPS } from "@/components/sell-steps";
import { StepArt } from "@/components/StepArt";
import { LoopVideo } from "@/components/LoopVideo";
import { ReviewsSection, Stats } from "@/components/Proof";

// reviews and figures come from the admin, so the page renders per request
export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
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
        <img src="/photos/chci-prodat.webp" alt="" />
        <div className="wrap">
          <h1>Prodejte s klidem. Zbytek je na nás.</h1>
          <Link href="/jak-prodavame" className="link-arrow">
            Podívejte se, jak prodáváme <IconArrow />
          </Link>
        </div>
      </section>

      <section className="wrap section steps-wide" aria-labelledby="postup">
        <Stats className="stats-top" />
        <div className="steps-head">
          <h2 id="postup" className="h2">
            Jak prodej probíhá
          </h2>
          <a href="#odhad" className="link-arrow">
            Odhad ceny zdarma <IconArrow />
          </a>
        </div>
        <div className="steps-duo">
          <LoopVideo name="jak-prodavame" label="Video: Maxmilian Dlabola provází šesti kroky prodeje nemovitosti" />
          <ol className="steps steps-col steps-art">
            {STEPS.map(([h, p], i) => (
              <li key={h}>
                <StepArt step={i} />
                <h3>{h}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="wrap two-col section">
        <section aria-labelledby="co-dostanete">
          <h2 id="co-dostanete" className="h2">
            S čím můžete počítat
          </h2>
          <ul className="service-list">
            {["Odhad ceny zdarma a nezávazně", "Vlastní fotograf a kameraman", "Ověření advokáti a hypoteční poradci", "Jeden makléř od začátku do konce"].map(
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
            <h3>Odhad ceny zdarma</h3>
            <p>Napište nám pár údajů o nemovitosti. Ozveme se a domluvíme schůzku.</p>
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
