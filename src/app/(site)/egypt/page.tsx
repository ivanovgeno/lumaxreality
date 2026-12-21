import type { Metadata } from "next";
import Link from "next/link";
import { findListings } from "@/lib/listings";
import { pluralOffers } from "@/lib/format";
import { ListingCard } from "@/components/ListingCard";
import { IconArrow } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Nemovitosti v Egyptě",
  description: "Apartmány a vily u Rudého moře: Hurghada, Sahl Hasheesh, El Gouna. Ceny v EUR, celý proces koupě česky.",
};

const STEPS = [
  ["Výběr na dálku", "Pošleme vám nabídky podle rozpočtu, video z nemovitosti i z okolí a odpovíme na všechno česky."],
  ["Prohlídka", "Nemovitosti si projdete s námi na místě, nebo online přes videohovor, pokud zatím neletíte."],
  ["Rezervace a prověření", "Po výběru nemovitost rezervujete a ověřený advokát zkontroluje developera, vlastnictví i smlouvu."],
  ["Kupní smlouva a platba", "Smlouvu dostanete předem k přečtení. Platí se v EUR, platební podmínky určuje developer nebo prodávající."],
  ["Předání", "Převezmete klíče a se vším, co bude potřeba dál, vám poradíme."],
];

export default function Egypt() {
  const sale = findListings({ country: "EG" });
  return (
    <>
      <section className="page-hero">
        <img src="/photos/hero-eg.webp" alt="Vila s osvětleným bazénem v Sahl Hasheesh večer" fetchPriority="high" />
        <div className="wrap">
          <nav className="crumbs" aria-label="Drobečková navigace">
            <Link href="/">Úvod</Link> <span aria-hidden="true">/</span> <span>Egypt</span>
          </nav>
          <h1>Bydlení u Rudého moře</h1>
          <p className="lede">
            Hurghada, Sahl Hasheesh a El Gouna. Apartmány a vily, které jsme viděli na vlastní oči, s cenou v eurech a
            s celým postupem koupě vysvětleným česky.
          </p>
          <a href="#nabidka-egypt" className="btn btn-gold">
            {sale.length} {pluralOffers(sale.length)} v Egyptě
          </a>
        </div>
      </section>

      <section className="section-tight" aria-labelledby="postup">
        <div className="wrap">
          <div className="section-head">
            <h2 id="postup">Jak koupě v Egyptě probíhá</h2>
            <span className="rule" aria-hidden="true" />
          </div>
          <ol className="steps">
            {STEPS.map(([h, p]) => (
              <li key={h}>
                <h3>{h}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section" aria-labelledby="nabidka-egypt" id="nabidka-egypt" style={{ paddingTop: "var(--s-6)" }}>
        <div className="wrap">
          <div className="section-head">
            <h2>Aktuální nabídka v Egyptě</h2>
            <span className="rule" aria-hidden="true" />
            <Link href="/kontakt" className="link-arrow">
              Poradit s výběrem <IconArrow />
            </Link>
          </div>
          <div className="cards">
            {sale.map((l, i) => (
              <ListingCard key={l.id} l={l} priority={i < 4} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
