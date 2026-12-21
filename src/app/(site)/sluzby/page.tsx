import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Služby",
  description: "Prodej a pronájem nemovitostí, odhad ceny, foto a video, home staging, právní servis a financování. Česko i Egypt.",
};

const GROUPS = [
  {
    h: "Prodej a pronájem",
    items: [
      ["Odhad tržní ceny", "Podle skutečně prodaných nemovitostí v okolí, ne podle přání."],
      ["Kompletní realitní servis", "Od první schůzky přes prohlídky a vyjednávání až po předání."],
      ["Pronájem a výběr nájemníka", "Prověření zájemců, nájemní smlouva, předávací protokol."],
    ],
  },
  {
    h: "Marketing nemovitosti",
    items: [
      ["Fotografie a video", "Vlastní tým, profesionální technika, upravené fotografie."],
      ["Dron", "Letecké záběry domu, pozemku i okolí."],
      ["Home staging", "Úprava interiéru, aby nemovitost na fotkách i při prohlídce vypadala co nejlépe."],
      ["Půdorysy a virtuální prohlídka", "Aby zájemce věděl, co ho čeká, ještě než přijede."],
      ["Sociální sítě", "Reels a kampaně na Instagramu a Facebooku, které natáčíme sami."],
      ["Portály", "Sreality, iDNES Reality a další, s jedním zadáním z naší administrace."],
    ],
  },
  {
    h: "Právo a financování",
    items: [
      ["Právní servis", "Kupní smlouvy, úschova a návrh na vklad přes ověřené advokáty."],
      ["Hypotéky", "Spolupráce s hypotečními poradci pro kupující i pro vás."],
      ["Egypt", "Prověření developera a smlouvy, koupě v EUR, vše vysvětlené česky."],
    ],
  },
];

export default function Sluzby() {
  return (
    <div className="wrap">
      <header className="page-head">
        <nav className="crumbs" aria-label="Drobečková navigace">
          <Link href="/">Úvod</Link> <span aria-hidden="true">/</span> <span>Služby</span>
        </nav>
        <h1>Co pro vás uděláme</h1>
        <p className="lede">Všechno, co prodej nebo koupě nemovitosti potřebuje, pod jednou střechou a s jedním makléřem.</p>
      </header>
      <div className="section" style={{ paddingTop: "var(--s-5)" }}>
        {GROUPS.map((g) => (
          <section key={g.h} className="svc-group" aria-labelledby={g.h}>
            <h2 id={g.h}>{g.h}</h2>
            <dl>
              {g.items.map(([t, d]) => (
                <div key={t}>
                  <dt>{t}</dt>
                  <dd>{d}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <div className="cta-row">
          <Link href="/chci-prodat" className="btn btn-gold">
            Chci prodat nemovitost
          </Link>
          <Link href="/kontakt" className="btn btn-line">
            Kontakt
          </Link>
        </div>
      </div>
    </div>
  );
}
