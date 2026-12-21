import type { Metadata } from "next";
import Link from "next/link";
import { LeadForm } from "@/components/LeadForm";
import { CONTACT } from "@/components/site";
import { IconArrow, IconCheck, IconPhone } from "@/components/icons";
import { SELL_STEPS as STEPS } from "@/components/sell-steps";
import { ReviewsSection, Stats } from "@/components/Proof";

// reviews and figures come from the admin, so the page renders per request
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chci prodat nemovitost",
  description: "Prodej nebo pronájem nemovitosti s LUMAX Reality: odhad ceny zdarma, profesionální foto a video, inzerce na všech portálech.",
};


export default function ChciProdat() {
  return (
    <>
      <section className="page-hero page-hero-short">
        <img src="/photos/hero-cz.webp" alt="" />
        <div className="wrap">
          <nav className="crumbs" aria-label="Drobečková navigace">
            <Link href="/">Úvod</Link> <span aria-hidden="true">/</span> <span>Chci prodat</span>
          </nav>
          <h1>Prodejte s klidem. Zbytek je na nás.</h1>
          <p className="lede">
            Nemovitost připravíme, nafotíme, natočíme a nabídneme těm správným lidem. Vy víte o každém kroku a nic
            nepodepisujete naslepo.
          </p>
          <Link href="/jak-prodavame" className="link-arrow">
            Podívejte se, jak prodáváme <IconArrow />
          </Link>
        </div>
      </section>

      <div className="wrap two-col section">
        <section aria-labelledby="postup">
          <Stats className="stats-top" />
          <h2 id="postup" className="h2">
            Jak prodej probíhá
          </h2>
          <ol className="steps steps-col">
            {STEPS.map(([h, p]) => (
              <li key={h}>
                <h3>{h}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
          <ul className="service-list" style={{ marginTop: "var(--s-7)" }}>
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
          <a className="btn btn-line tnum" href={CONTACT.phoneHref}>
            <IconPhone /> Raději zavolám: {CONTACT.phone}
          </a>
        </aside>
      </div>
      <ReviewsSection />
    </>
  );
}
